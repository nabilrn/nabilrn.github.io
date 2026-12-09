# Portfolio infrastructure optimization — master plan

Status: local implementation and verification complete. Production and rights-dependent items are tracked in [TASKS.md](../TASKS.md).
Recorded: 2026-12-09 (Asia/Jakarta).
Baseline: main at `387227f74ddb946ac9d893e8c58b55a669b7a0d1`.
Repository: nabilrn/nabilrn.github.io.
Production: https://portfolio.nabilrn.space.

## Objective

Keep the Astro portfolio fully serverless, self-host static presentation assets, reduce unnecessary network and database work, and use appropriate Cloudflare Free capabilities without changing the approved design or enabling paid products.

## Baseline at planning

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

- [x] Inventory browser-loaded image, CSS mask/background, SVG, font, script, iframe, and audio URLs across all routes. Separate static dependencies, intentional outbound links, and dynamic API requests.
- [x] Download only the required source SVG variants from the existing pinned upstream commits, preserving viewBox, paths, colors, and scale. Do not bulk-import whole libraries.
- [x] Vendor Simple Icons and Lobe Icons to `public/icons/simple-icons/` and `public/icons/lobe-icons/`; retain Azure SVG or relocate it consistently with references. Record source URL, upstream revision, license and any trademark caveat in a manifest and retain required notices.
- [x] Update SkillWaterfall local URL resolution while preserving CSS mask mono/color layering, per-icon scales and repeat timing. Do not change labels, order or animations.
- [ ] Verify university logo/photo licensing before vendoring. If permitted, fetch originals and convert to efficient local images without altering crop/appearance. If permissions cannot be established, report that as a blocker and do not misrepresent the asset as cleared; obtain owner decision.
- [x] Set a bounded browser-cache policy for unversioned icon URLs (e.g. one day with revalidation) or use content-hashed names for immutable caching. Keep existing /assets/ immutable policy; do not cache HTML globally.
- [x] Add asset-integrity tests for all referenced local icons, valid SVG data and expected build output. Ensure no jsDelivr icon references remain in emitted frontend; do not fetch CDN icons during daily build.
- [x] Compare before/after rendering and browser network traces, including dark/light mode and mobile.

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

- [x] Capture reproducible Lighthouse baseline (mobile and desktop), browser network waterfall, bytes transferred, request count, JavaScript long tasks, font loading and layout shifts. Record tool version, throttling, environment, URL and median of repeated runs.
- [x] Audit duplicate lifecycle bindings/fetches, asset preloads, responsive images, image decoding, font subsets, BGM initial loading, iframe loading and animation costs. Make only measured improvements; preserve immediate user interaction and approved visuals.
- [ ] Verify Brotli/gzip negotiation, cache-control, ETag and repeat-navigation behavior from live deployment when authorized.
- [x] Add reproducible performance checks without introducing unnecessary ongoing costs. CI should catch asset regressions; distinguish noisy lab budgets from reliable gates.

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
- [x] Run Observatory or equivalent synthetic tests where available; compare real-user Core Web Vitals when sufficient samples accumulate.
- [ ] Review WAF Free Managed Ruleset, hostname-scoped rules, TLS, HTTP/3 and compression. Do not modify wildcard tunnel or unrelated applications. workers.dev metrics host is outside the nabilrn.space zone WAF.
- [x] Audit CSP in report-only or test environment first. Preserve inline scripts, CSS masks, images, audio, arcade frames and approved API/analytics access.

## Phase 6 — Repository finalization

- [x] Audit orphan source/assets/dependencies and remove only verified unused files. Keep all vendor licenses.
- [x] Complete third-party asset manifest, regression tests and performance evidence.
- [x] Update README, architecture/operations docs and task progress. Avoid duplicate documents.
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

Measured results and pending verification are recorded below.

## Implementation evidence

### Browser and build

