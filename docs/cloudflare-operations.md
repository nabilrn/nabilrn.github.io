# Cloudflare Free-tier operations

## Frontend
Static Assets remains assets-only (no Worker execution for static requests). Cloudflare already uses ETag revalidation and edge caching. `public/_headers` enables immutable browser caching for Astro fingerprinted assets under the configured `/assets/` directory, one-day caching for audio, and same-origin framing (needed for the arcade), nosniff, referrer and permissions policies. HTML, search index and sitemap retain Cloudflare's default revalidation; do not use a global Cache Everything rule. CSP is intentionally deferred pending an inventory of inline scripts, remote images, fonts and the analytics beacon.

The existing main CI deployment verifies security headers, immutable asset headers and HTTP routes. No new paid service or plan change is needed.

## Metrics API
Deploy independently, only after reviewing the CI results and using credentials authorized for this existing Worker and its bindings. The `Metrics Worker` workflow validates changes with tests and an unauthenticated Wrangler dry run. To publish, configure the repository Actions secret `CLOUDFLARE_METRICS_API_TOKEN` using a separately scoped token authorized to deploy this Worker with its existing bindings. Select **Actions > Metrics Worker > Run workflow**, branch `main`. The workflow deploys only on manual dispatch and verifies the API without altering engagement counters. No D1 migrations are run. Do not reuse the frontend token without reviewing its scope.

Alternatively, deploy locally:

```bash
cd worker
pnpm dlx wrangler@4.172.1 deploy --dry-run
pnpm dlx wrangler@4.172.1 deploy
```

Keep the existing D1 and legacy KV bindings. No migration is required for this release. Confirm the rate-limit namespace IDs 2026120901 and 2026120902 are not used elsewhere in the account. Worker rate limits are approximate and local to a Cloudflare location; 240 reads/min and 120 writes/min per IP are coarse starting thresholds, with shared NAT tradeoffs. They do not cap global traffic or prevent distributed abuse. CORS allows writes from the canonical frontend only; Origin is not authentication. GET remains public. JSON bodies are limited to 4 KiB, with structured error responses and 429 Retry-After. The analytics write uses one atomic D1 batch rather than independent requests.

Structured Worker logs are configured at 10% sampling with invocation logs and traces disabled to reduce ingestion and avoid logging raw URLs/visitor IDs. Check account-level Observability free allowance and usage in the dashboard; do not enable paid Logpush/Log Explorer or automatic plan upgrades. Verify settings and deployment via the dashboard.

Read-only smoke test after deployment:

```bash
curl -fsS -H 'Origin: https://portfolio.nabilrn.space' https://portfolio-metrics-api.nabilrizkinavisa.workers.dev/analytics/summary
curl -i -X OPTIONS -H 'Origin: https://portfolio.nabilrn.space' -H 'Access-Control-Request-Method: POST' https://portfolio-metrics-api.nabilrizkinavisa.workers.dev/analytics/view
curl -i -X POST -H 'Origin: https://invalid.example' -H 'Content-Type: application/json' -d '{}' https://portfolio-metrics-api.nabilrizkinavisa.workers.dev/analytics/view
```

Expect 200 with 24 hourly buckets, 204, and 403, respectively. Test one legitimate article like/unlike manually; never stress-test the production API.

## Dashboard-only setup
- Web Analytics: Analytics & Logs > Web Analytics > Add a site > select portfolio.nabilrn.space; choose automatic setup if supported, verify beacon and real-user data. Avoid duplicate manual and automatic beacons. This is independent of D1 homepage counters.
- Observatory: run a synthetic speed test for the portfolio hostname; compare LCP/INP/CLS with RUM once data accumulates.
- WAF: zone Security > WAF, check the Free Managed Ruleset and review existing rules. Restrict new rules to the portfolio hostname; the wildcard tunnel serves unrelated applications. The metrics workers.dev hostname is not covered by the nabilrn.space zone WAF rules. Do not add global challenges that break crawlers or analytics.
- Compression: check Brotli/gzip on frontend responses before changing a zone rule; Cloudflare automatically negotiates compression. Do not create redundant rules.
- D1: inspect metrics and slow/expensive queries and row counts. The schema already has composite primary keys for (hour,path), (hour,visitor_id) and (post_id,visitor_id); do not blindly add indexes. Explicit hour-only indexes overlap the composite keys but should be removed only after comparing query plans and workload measurements. Analytics data grows indefinitely; choose retention with owner approval and backup before any deletion. Legacy KV reconciliation is still active and must be audited before removal. In particular, historical MAX(likes) reconciliation can restore a previously decreased like count; verify historical data before changing the migration behavior.
- Costs: keep Workers Free, review shared account quotas and usage; do not enable R2, paid observability, paid WAF, or extra storage for this release.

References:
- https://developers.cloudflare.com/workers/static-assets/headers/
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- https://developers.cloudflare.com/workers/observability/logs/workers-logs/
- https://developers.cloudflare.com/observability/pricing/
- https://developers.cloudflare.com/web-analytics/get-started/
- https://developers.cloudflare.com/d1/best-practices/use-indexes/
