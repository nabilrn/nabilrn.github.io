# Portfolio infrastructure optimization — master plan

Status: approved planning direction, implementation not started for the new asset/performance scope.
Recorded: 2026-12-09 (Asia/Jakarta).
Baseline: main at `387227f74ddb946ac9d893e8c58b55a669b7a0d1`.
Repository: nabilrn/nabilrn.github.io.
Production: https://portfolio.nabilrn.space.

## Objective

Keep the Astro portfolio fully serverless, self-host static presentation assets, reduce unnecessary network and database work, and use appropriate Cloudflare Free capabilities without changing the approved design or enabling paid products.

## Current baseline (verified vs pending)

- Frontend: assets-only Cloudflare Worker `portfolio-web`, custom domain active, Astro static build output `dist` with hashed assets under `/assets/`.
- Metrics: separate `portfolio-metrics-api` Worker, D1 canonical storage, read-only legacy KV binding. PR #31 hardening is merged but not deployed to the metrics runtime.
- PRs #30, #31 and #32 merged. Production frontend CI run [48283180192](https://github.com/nabilrn/nabilrn.github.io/actions/runs/48283180192) passed including security and immutable-cache headers. Search includes pages and published blog articles only; do not restore Projects.
- Metrics regression tests and Wrangler dry-run passed; production deployment requires the dedicated `CLOUDFLARE_METRICS_API_TOKEN` and explicit manual workflow dispatch. Follow [cloudflare-operations.md](cloudflare-operations.md).
- External assets remain: Simple Icons and Lobe Icons in SkillWaterfall, and university logo/photo in EducationOverlayBase. Full inventory is still required.
- Lighthouse, RUM, account quotas, D1 query plans, current WAF settings and complete live interaction tests have not been measured.
- No R2, Workers AI, Pages migration, extra VPS, new paid services, or database deletion in this scope.

## Non-negotiable constraints

1. Design locked: preserve all layout geometry, breakpoints, typography, dark/light modes, brand colors, icon scales, waterfall timing, animations, NR mark, BGM, arcade and handwritten details. No redesign. Capture before/after screenshots at representative desktop, tablet and mobile sizes.
2. Keep Astro static, pnpm and TypeScript; reuse existing tools. Do not introduce a runtime dependency without measured need.
3. Free-tier only; verify current official limits and account usage before enabling products. Rp0 additional hosting cost is conditional on quotas, excluding domain registration.
4. Do not expose tokens, personal visitor IDs or raw logs. Never create paid products, change unrelated DNS/tunnel rules, apply destructive migrations, purge legacy KV or modify retention without owner approval.
5. Branch from latest main or this planning branch; check other open PRs before edits. Keep implementation PRs scoped, run all tests, and do not merge or deploy new changes without owner authorization. Do not claim production validation without evidence.
6. Public site stays English-only. Preserve SEO, sitemap, Google verification, published blog content, Ctrl/Cmd+K full article-body search, and accessibility. External hyperlinks and explicitly approved dynamic APIs are not static asset dependencies.

## Phase 1 — Asset self-hosting (first implementation milestone)

- [ ] Inventory browser-loaded image, CSS mask/background, SVG, font, script, iframe, and audio URLs across all routes. Separate static dependencies, intentional outbound links, and dynamic API requests.
- [ ] Download only the required source SVG variants from the existing pinned upstream commits, preserving viewBox, paths, colors, and scale. Do not bulk-import whole libraries.
- [ ] Vendor Simple Icons and Lobe Icons to `public/icons/simple-icons/` and `public/icons/lobe-icons/`; retain Azure SVG or relocate it consistently with references. Record source URL, upstream revision, license and any trademark caveat in a manifest and retain required notices.
- [ ] Update SkillWaterfall local URL resolution while preserving CSS mask mono/color layering, per-icon scales and repeat timing. Do not change labels, order or animations.
- [ ] Verify university logo/photo licensing before vendoring. If permitted, fetch originals and convert to efficient local images without altering crop/appearance. If permissions cannot be established, report that as a blocker and do not misrepresent the asset as cleared; obtain owner decision.
- [ ] Set a bounded browser-cache policy for unversioned icon URLs (e.g. one day with revalidation) or use content-hashed names for immutable caching. Keep existing /assets/ immutable policy; do not cache HTML globally.
- [ ] Add asset-integrity tests for all referenced local icons, valid SVG data and expected build output. Ensure no jsDelivr icon references remain in emitted frontend; do not fetch CDN icons during daily build.
- [ ] Compare before/after rendering and browser network traces, including dark/light mode and mobile.

### Exact source pins and inventory seed

`src/components/home/SkillWaterfall.astro` currently defines:

- Simple Icons commit `7f18aaa676087b8240b6f4ff58a6720be282da59`, source `https://cdn.jsdelivr.net/gh/simple-icons/simple-icons@<commit>/icons/<slug>.svg`.
- Lobe Icons commit `c450bacad7a78b13470ab78da2d4d034cbb0c880`, source `https://cdn.jsdelivr.net/gh/lobehub/lobe-icons@<commit>/packages/static-svg/icons/<slug>[-color].svg`.
- 34 Simple Icons: go, nodedotjs, express, fastify, hono, postgresql, redis, prisma, typescript, react, nextdotjs, svelte, astro, flutter, kotlin, android, git, gitlab, docker, podman, githubactions, redhatopenshift, argo, redhat, caddy, cloudflare, akamai, proxmox, vmware, linux, googlecloud, nginx, debian, ubuntu.
- 9 Lobe monochrome icons: aws, openai, codex, claude, claudecode, antigravity, opencode, cursor, githubcopilot. Also preserve the 4 color variants codex-color, claude-color, claudecode-color, antigravity-color.
- Azure local: `public/icons/microsoft-azure.svg`. Expected seed: 47 newly vendored SVGs plus Azure (verify source at execution time).
- `EducationOverlayBase.astro`: official UNAND logo and rektorat photo URLs; inspect exact source and usage rights.
- Inline SVG social and UI components, local fonts, BGM and arcade already exist. Keep their existing licenses.

