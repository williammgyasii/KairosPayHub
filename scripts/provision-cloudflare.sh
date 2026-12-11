#!/usr/bin/env bash
# First-time (or recovery) provision of the single production Worker:
# frontend static assets + .NET container, with every runtime secret.
# Day-to-day deploys don't need this: `npx wrangler deploy --env production` keeps existing secrets.
#
# Requires: Docker running, neonctl logged in, repo .env (Cloudflare token, Email__*, R2, WebPush__*, Outreach__*).
# Also set in the shell (never in .env):
#   JWT_PROD_SIGNING_KEY   production signing key (openssl rand -base64 48); replacing it signs everyone out
#   VITE_TURNSTILE_SITE_KEY Turnstile widget site key (public)
#   TURNSTILE_SECRET       optional; without it the bot check is skipped
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NEON_PROJECT_ID="raspy-boat-54907145"
PROD_ENDPOINT="ep-withered-voice"

if [[ ! -f "${ROOT}/.env" ]]; then
  echo "Missing ${ROOT}/.env — copy from .env.example"
  exit 1
fi

set -a
# shellcheck disable=SC1091
source "${ROOT}/.env"
set +a
export CLOUDFLARE_ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:-e23518956f08ff35812d9ab001a39880}"

: "${JWT_PROD_SIGNING_KEY:?Set JWT_PROD_SIGNING_KEY (openssl rand -base64 48)}"
: "${VITE_TURNSTILE_SITE_KEY:?Set VITE_TURNSTILE_SITE_KEY}"

PROD_DB="$(npx -y neonctl connection-string main --project-id "$NEON_PROJECT_ID" \
  --database-name kairoshub --role-name kairoshub_owner)"
if [[ "$PROD_DB" != *"$PROD_ENDPOINT"* ]]; then
  echo "Neon main branch did not resolve to ${PROD_ENDPOINT}; aborting"
  exit 1
fi

SECRETS_FILE="$(mktemp)"
chmod 600 "$SECRETS_FILE"
trap 'rm -f "$SECRETS_FILE"' EXIT

PROD_DB="$PROD_DB" python3 - "$SECRETS_FILE" <<'PY'
import json, os, sys

env = os.environ
secrets = {
    "DB_CONNECTION_STRING": env["PROD_DB"],
    "JWT_SIGNING_KEY": env["JWT_PROD_SIGNING_KEY"],
    "EMAIL_SMTP_HOST": env.get("Email__Smtp__Host", ""),
    "EMAIL_SMTP_USERNAME": env.get("Email__Smtp__Username", ""),
    "EMAIL_SMTP_PASSWORD": env.get("Email__Smtp__Password", ""),
    "EMAIL_FROM_ADDRESS": env.get("Email__FromAddress", ""),
    "R2_PUBLIC_BASE_URL": env.get("R2__PublicBaseUrl", ""),
    "R2_ACCESS_KEY_ID": env.get("CLOUDFLARE_R2_ACCESS_KEY_ID", ""),
    "R2_SECRET_ACCESS_KEY": env.get("CLOUDFLARE_R2_SECRET_ACCESS_KEY", ""),
    "R2_ENDPOINT": env.get("CLOUDFLARE_R2_ENDPOINT", ""),
    "WEB_PUSH_PUBLIC_KEY": env.get("WebPush__PublicKey", ""),
    "WEB_PUSH_PRIVATE_KEY": env.get("WebPush__PrivateKey", ""),
    "WEB_PUSH_SUBJECT": env.get("WebPush__Subject", ""),
    "OUTREACH_OPEN_PLACES_API_KEY": env.get("Outreach__OpenPlacesApiKey", ""),
    "OUTREACH_OPENAI_API_KEY": env.get("Outreach__OpenAiApiKey", ""),
    "OUTREACH_SMTP_PASSWORD": env.get("Outreach__Smtp__Password", ""),
}
optional = {
    "TURNSTILE_SECRET": env.get("TURNSTILE_SECRET", ""),
    "BUNNY_STREAM_API_KEY": env.get("BunnyStream__ApiKey", ""),
    "BUNNY_STREAM_TOKEN_SECURITY_KEY": env.get("BunnyStream__TokenSecurityKey", ""),
    "BUNNY_STREAM_WEBHOOK_SECRET": env.get("BunnyStream__WebhookSecret", ""),
}

missing = [name for name, value in secrets.items() if not value]
if missing:
    sys.exit(f"Missing values for required secrets: {', '.join(missing)}")

secrets.update({name: value for name, value in optional.items() if value})
with open(sys.argv[1], "w") as f:
    json.dump(secrets, f)
print(f"{len(secrets)} secrets ready")
PY

echo "==> Building frontend"
cd "${ROOT}/kairospayhub-frontend"
npm ci
VITE_API_URL=https://kairos.ceycapps.com npm run build

echo "==> Deploying Worker (frontend assets + API container)"
cd "${ROOT}/cloudflare/api"
npm ci
npx wrangler deploy --env production --secrets-file "$SECRETS_FILE"

echo ""
echo "Done. Verify:"
echo "  curl -s https://kairos.ceycapps.com/health"
echo "  curl -sI https://kairos.ceycapps.com/"