- Tested planning commit `7462243` and the implementation through `5c86b55`. The frontend changes are limited to asset URLs and client initialization in the commits `30d6c73` and `1d19497`.
- Chromium 156 and Playwright 1.58.2 exercised the homepage, blog index, every published article and the 404. The homepage retained 78 requests. Remote skill icon requests fell from 47 to zero, with all 48 skill icons returning 200. The remaining third-party presentation assets are the two university images. An independent HTTP check fetched both. The rectorate photo did not finish in the browser trace window.
- A scripted desktop run covered tooltip hover and cleanup after navigation, theme persistence, the NR mark and BGM playback across routes, all three arcade frames, keyboard article-body search, OG image, sitemap and analytics with an isolated fixture. Pa11y CI found zero WCAG2AA errors across all six sitemap URLs.
- Build verification found 114 static files, including all icon notices. The largest file was the existing 7,840,430-byte audio track. Frontend hosting is still assets-only with zero VPS dependencies. No package or Cloudflare product was added.

### Lighthouse measurements

Medians of three cold runs per revision and device. Lighthouse 13.7.0 with Chromium 156 and Node 24.22.3 ran against local Astro preview on the same Linux Cloud machine. The build used `PUBLIC_ENGAGEMENT_API_BASE=/__ci-disabled-engagement__`. The mobile default simulated 150 ms RTT, 1,638.4 kbps and 4× CPU slowdown. The desktop preset simulated 40 ms RTT, 10,240 kbps and 1× CPU slowdown.

| Metric | Baseline mobile | Implementation mobile | Baseline desktop | Implementation desktop |
|---|---:|---:|---:|---:|
| Performance score | 72 | 70 | 56 | 69 |
| LCP | 1.80 s | 2.08 s | 2.02 s | 1.36 s |
| CLS | 0.00064 | 0.00000 | 0.00044 | 0.00019 |
| Total blocking time | 1,781 ms | 3,969 ms | 2,026 ms | 856 ms |
| Reported transfer bytes | 484,056 | 1,639,397 | 1,724,386 | 1,735,420 |
| Network requests | 77 | 77 | 79 | 79 |

The mobile runs varied substantially in university media transferred. Two implementation runs downloaded the full 1.16 MB university logo while the mobile baseline reports recorded partial logo bodies. This limits attribution of the timing changes. Desktop traces loaded the same four WOFF2 files before and after, and the median number of reported long tasks fell from 17 to 8. The avatar already uses responsive WebP, audio uses metadata preload, and the same-origin arcade iframe remains eager for immediate access.

Reproduce using the same machine and Chrome executable. Run the repository commands for each revision, then wait for its preview before running Lighthouse.

```bash
pnpm install --frozen-lockfile
PUBLIC_ENGAGEMENT_API_BASE=/__ci-disabled-engagement__ pnpm build
pnpm preview --host 127.0.0.1 --port 4321
```

In a second terminal:

```bash
export CHROME_PATH=/usr/bin/chromium
revision=$(git rev-parse --short HEAD)
for device in mobile desktop; do
  preset=()
  if [[ $device == desktop ]]; then preset=(--preset=desktop); fi
  for run in 1 2 3; do
    pnpm dlx lighthouse@13.7.0 http://127.0.0.1:4321/ "${preset[@]}" \
      --only-categories=performance --chrome-flags='--headless --no-sandbox --disable-dev-shm-usage' \
      --output=json --output-path="$revision-$device-$run.json"
  done
done
```

### Acceptance results

| Criterion | Result |
|---|---|
| Rp0 incremental hosting | No new services or plan changes. Confirm actual plan and shared usage in the Cloudflare account. |
| Zero VPS dependency | Passed. The frontend remains assets-only and the metrics API remains a separate Worker with D1. |
| Zero third-party static presentation requests except rights blockers | Passed within the exception. Two university requests remain on the homepage. |
| Lighthouse 95+ | Missed on both devices. Desktop median improved, mobile median declined. |
| LCP ≤2.5 s, CLS ≤0.1, INP ≤200 ms | Lab median LCP and CLS were within the numeric targets. Real-user p75 and INP are unverified pending RUM. |
| Release checks | Local build, static asset validation, Astro check, Pa11y, Worker dry run and regression suite passed. The regression suite tracks two reproduced database issues as TODOs. |
| Visual and feature regressions | Browser interaction checks passed. See the screenshot comparison in [PROGRESS.md](../PROGRESS.md). |
| Data preservation | No production writes or schema changes. Historical data reconciliation and backup verification remain pending. |