## Phase 2 — Frontend performance

- [ ] Capture reproducible Lighthouse baseline (mobile and desktop), browser network waterfall, bytes transferred, request count, JavaScript long tasks, font loading and layout shifts. Record tool version, throttling, environment, URL and median of repeated runs.
- [ ] Audit duplicate lifecycle bindings/fetches, asset preloads, responsive images, image decoding, font subsets, BGM initial loading, iframe loading and animation costs. Make only measured improvements; preserve immediate user interaction and approved visuals.
- [ ] Verify Brotli/gzip negotiation, cache-control, ETag and repeat-navigation behavior from live deployment when authorized.
- [ ] Add reproducible performance checks without introducing unnecessary ongoing costs. CI should catch asset regressions; distinguish noisy lab budgets from reliable gates.

## Phase 3 — Metrics Worker production readiness

- [ ] Verify dedicated token scope and availability; never read or print its value. Use existing manual Metrics Worker workflow with owner authorization.
- [ ] Validate Wrangler bundle, D1/KV bindings and rate limiter namespace IDs. Keep current 240 reads/min and 120 writes/min per IP per location as provisional; measure before changing. Confirm account Observability allowance before enabling sampled logs.
- [ ] Verify live API status, origin rules, payload validation, 429 behavior in isolated tests, and 24-hour analytics. No production load test or counter mutation without permission.
- [ ] Test legitimate like/unlike, view and share behavior on local/staging D1 first; verify live behavior only with authorized smoke actions. Confirm log privacy and sampling.

## Phase 4 — Database efficiency and data preservation

- [ ] Inspect D1 schema, row counts, measured query costs and EXPLAIN QUERY PLAN using local fixtures first and authorized production read-only queries if available.
- [ ] Audit duplicate hourly indexes and repeated legacy KV lookups. Benchmark before proposing schema changes.
- [ ] Reproduce historical MAX(likes) reconciliation bug and potential concurrent counter inconsistencies in tests. Design a safe fix that preserves original historical records and idempotency.
- [ ] Propose analytics retention based on actual usage; obtain explicit owner approval before any deletion. Backup and verify reconciliation of legacy D1/KV data before proposing retirement. Do not remove bindings or historical tables merely because newer D1 exists.

## Phase 5 — Cloudflare edge configuration

- [ ] Check current official Free entitlements and existing account settings.
- [ ] Enable/verify Web Analytics and RUM only with account access/authorization; prevent duplicate beacons. Keep D1 public counters independent.
- [ ] Run Observatory or equivalent synthetic tests where available; compare real-user Core Web Vitals when sufficient samples accumulate.
- [ ] Review WAF Free Managed Ruleset, hostname-scoped rules, TLS, HTTP/3 and compression. Do not modify wildcard tunnel or unrelated applications. workers.dev metrics host is outside the nabilrn.space zone WAF.
- [ ] Audit CSP in report-only or test environment first. Preserve inline scripts, CSS masks, images, audio, arcade frames and approved API/analytics access.

## Phase 6 — Repository finalization

- [ ] Audit orphan source/assets/dependencies and remove only verified unused files. Keep all vendor licenses.
- [ ] Complete third-party asset manifest, regression tests and performance evidence.
- [ ] Update README, architecture/operations docs and task progress. Avoid duplicate documents.
- [ ] Verify build, accessibility, keyboard search, blog/SEO/OG, themes, NR mark, BGM, arcade and analytics behavior. Final review and authorized live deployment.

## Acceptance criteria

| Measure | Target | Evidence |
|---|---|---|
| Hosting service cost | Rp0 incremental within Free quotas | Account plan and usage; domain excluded |
| VPS dependency | 0 | Static frontend and Worker/D1 architecture |
| Third-party static presentation asset requests | 0, except documented rights blocker | Browser network audit across routes |
| Lighthouse performance | 95+ desktop and mobile aspiration | Repeatable median lab test, report actual results and tradeoffs |
| LCP | <=2.5 s | Real-user p75 when sufficient samples exist |
| CLS | <=0.1 | Real-user p75 |
| INP | <=200 ms | Real-user p75; do not substitute lab TBT as INP |
| Release checks | All required jobs green | Exact commit and CI links |
| Visual/feature regressions | None known | Screenshots and functional test results |
| Data loss | None | Backup, reconciliation and authorized migration evidence |

These are targets, not currently measured results. Report unmet targets rather than inventing results.

## Verification commands

```bash
pnpm install --frozen-lockfile
pnpm check
node --experimental-strip-types --test tests/githubContributions.test.mjs tests/metrics-worker.test.mjs
pnpm build
node scripts/verify-cloudflare-assets.mjs
(cd worker && pnpm dlx wrangler@4.172.1 deploy --dry-run --config wrangler.toml --outdir /tmp/metrics-worker-bundle)
```

## External blockers

- Metrics deployment token and explicit workflow dispatch.
- Cloudflare dashboard/API access for WAF, RUM, Observatory, account quotas and production D1 audit.
- University asset reuse permission.
- Owner decision and verified backup for retention, migrations or legacy KV retirement.

Continue independent safe work when a blocker is encountered; record blocker, evidence and required owner action in PROGRESS.md.
