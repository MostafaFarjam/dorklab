# Cloudflare deployment (Windows PowerShell)

Status: **not yet deployed or tested on Cloudflare.**

## 1. Account and tools
Create an account at https://dash.cloudflare.com/sign-up, then:

    winget install OpenJS.NodeJS.LTS astral-sh.uv Git.Git
    git clone https://github.com/MostafaFarjam/dorklab; cd dorklab
    cd frontend; npm ci; npm run build; cd ..
    uv sync

## 2. Run locally
    Copy-Item .dev.vars.example .dev.vars   # set ADMIN_TOKEN
    uv run pywrangler d1 migrations apply dorklab --local
    uv run pywrangler dev                   # http://localhost:8787

D1, KV and R2 are simulated locally. For frontend hot reload, in a second terminal: `cd frontend; npm run dev`.
Tests: `uv run pytest`. If Python Workers fail to start on native Windows, use WSL.

## 3. Create resources
    uv run pywrangler login
    uv run pywrangler d1 create dorklab
    uv run pywrangler r2 bucket create dorklab-reports
    uv run pywrangler kv namespace create CACHE

In `wrangler.jsonc` replace `REPLACE_WITH_D1_ID` and `REPLACE_WITH_KV_ID` with the printed IDs.
Optionally set `ALLOWED_DOMAINS` (comma separated) to restrict targets.

## 4. First deploy
    uv run pywrangler d1 migrations apply dorklab --remote
    uv run pywrangler deploy
    uv run pywrangler secret put ADMIN_TOKEN   # long random value

Turnstile (optional): create a widget in the dashboard, put the site key in `TURNSTILE_SITE_KEY`, run `uv run pywrangler secret put TURNSTILE_SECRET_KEY`.

## 5. Automatic deploys
GitHub repo > Settings > Secrets and variables > Actions: add `CLOUDFLARE_API_TOKEN` (Workers Scripts, D1, KV, R2 edit) and `CLOUDFLARE_ACCOUNT_ID`.
Each push to `main` then tests, builds, validates and deploys.

## 6. Custom domain
Dashboard > Workers & Pages > dorklab > Settings > Domains & Routes > Add > Custom domain. The domain must be on Cloudflare; HTTPS is automatic.

## Troubleshooting
- Invalid database or namespace ID: a placeholder is still in `wrangler.jsonc`.
- `no such table`: apply migrations (`--local` or `--remote`).
- `401`: admin token missing or wrong.
- Assets directory not found: run `npm run build` in `frontend`.
