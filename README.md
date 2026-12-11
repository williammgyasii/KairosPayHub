# KairosPayHub

Church management SaaS for **giving**, **attendance**, and **structure/roster** — multi-tenant by church, with role-scoped leaders (pastor, PFCC, fellowship, cell).

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React + Vite → Worker static assets |
| API | .NET 10 → Cloudflare Container behind the same Worker |
| Local host | Aspire AppHost (`apphost.cs`) |
| Database | Neon Postgres |
| Assets | Cloudflare R2 |
| Specs | [OpenSpec](openspec/) change-driven requirements |

App and API share one hostname: one Worker serves the SPA from static assets and passes `/api/*`, `/auth/*`, `/hubs/*` to the API container.

## Environments

| Env | URL | Deploy trigger |
|-----|-----|----------------|
| **Production** | https://kairos.ceycapps.com | Git tag `v*` → [Deploy to Production](.github/workflows/deploy-production.yml) |
| **Local** | http://localhost:5173 · API http://localhost:5192 | `aspire start` |

Releases are tracked on GitHub: [Releases](https://github.com/williammgyasii/KairosPayHub/releases).

Health check:

```bash
curl -s https://kairos.ceycapps.com/health
```

## Local development

Everything runs through the Aspire AppHost; don't start the API or frontend on their own.

1. Copy `.env.example` → `.env` (Neon dev branch, JWT, R2 as needed).
2. Install the Aspire CLI once: `dotnet tool install -g Aspire.Cli` (.NET 10).
3. From the repo root:

```bash
aspire start   # api on :5192, web on :5173, dashboard link printed
aspire ps      # dashboard login link again
aspire resource api rebuild   # after an API change
```

See [infra/environments.md](infra/environments.md#local-development) for details.

## Repo layout

```text
kairospayhub-frontend/   SPA
kairospayhub-api/        .NET API + tests
cloudflare/api/          Gateway Worker + container wiring (Wrangler)
infra/                   Operator runbook + Terraform (DNS / R2)
openspec/                Feature proposals, specs, tasks
docs/                    Architecture notes & how we document
```

## Documentation

| Doc | Purpose |
|-----|---------|
| [`docs/README.md`](docs/README.md) | How we document + doc index |
| [`infra/environments.md`](infra/environments.md) | URLs, secrets, smoke tests, Cloudflare/Neon |
| [`infra/terraform/`](infra/terraform/) | Cloudflare account infra (Terraform) |
| [`openspec/`](openspec/) | Spec-driven feature work |

## Contributing flow

1. Prefer an OpenSpec change under `openspec/changes/<name>/` for user-facing behavior.
2. Spec → tests → implement (small chunks).
3. Merge to `main` → auto-deploy **dev**.
4. Tag `vX.Y.Z` when ready for **prod** (creates a GitHub Release and runs production deploy).
