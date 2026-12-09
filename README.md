# Nabil Rizki Navisa — Portfolio

Personal portfolio and blog built with Astro and deployed as a static site.

## What is in this repository

- Bento-style portfolio homepage
- Playable Chrome Dino game with locally hosted Chromium runner
- English portfolio and Markdown blog
- Client-side internal navigation with Astro `ClientRouter`
- Portfolio-wide Ctrl/Cmd+K search
- Plain string filtering on the blog index
- Blog engagement metrics: views, likes, and shares
- Rolling 24-hour site analytics used by the homepage
- Cloudflare Worker metrics API backed by Cloudflare D1

## Stack

- Astro 5
- TypeScript
- Astro Content Collections
- Inter + JetBrains Mono variable fonts
- Cloudflare Worker + D1 for metrics and rolling analytics
- Cloudflare Workers Static Assets for frontend hosting
- GitHub Actions for type/build/accessibility gates and deployment

The site itself remains statically generated. Astro client routing only changes how internal page transitions are performed in the browser.

## Local development

Requires Node.js 22 and pnpm 10.

```bash
git clone https://github.com/nabilrn/nabilrn.github.io.git
cd nabilrn.github.io
pnpm install
pnpm dev
```

Open `http://localhost:4321`.

Quality and production commands:

```bash
pnpm check
pnpm build
pnpm preview
```

The production output is written to `dist/`.

The portfolio can run without the metrics backend. During local development, metrics stay unavailable unless `PUBLIC_ENGAGEMENT_API_BASE` is configured. Local homepage previews may read the remote analytics summary but do not record homepage analytics views.

## Routes

- `/` — portfolio homepage
- `/blog/` — blog index with local string filtering
- `/blog/<slug>/` — blog articles
- `/search-index.json` — build-time global-search index
- `/404/` — custom not-found page
- `/sitemap.xml` — custom sitemap

Projects remain available in the portfolio-wide search; the homepage features a Chrome Dino game instead of the former project carousel. There is no standalone `/projects/` route.

## Blog content

Posts live in `src/content/blog/*.md`.

Frontmatter schema:

```yaml
title: "Post title"
description: "Short summary"
pubDate: 2026-03-15
updatedDate: 2026-03-20 # optional
tags: ["tag1", "tag2"]
draft: false
```

The blog index intentionally uses a simple client-side substring filter over title, description, and tags. Full article-body search belongs to the global Ctrl/Cmd+K search.

## Metrics Worker and D1

Worker source and configuration live under `worker/`.

The Worker provides:

- per-post views, likes, and shares;
- per-visitor viewed/liked state;
- rolling 24-hour pageviews and unique visitors;
- the homepage top-page summary.

Cloudflare D1 is the source of truth. Engagement counters use atomic SQL updates instead of KV read-modify-write counters. Rolling analytics is stored in hourly D1 rows, so `/analytics/summary` no longer scans KV prefixes.

The public API contract is:

- `GET /metrics/<post-id>`
- `POST /metrics/<post-id>` with `view`, `like`, or `share`
- `POST /analytics/view`
- `GET /analytics/summary`

`last24Hours` always represents 24 hourly buckets. `pageviews`, `visitors`, and `topPage` are derived from that rolling window.

### Legacy KV during the current production cutover

The original deployment still binds the former KV namespace as `LEGACY_METRICS` in **read-only** mode. It is used only to reconcile historical engagement values into D1 while the migration is being verified. New writes go to D1.

The old D1 `post_views` and `post_likes` tables are also retained temporarily as rollback data. `worker/migrations/0002_import_legacy_d1.sql` imports that historical per-visitor state into the consolidated schema.

A fresh fork does not need this compatibility layer. Remove the `[[kv_namespaces]]` block from `worker/wrangler.toml` when there is no legacy KV data to import.

## Set up a fresh Cloudflare Worker + D1

A fork should use its **own Cloudflare account, Worker, and D1 database**. Do not reuse the deployment identifiers committed for this portfolio.

Authenticate Wrangler:

```bash
pnpm dlx wrangler login
pnpm dlx wrangler whoami
```

Create a D1 database:

```bash
cd worker
npx wrangler d1 create portfolio-metrics
```

Put the returned database UUID into `worker/wrangler.toml`:

```toml
name = "portfolio-metrics-api"
main = "src/index.ts"
compatibility_date = "2026-03-15"
account_id = "<YOUR_CLOUDFLARE_ACCOUNT_ID>"
workers_dev = true

[vars]
ALLOWED_ORIGIN = "https://your-domain.example"

[[d1_databases]]
binding = "DB"
database_name = "portfolio-metrics"
database_id = "<YOUR_D1_DATABASE_ID>"
migrations_dir = "migrations"
```

For a fresh installation, remove the legacy `[[kv_namespaces]]` block from the checked-in config.

Apply the schema:

```bash
npx wrangler d1 migrations apply portfolio-metrics --remote
```

Deploy the Worker:

