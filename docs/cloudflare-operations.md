# Cloudflare Free-tier operations

## Frontend
Static Assets remains assets-only (no Worker execution for static requests). Cloudflare already uses ETag revalidation and edge caching. `public/_headers` enables immutable browser caching for Astro fingerprinted assets under `/assets/` and one-day caching with revalidation for audio and unversioned icons. It also preserves same-origin framing for the arcade and sets nosniff, referrer and permissions policies. HTML, search index and sitemap retain Cloudflare's default revalidation. Keep global Cache Everything disabled.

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
curl -i -X OPTIONS -H 'Origin: https://invalid.example' -H 'Access-Control-Request-Method: POST' https://portfolio-metrics-api.nabilrizkinavisa.workers.dev/analytics/view
```

Expect 200 with 24 hourly buckets, 204, and 403, respectively. Only perform a live article like/unlike after explicit authorization to change production engagement data. Otherwise, use the read-only checks above. Never stress-test the production API.

## Dashboard-only setup
- Web Analytics uses the owner-provided manual beacon in `src/components/Page.astro` on production builds. Keep the registered site in **Enable with JS Snippet installation** mode; do not enable automatic injection for the same pages. The public site tag is not an API credential. Cloudflare supports automatic SPA navigation tracking and same-apex subdomains with a shared site tag. Build checks require one beacon on each indexed route; production checks verify one beacon on homepage and blog. Confirm actual RUM ingestion for `portfolio.nabilrn.space` in the dashboard. The manual beacon posts to `https://cloudflareinsights.com/cdn-cgi/rum`; local preview hostnames do not match the registered domain. No changes to D1 counters. Local Lighthouse covers synthetic checks without a paid Observatory upgrade.
- WAF: zone Security > WAF, check the Free Managed Ruleset and review existing rules. Restrict new rules to the portfolio hostname; the wildcard tunnel serves unrelated applications. The metrics workers.dev hostname is not covered by the nabilrn.space zone WAF rules. Do not add global challenges that break crawlers or analytics.
- Compression: check Brotli/gzip on frontend responses before changing a zone rule; Cloudflare automatically negotiates compression. Do not create redundant rules.
- D1: inspect metrics and slow/expensive queries and row counts. The schema already has composite primary keys for (hour,path), (hour,visitor_id) and (post_id,visitor_id); do not blindly add indexes. Explicit hour-only indexes overlap the composite keys but should be removed only after comparing query plans and workload measurements. Analytics data grows indefinitely; choose retention with owner approval and backup before any deletion. Legacy KV reconciliation is still active and must be audited before removal. In particular, historical MAX(likes) reconciliation can restore a previously decreased like count; verify historical data before changing the migration behavior.
- Costs: keep Workers Free, review shared account quotas and usage; do not enable R2, paid observability, paid WAF, or extra storage for this release.

### Published Free limits and observed edge behavior

