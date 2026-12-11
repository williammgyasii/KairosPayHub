# Infrastructure

KairosPayHub runs as **one Cloudflare Worker** (frontend static assets + .NET API container) and **Neon** (Postgres).

App deploys use **Wrangler**. Account-level resources (R2, etc.) are managed with **Terraform** under [`terraform/`](./terraform/).

| Doc | Purpose |
|-----|---------|
| [`environments.md`](./environments.md) | Operator runbook — URLs, secrets, deploys, smoke tests |
| [`terraform/README.md`](./terraform/README.md) | Terraform layout, auth, plan/apply |
| [`../docs/superpowers/specs/2026-08-08-environments-design.md`](../docs/superpowers/specs/2026-08-08-environments-design.md) | Environment design history (two-environment Pages setup, retired) |

## Deploy triggers

| Target | URL | Trigger |
|--------|-----|---------|
| Production | https://kairos.ceycapps.com | Git tag `v*` |
