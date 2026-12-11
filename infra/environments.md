# Environment runbook

KairosPayHub runs as **one Cloudflare Worker**, `kairospayhub-api`, that serves both the frontend (Workers Static Assets) and the .NET API (Cloudflare Containers), with **Neon** for Postgres. There is one deployed environment, production; local development runs against the Neon `dev` branch.

Design history (the retired two-environment Pages setup): [`docs/superpowers/specs/2026-08-08-environments-design.md`](../docs/superpowers/specs/2026-08-08-environments-design.md)

## URLs

| Env | App | API | Health |
|-----|-----|-----|--------|
| Prod | https://kairos.ceycapps.com | same origin `/api/*`, `/auth/*`, `/hubs/*` | `/health` |
| Local (Aspire) | http://localhost:5173 | http://localhost:5192 | `/health` |

## How a request is served

```text
kairos.ceycapps.com ──► Worker kairospayhub-api
   ├─ /health, /api, /auth, /hubs (+ /*) ──► rate limit + Turnstile ──► .NET container ──► Neon main
   └─ everything else ──► frontend build (kairospayhub-frontend/dist); unknown paths get index.html
```

- `assets.run_worker_first` in `cloudflare/api/wrangler.jsonc` lists the API paths. It must match `API_ROUTE_PATTERNS` in `cloudflare/api/src/router.ts`; `router.test.ts` fails if they differ.
- Frontend files are served without running Worker code (free, and not counted against Worker request limits). Their security headers come from `kairospayhub-frontend/public/_headers`, which must match `SECURITY_HEADERS` in `cloudflare/api/src/security-headers.ts`; `security-headers.test.ts` fails if they differ.
- No `_redirects` file: on Workers a `/* /index.html 200` rule would serve `index.html` for JS and CSS too. `not_found_handling: "single-page-application"` handles React routes.
- `kairos.ceycapps.com` is a Workers Custom Domain (`custom_domain: true`): Cloudflare creates its DNS record and certificate on deploy. Preview URLs are off (`preview_urls: false`).