```bash
npx wrangler deploy
```

Wrangler prints the deployed `workers.dev` URL. Verify it with:

```bash
curl https://portfolio-metrics-api.<your-workers-subdomain>.workers.dev/analytics/summary
```

`ALLOWED_ORIGIN` is a comma-separated CORS allowlist. Include every frontend origin allowed to send metric writes. Add localhost only if you intentionally want local blog interactions to reach the remote Worker.

### Point the frontend at your Worker

Copy `.env.example` to `.env` and set:

```bash
PUBLIC_ENGAGEMENT_API_BASE=https://portfolio-metrics-api.<your-workers-subdomain>.workers.dev
```

This single API base controls homepage analytics and blog engagement.

The original production portfolio falls back to its deployed Worker URL when this variable is unset. Local development does not use that production fallback.

Never commit Cloudflare API tokens or other credentials. Account IDs, D1 database IDs, and KV namespace IDs are resource identifiers rather than authentication secrets, but forks should still use their own resources.

Metrics Worker deployment is intentionally manual; GitHub Actions publishes only the separate frontend Worker.

For the current production cutover procedure, see [`worker/D1_SETUP.md`](worker/D1_SETUP.md).

## CI

`.github/workflows/ci.yml` runs on pushes and pull requests to `main`:

1. frozen pnpm install
2. Astro check
3. production build and homepage Dino integration check
4. Astro preview smoke test
5. accessibility audit against the generated sitemap

The sitemap covers the public portfolio and blog routes, so both remain part of the accessibility gate.

## Serverless frontend deployment

The root `wrangler.jsonc` deploys `dist/` as Cloudflare Workers Static Assets using the separate `portfolio-web` Worker. No Astro SSR adapter, container, or VPS is required. Do not use `worker/wrangler.toml` for this deployment.

The Portfolio CI workflow runs on main pushes, pull requests, manual dispatch and daily at 00:10 UTC (07:10 WIB). On production runs it refreshes the GitHub contribution snapshot, checks and builds the site with metrics disabled for accessibility tests, and passes the verified snapshot to the deploy job. The production build restores the existing metrics endpoint, validates the static output, then deploys it directly. No automated commits are made. Pull requests never deploy. Production runs are serialized and superseded revisions are skipped.

Configure these repository Actions secrets before merging or dispatching the production workflow:

- `CLOUDFLARE_API_TOKEN` — Cloudflare token scoped to the target account with Workers Scripts Edit (and any required account read permission). Do not grant D1 or KV permissions for frontend deployment.
- `CLOUDFLARE_ACCOUNT_ID` — target Cloudflare account ID.

For a one-off local deployment from the repository root:

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm build
node scripts/verify-cloudflare-assets.mjs
pnpm dlx wrangler@4 login
pnpm dlx wrangler@4 deploy --config wrangler.jsonc
```

The asset verifier checks required routes, produces a root `404.html` if necessary, and enforces the Free plan's 25 MiB per-file / 20,000-file limits.

### Domain cutover

1. Deploy to the temporary workers.dev URL printed by Wrangler; verify the homepage, blog, search, OG images, audio, Dino game, sitemap and a missing URL returning HTTP 404.
2. The temporary domain is intentionally outside the existing metrics CORS allowlist. Do not enable production metric writes from the preview; verify the API with the canonical origin separately.
3. Record the existing DNS target for rollback. In the Cloudflare dashboard, attach `portfolio.nabilrn.space` as the frontend Worker's Custom Domain; replace only the conflicting DNS record when ready. Add the matching Custom Domain route to root `wrangler.jsonc` so future deployments preserve it. A token managing this route also needs the appropriate zone Workers Routes permission.
4. Verify HTTPS, canonical URLs, deep links, and analytics/engagement on the production domain. Run the workflow manually to verify refresh and redeployment.
5. Only after these checks, retire the old MyPaaS project and remove its obsolete GitHub secrets. Audit other workloads and back up the VPS before cancelling it.

Rollback: restore the previous DNS target and remove the frontend Worker's Custom Domain while the old origin remains available. The metrics Worker, D1 and legacy KV are independent and must not be deleted.

## Use, fork, and remix

This portfolio is open source under the [MIT License](LICENSE).

You are free to fork, copy, modify, redesign, and use the repository for personal or commercial projects. Keep the original copyright and license notice as required by the MIT License. Third-party dependencies and assets remain subject to their own licenses.

If this repository helps you or becomes a starting point for your own portfolio, a GitHub star is appreciated. A star is not a condition of the license.

This repository is maintained as my personal portfolio and is **not accepting external code contributions or pull requests**. If you want to change or extend it, fork the repository and maintain your own version. See [CONTRIBUTING.md](CONTRIBUTING.md) for the repository policy.

## Repository notes

- The site is a static Astro deployment; no Docker runtime is required.
- Generated output, local pnpm store data, environment files, and editor state are ignored.
- Google site verification is served from `public/`.