## Follow-up performance and correctness

[PR #34](https://github.com/nabilrn/nabilrn.github.io/pull/34) deployed commit `bfa887e`. [PR #35](https://github.com/nabilrn/nabilrn.github.io/pull/35) contains the follow-up. The frontend build renders the education and lower panels directly, removes redundant homepage engagement reads, and reduces waterfall markup and layout work. The wide desktop layout preloads the existing rectorate image because it was the desktop LCP element in all of the paired diagnostic runs. The original images and feature geometry are preserved.

The first mobile trace attributed two parent-document layouts of 842 and 266 ms to a media-query read in Dino's idle animation loop. The follow-up caches that preference and listens for changes. An experiment that deferred initialization of the entire offscreen arcade eliminated its initial request in the mobile runs, but the experimental build had higher median Lighthouse blocking time than the release baseline. The retained version preserves eager arcade initialization and removes only the per-frame layout read. A separate CSS skipping experiment on the waterfall changed mobile rendering and was removed.

### Controlled browser profile

Three cold baseline/candidate pairs per device used Playwright 1.58.2 and Chromium 156, with the same local fixture responses for the existing university images and GitHub stars. The fixtures were used only in the browser harness. The viewport was 412×823 at 4× CPU slowdown for mobile and 1350×940 at 1× for desktop. The browser sampled long tasks through 2.4 seconds after window load. Sampled blocking sums time above 50 ms per main-thread task over that window. It is a diagnostic measure with a different window from Lighthouse TBT.

| Median | Released mobile | Follow-up mobile | Released desktop | Follow-up desktop |
|---|---:|---:|---:|---:|
| DOM elements | 2,179 | 1,436 | 2,179 | 1,436 |
| Layout time | 1,361 ms | 1,188 ms | 594 ms | 472 ms |
| Sampled blocking | 3,858 ms | 1,714 ms | 1,334 ms | 691 ms |
| Browser LCP | 1,128 ms | 1,144 ms | 2,592 ms | 1,408 ms |

Uncompressed homepage HTML fell from 301,761 to 237,647 bytes. The profile avatar remains responsive WebP, fonts remain the existing local subsets, and BGM retains metadata preload and playback persistence. NR geometry and pointer-driven code remain in place. Both previously reproduced engagement failures are covered as passing tests. The [operations runbook](cloudflare-operations.md#owner-actions-for-release) records the account, rights and production-data blockers.

### Lighthouse with live external asset URLs

Three cold runs per device and revision used the Lighthouse 13.7.0 presets and the reproduction commands above on local Astro preview. The released baseline includes the production code at `bfa887e`. The follow-up build uses `3920536`.

| Median | Released mobile | Follow-up mobile | Released desktop | Follow-up desktop |
|---|---:|---:|---:|---:|
| Performance score | 71 | 70 | 71 | 71 |
| LCP | 2.07 s | 2.14 s | 1.20 s | 1.18 s |
| CLS | 0.00062 | 0.00000 | 0.00021 | 0.00031 |
| Total blocking time | 2,251 ms | 2,431 ms | 703 ms | 687 ms |
| Reported transfer bytes | 658,932 | 1,614,984 | 1,735,540 | 1,710,834 |

The 95+ target remains unmet. The mobile external-media transfer varied across runs, so the controlled profile is useful for isolating layout and binding costs. The desktop LCP asset was the remote rectorate photo. The next measurable media change requires reuse clearance to resize and self-host the university images. Field p75 LCP, CLS and INP still require verified RUM collection.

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