Docs: [Static Assets](https://developers.cloudflare.com/workers/static-assets/), [routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/), [headers](https://developers.cloudflare.com/workers/static-assets/headers/), [billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

| Path | Purpose |
|------|---------|
| `cloudflare/api/` | The Worker + container config (`kairospayhub-api/Dockerfile`) |
| `kairospayhub-frontend/` | Vite SPA, built into `dist` and uploaded with the Worker |
| `scripts/provision-cloudflare.sh` | First-time or recovery deploy that also sets every secret |

## Email

Product email (sign-up codes, password resets, invites) goes through **Cloudflare Email Service** over authenticated SMTP, from `noreply@auth.ceycapps.com`.

| Setting | Value | Where |
|---------|-------|-------|
| Host | `smtp.mx.cloudflare.net` | secret `EMAIL_SMTP_HOST` |
| Port | `465` — implicit TLS only; 587/STARTTLS is not offered | var `EMAIL_SMTP_PORT` |
| Username | the literal string `api_token` | secret `EMAIL_SMTP_USERNAME` |
| Password | Cloudflare API token with only **Account · Email Sending · Edit** | secret `EMAIL_SMTP_PASSWORD` |
| From | `noreply@auth.ceycapps.com` | secret `EMAIL_FROM_ADDRESS` |

- `auth.ceycapps.com` is onboarded under **Compute → Email Service → Email Sending**; onboarding added its SPF, DKIM, bounce MX and DMARC (`p=reject`) records.
- The port picks the connection mode (`SmtpSecurityPolicy`): 465 → TLS from connect; otherwise `UseTls` → STARTTLS; otherwise plain (local mail catchers only).
- Workers Paid includes 3,000 emails a month, then $0.35 per 1,000. New accounts start with a small daily quota that grows with good sending history.
- In Development, a failed send falls back to printing the email in the API log. In Production the error is returned to the caller.
- Outreach email is separate (`Outreach__Smtp__*`, a mailbox) and not on Cloudflare Email.

Docs: [SMTP](https://developers.cloudflare.com/email-service/api/send-emails/smtp/), [subdomains](https://developers.cloudflare.com/email-service/configuration/subdomains/), [pricing](https://developers.cloudflare.com/email-service/platform/pricing/), [limits](https://developers.cloudflare.com/email-service/platform/limits/).

## Gateway rate limiting

The Worker applies Cloudflare Rate Limiting bindings before passing a request to the container. Excess traffic receives HTTP **429** with `{"error":"Too many requests. Try again later."}`. Local Vite → `localhost:5192` bypasses the Worker.

| Tier | Path | Limit (60s window) | Key |
|------|------|-------------------|-----|
| Auth | `/auth/*` | 10 | client IP |
| Join submit | `POST /api/join/{token}` | 10 | `{token}:{IP}` |
| API | other `/api/*` | 300 | client IP |
| Hubs | `/hubs/*` (not WebSocket upgrade) | 120 | client IP |

`/health` and WebSocket upgrades on `/hubs/*` are exempt. ASP.NET still enforces join submit at 5/hour per token+IP inside the container.

Policy logic: `cloudflare/api/src/rate-limit-policy.ts`. Bindings: `cloudflare/api/wrangler.jsonc`.

## Edge security (Turnstile, headers, WAF)

| Layer | What |
|-------|------|
| **Turnstile** | Login, register, forgot-password, join submit — widget when `VITE_TURNSTILE_SITE_KEY` is set at build; verified with the Worker secret `TURNSTILE_SECRET` |
| **Lockout** | 5 failed logins → 15 min account lock (ASP.NET Identity) |
| **Headers** | HSTS, nosniff, frame deny, referrer policy, CSP report-only on every response (Worker for API, `_headers` for assets) |
| **WAF** | Opt-in Terraform `manage_waf=true` — Cloudflare Managed + OWASP PL2 |

**Turnstile setup** (widget "KairosPayHub auth")

1. Cloudflare Dashboard → **Turnstile** → **KairosPayHub auth** → **Settings** → hostnames: `kairos.ceycapps.com`, `localhost`, `127.0.0.1`.
2. Copy the widget's **Secret key** and store it on the Worker:
   `cd cloudflare/api && npx wrangler secret put TURNSTILE_SECRET --env production` (paste when prompted).
3. The **site key** is baked into the build: GitHub secret `VITE_TURNSTILE_SITE_KEY` for CI, or the same shell variable for a hand build.
4. Allowed hostnames on the API side are `TURNSTILE_ALLOWED_HOSTNAMES` in `wrangler.jsonc` (passed to the container as `Turnstile__AllowedHostnames`).

Without `TURNSTILE_SECRET` the Worker and the API skip verification (sign-in works, no bot check).

**If login shows "Verification failed. Try again."** — check (a) the site key and `TURNSTILE_SECRET` belong to the same widget, (b) the hostname is on the widget, or (c) the API is not re-verifying an already-consumed token (the Worker verifies once and sets `X-Kairos-Turnstile-Verified: 1`).

Local dev: leave `VITE_TURNSTILE_SITE_KEY` unset and `Turnstile__Secret` empty — verification is skipped.

Cloudflare test keys (always pass): site `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`.

## Service recordings (Bunny Stream)

Private church VOD (upload → encode → in-app playback), behind `FEATURE_FLAG_SERVICE_RECORDINGS_ENABLED` in `cloudflare/api/wrangler.jsonc`.

| Config | Local `.env` | Worker |
|--------|--------------|--------|
| Feature flag | `FeatureFlags__ServiceRecordings__Enabled` | var `FEATURE_FLAG_SERVICE_RECORDINGS_*` |
| Library id | `BunnyStream__LibraryId` | var `BUNNY_STREAM_LIBRARY_ID` (`752627`) |
| Library API key | `BunnyStream__ApiKey` | secret `BUNNY_STREAM_API_KEY` |
| Webhook signing key | `BunnyStream__WebhookSecret` | secret `BUNNY_STREAM_WEBHOOK_SECRET` |
| Embed token key | `BunnyStream__TokenSecurityKey` | secret `BUNNY_STREAM_TOKEN_SECURITY_KEY` |

Passthrough to the .NET container: `cloudflare/api/src/env.ts`.

Bunny dashboard (one-time per library):

1. **Stream → Libraries → KairosPayHub** (id `752627`).
2. **API** — copy **Library API key** → `BunnyStream__ApiKey`; copy **Read-only API key** → `BunnyStream__WebhookSecret`.
3. **Webhooks** — URL `https://kairos.ceycapps.com/api/webhooks/bunny-stream`.
4. **Security → Embed view token authentication** — enable, copy **Token security key** → `BunnyStream__TokenSecurityKey`. Required for playback.

If the player iframe shows 403, embed token auth or `BUNNY_STREAM_TOKEN_SECURITY_KEY` is missing or mismatched.

## Observability

The Worker has **Workers Observability** enabled in `cloudflare/api/wrangler.jsonc`: invocation logs, traces, and container stdout (ASP.NET Core console logs). View in Cloudflare Dashboard → **Workers & Pages** → `kairospayhub-api` → **Observability**.

## Release flow

```text
git tag v1.2.3 && git push --tags → deploy-production.yml → https://kairos.ceycapps.com
```

`deploy-production.yml` builds the frontend, then runs one `npx wrangler deploy --env production`, which uploads the assets and the container image together. `ci.yml` runs tests on every PR and push; it never deploys.

Hand deploy (same result):

```bash
cd kairospayhub-frontend && VITE_API_URL=https://kairos.ceycapps.com VITE_TURNSTILE_SITE_KEY=<site key> npm run build
cd ../cloudflare/api && npx wrangler deploy --env production
```

A plain `wrangler deploy` keeps the Worker's existing secrets. Deleting the Worker deletes its secrets too; recover with `scripts/provision-cloudflare.sh`.

### GitHub secrets

| Secret | Purpose |
|--------|-----------|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token for the deploy (Workers Scripts, Containers). |
| `CLOUDFLARE_WRANGLER_REFRESH_TOKEN` | Fallback wrangler OAuth refresh token (`cfort_…`); rotates on each CI refresh. |
| `CLOUDFLARE_ACCOUNT_ID` | `e23518956f08ff35812d9ab001a39880` |
| `VITE_TURNSTILE_SITE_KEY` | Turnstile site key baked into the frontend build |
| `WEB_PUSH_PUBLIC_KEY` / `WEB_PUSH_PRIVATE_KEY` / `WEB_PUSH_SUBJECT` | VAPID pair, `production` environment secrets. The deploy uploads them to the Worker before `wrangler deploy`. |

Create the deploy token in Cloudflare Dashboard → My Profile → API Tokens → **Edit Cloudflare Workers** template, plus **Account — Cloudflare Containers — Edit**.

### Worker secrets

Set once with `scripts/provision-cloudflare.sh` (reads `.env`, Neon `main`, and the shell variables listed at the top of the script), or one at a time:

```bash
cd cloudflare/api && npx wrangler secret put <NAME> --env production
```

The required list is `secrets.required` in `wrangler.jsonc`; a deploy of a new Worker fails until all of them are set.

## Neon databases

One project, `ceycapps-kairoshub` (`raspy-boat-54907145`, Postgres 18), database `kairoshub`. Each environment is a branch with its own compute; the Free plan's 100 CU-hours a month are shared by both.

| Branch | Endpoint | Use |
|--------|----------|-----|
| `dev` (child of `main`) | `ep-ancient-mud-be094ged` | Local development |
| `main` | `ep-withered-voice-bewecszm` | Production |

Connection strings:

```bash
neonctl connection-string dev  --project-id raspy-boat-54907145 --database-name kairoshub --role-name kairoshub_owner
neonctl connection-string main --project-id raspy-boat-54907145 --database-name kairoshub --role-name kairoshub_owner
```

Store the dev URL in `.env` as `ConnectionStrings__Default`, single-quoted (it contains `&`). The prod URL goes only into the Worker secret `DB_CONNECTION_STRING`. Migrations run on container start (`Database__MigrateOnStartup`).

## R2 buckets

| Bucket | Environment |
|--------|-------------|
| `kairospayhub-assets` | Production |
| `kairospayhub-assets-dev` | Local |

## Local development

The local stack runs only through the Aspire AppHost (`apphost.cs` at the repo root).

1. Copy `.env.example` → `.env` (Neon dev URL, R2 dev bucket, JWT key). Aspire passes every line to the API.
2. Install the CLI once: `dotnet tool install -g Aspire.Cli` (needs .NET 10; `~/.dotnet/tools` on `PATH`).
3. `aspire start` from the repo root. It runs `api` (http://localhost:5192) and `web` (http://localhost:5173,
   started after the API is healthy, with `VITE_API_URL` set to the API).
4. `aspire ps` prints the dashboard login link. After an API change: `aspire resource api rebuild`.

## Smoke test

```bash
curl -s https://kairos.ceycapps.com/health          # {"status":"healthy"} (first call may 503 while the container starts)
curl -sI https://kairos.ceycapps.com/dashboard      # 200 text/html, with x-frame-options: DENY
```