- Static assets-only requests are free and unlimited, with 20,000 files per Worker version and a 25 MiB per-file cap. The local build contains 114 files. Worker script execution has a 100,000-request daily account limit. [Static Assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
- D1 Free includes 5 million rows read and 100,000 rows written per day, 5 GB total storage and up to 10 databases. Maintain room for shared account usage. [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- Cloudflare lists a shared Observability Free allowance of 0.5 GB ingestion per day and seven days' retention under pricing effective December 1, 2026. Check the account's Billable Usage before deploying sampled logs. The Free Managed Ruleset is available on all plans. [Observability pricing](https://developers.cloudflare.com/observability/pricing/) · [WAF managed rules](https://developers.cloudflare.com/waf/managed-rules/) · [Observatory](https://developers.cloudflare.com/speed/observatory/)
- Public responses negotiated Brotli, gzip and identity for the homepage and a fingerprinted stylesheet. Cloudflare reported cache hits, HTML `max-age=0, must-revalidate`, immutable stylesheet caching and HTTP/3 advertisement via `Alt-Svc`. The stylesheet's ETag returned 304 on a conditional request. Check dashboard-specific compression and TLS settings, scoped WAF and actual RUM collection with account access.
- A local report-only trial with `default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'` reported inline scripts, inline styles and style attributes, data fonts and images, GitHub API connections and both university hosts. A future policy needs explicit handling for those sources and the canonical metrics API. Inventory the actual analytics beacon before enforcing a policy. Recheck CSS masks, same-origin audio and arcade frames under the candidate policy in preview.

The following report-only compatibility candidate produced zero violations for the homepage, Dino frame, BGM playback and a blog article in the Chromium preview. It accounts for the current inline code and asset sources. Replace the inline allowances with reviewed hashes or another security design before calling it a strict CSP, and verify live analytics hosts with dashboard access.

```http
Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://fti.unand.ac.id https://www.unand.ac.id; font-src 'self' data:; connect-src 'self' https://api.github.com https://portfolio-metrics-api.nabilrizkinavisa.workers.dev; media-src 'self' data:; frame-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'
```

### D1 fixture audit and reconciliation design

SQLite 3.53.1 fixtures used 720 hours of synthetic data, with 25 paths and 100 visitors per hour. The four existing rolling-summary queries returned identical results with either the current hourly indexes or the composite primary-key indexes alone. With 100 warm measurements of all four queries, median time was 0.701 ms with the hourly indexes and 0.696 ms with composite keys only. Both performed bounded hour-range searches. Distinct visitors still used a temporary B-tree and the top-page query still used temporary group/sort B-trees. The timings do not justify an index change without workload and write-cost data from D1.

The deployed legacy implementation can restore an unlike by applying `MAX` on every request. Its separate state/counter calls also allow misaligned counts under concurrency. The follow-up Worker treats existing canonical post and visitor rows as authoritative, including explicit false visitor state. It inserts missing rows from the existing KV namespace without overwriting a concurrent insert. Read responses join both primary keys in one query. A warm canonical read requires one D1 statement and zero KV operations. When both rows are missing, the original five possible KV lookups still provide the historical fallback.

A like or article view updates the aggregate and visitor state in the same D1 batch. Article views count once per visitor and still contribute each accepted pageview to site analytics. Explicit like states are idempotent. An API call that omits a desired state remains a toggle, and an accepted share remains an increment. Neither represents a deduplicated event without a request identifier.

The Worker change uses the existing schema and no migration. Existing D1 rows, historical tables and KV keys stay in place. Compare aggregate counts against historical sources with read-only account access before rollout. If an existing canonical aggregate is below legacy KV, preserve it while auditing provenance. The difference alone does not establish data loss because it can represent valid decrements.

Before release, verify a tested D1 and KV recovery backup and record the deployed versions. An old Worker version that reapplies legacy `MAX` is an unsafe rollback once new engagement writes occur. Prepare a rollback build that retains insert-only legacy reconciliation and verify it against a restored fixture. Keep retention and duplicate indexes in place until actual D1 row/write usage and recovery have been verified.

## Owner actions for release

| Blocker | Action and permission | Expected result and verification |
|---|---|---|
| Follow-up frontend release | Review [PR #35](https://github.com/nabilrn/nabilrn.github.io/pull/35) and authorize its merge to `main` after required checks pass. The current merge authorization covered PR #34. | The frontend deploy job runs. Verify the reported commit, public routes, asset integrity and cache headers in [Portfolio CI](https://github.com/nabilrn/nabilrn.github.io/actions/workflows/ci.yml). |
| Metrics token and release | In the Cloudflare token editor, confirm or create an account-scoped token with **Workers Scripts Edit** for the existing account. Save it as `CLOUDFLARE_METRICS_API_TOKEN` in repository Actions secrets. Confirm the two documented rate-limit namespace IDs and the observability allowance, then authorize the Worker rollout after verifying the D1/KV recovery point. This session has no Cloudflare account credentials and the GitHub integration returned 403 for secret metadata. [Cloudflare API tokens](https://dash.cloudflare.com/profile/api-tokens) · [GitHub Actions secrets](https://github.com/nabilrn/nabilrn.github.io/settings/secrets/actions) | The existing **Metrics Worker → Run workflow → main** deploys the reviewed bundle with existing bindings. Confirm that its read-only smoke job returns 24 buckets and the canonical-origin preflight returns 204 with `Access-Control-Max-Age: 600`. A production write smoke test requires explicit authorization. [Metrics Worker workflow](https://github.com/nabilrn/nabilrn.github.io/actions/workflows/metrics-worker.yml) |
| Production history and retention | With D1/KV read access, record D1 usage, table sizes and hourly growth from the existing `portfolio-metrics` database, plus read-only coverage of the `LEGACY_METRICS` namespace. Have an authorized operator record the D1 Time Travel recovery point, retain a private KV backup and rehearse a restore against isolated resources. Production migrations, retention changes and legacy retirement require explicit authorization after this verification. [D1 dashboard](https://dash.cloudflare.com/?to=/:account/workers/d1) · [Workers KV dashboard](https://dash.cloudflare.com/?to=/:account/workers/kv/namespaces) | D1 row/read/write baselines and the rolling growth rate are available. Recoverability and historically conflicting counts can be verified before rollout. Index or retention decisions can then be evaluated against actual usage. |
| RUM, WAF, TLS and billing | With zone and account read access, open `nabilrn.space`. Under **Speed → Observatory** and **Analytics & Logs → Web Analytics**, locate `portfolio.nabilrn.space` and verify that one beacon collects RUM. Under **Security → WAF**, record the Free Managed Ruleset and host scoping. Under **SSL/TLS → Edge Certificates** and **Network**, verify TLS and HTTP/3 settings. Check **Billing → Billable Usage** on the hosting account. [Portfolio zone dashboard](https://dash.cloudflare.com/4bfdace13a8f558f066ea6e93e3d41d8/nabilrn.space) · [Account billing](https://dash.cloudflare.com/4bfdace13a8f558f066ea6e93e3d41d8/billing) | Verify account entitlement and actual usage. Use a direct QUIC-capable client to confirm HTTP/3 if needed. The available proxy verified the `Alt-Svc` advertisement and negotiated HTTP/2. Once samples accumulate, report field p75 LCP, CLS and INP, and confirm any CSP analytics allowlist. |
| University image rights | Ask the university and faculty for written permission to host and resize the exact rectorate JPEG and faculty-hosted logo. Confirm attribution and trademark conditions. The university's site-level rights metadata does not establish the terms for each file. [Rectorate photo](https://www.unand.ac.id/images/gedung%20rektorat.jpg) · [Faculty-hosted logo](https://fti.unand.ac.id/en/informasi/berita-dan-peristiwa/item/download/25_1ba5358f423fd20c18051fec9e856b64.html) | With clearance, make responsive local versions using the existing crop and styling, add attribution and hashes, then verify matching renders and removal of both third-party requests. |

References:
- https://developers.cloudflare.com/workers/static-assets/headers/
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- https://developers.cloudflare.com/workers/observability/logs/workers-logs/
- https://developers.cloudflare.com/observability/pricing/
- https://developers.cloudflare.com/web-analytics/get-started/
- https://developers.cloudflare.com/d1/best-practices/use-indexes/
