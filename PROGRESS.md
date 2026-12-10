# Progress — portfolio optimization

## 2026-12-09 — baseline checkpoint

Main baseline: `387227f74ddb946ac9d893e8c58b55a669b7a0d1`.
- [x] Serverless frontend deployed; custom domain and production HTTP checks verified.
- [x] Repository cleanup and removal of project search entries merged.
- [x] Static security/cache headers deployed and verified: [production CI](https://github.com/nabilrn/nabilrn.github.io/actions/runs/48283180192).
- [x] Metrics Worker hardening merged; regression tests and Wrangler dry-run passed.
- [x] Independent manual Metrics Worker workflow merged.
- [x] Preliminary asset source audit; pinned SVG sources identified.
- [ ] Phase 1 implementation not started.
- [ ] Performance baseline not measured.
- [ ] Metrics Worker production deployment not verified.
- [ ] Cloudflare dashboard features not verified.
- [ ] Production D1/KV reconciliation, query audit and retention not completed.

The [master plan](docs/optimization-plan.md) tracks scope and acceptance criteria. This section preserves the initial baseline.

## 2026-12-09 — Phase 1 asset checkpoint

- Implementation branches from planning commit `7462243` in PR #33, which is based on main `387227f`.
- Vendored 34 Simple Icons and 13 Lobe SVGs byte-for-byte from the pinned inputs, verified independently against GitHub and jsDelivr. Retained Azure, icon-specific attribution and upstream notices. [Source and integrity manifest](docs/skill-icon-sources.json)
- Each of the 48 referenced SVGs passed the built-output integrity check. The production build and existing arcade and search checks passed. The HTML is 303,292 bytes versus 335,308 before changes, before compression.
- Browser inputs include homepage SVG masks, an optimized local avatar, inline/data SVG, self-hosted Inter and JetBrains Mono, same-origin arcade and sprites, and same-origin audio. Blog covers and OG images are local. The two university images are fetched on the homepage. GitHub stars and the metrics Worker are dynamic browser requests. Contribution snapshots and the Duolingo streak use build-time network paths. Social, maps, resume, source and article links navigate only when activated.
- The two university URLs responded with image media types. The university homepage has a site-level rights metadata tag, and the faculty download and rectorate photo lack asset-specific attribution or permission evidence. Keep the current URLs pending confirmation from the rights holder, including logo usage terms.
- Next: browser comparison, measured client-side efficiency work and independent Worker checks.

## 2026-12-09 — Phase 2 performance checkpoint

- Chromium requested all 48 icons successfully both times, with 47 jsDelivr image requests moving to the portfolio origin. The homepage trace stayed at 78 requests, with two university image requests as the remaining external presentation assets. Blog index, all four articles and the 404 produced no external presentation requests.
- Replaced 704 listeners attached to rendered waterfall items with two capture listeners on the waterfall. Removed a duplicate 1,603-byte profile script. The shared home lifecycle still supplies the map and streak links on initial and client-side navigation.
- Build and asset verification passed. Homepage HTML is 301,761 bytes before compression, down 33,547 bytes from the planning baseline. Existing CSS, media loading behavior and feature timings are preserved.
- Three Lighthouse runs per device and revision showed a desktop median improvement from 56 to 69 and a mobile median change from 72 to 70. The lab runs varied in how many university image bytes transferred. See the final benchmark notes for timings and caveats.

## 2026-12-09 — Phase 3 Worker readiness checkpoint

- Wrangler 4.172.1 dry run verified D1, read-only legacy KV, canonical origin and the configured 240-read/120-write limiters. Bundle size was 17.59 KiB, or 4.56 KiB gzip.
- With migration 0001 applied to an isolated local D1 fixture, Wrangler dev verified duplicate article views, repeated explicit likes, unlike, share, canonical-origin preflight, rejected foreign origin, invalid input and a 24-bucket summary. Unit tests independently verified `429` and `Retry-After: 60`.
- Read-only checks of the existing public runtime returned 200 with 24 buckets and 204 for canonical-origin preflight. The live preflight lacked the new bundle's 600-second preflight cache header. These checks do not verify the new Worker deployment.
- GitHub's installation returned 403 for secret metadata. The owner needs to confirm the dedicated token and its scope, check namespace ID uniqueness and log allowance in Cloudflare, and authorize the manual deployment. Production write smoke checks require separate authorization.

## 2026-12-09 — Phase 4 database checkpoint

- The local query-plan comparison and both SQLite-backed reproductions are recorded in the [operations runbook](docs/cloudflare-operations.md). The tests track the two known data issues as TODOs and assert the required behavior.
- Production row counts, D1 usage, history provenance and the retention window require a read-only account audit. Owner sign-off and a verified recovery backup are prerequisites for production reconciliation or retirement of historical storage.

## 2026-12-09 — Phase 5 edge checkpoint

- Verified public Brotli/gzip/identity negotiation, immutable caching and conditional 304 for a fingerprinted asset, plus the existing HTTP/3 advertisement. Published Free allowances and the local report-only CSP findings are in the [operations runbook](docs/cloudflare-operations.md).
- Existing account settings, RUM data, WAF scope, TLS settings and billing usage require dashboard access. No account settings were changed. Lighthouse served as the Free-compatible synthetic benchmark.

## 2026-12-09 — Phase 6 review checkpoint

- Waterfall crops matched pixel for pixel at 1440×1000, 820×1180 and 390×844, in both themes, and on desktop Codex brand-color hover in each theme. Captures used fixed time, reduced motion, pinned SVG response fixtures for the baseline and blocked university media in both revisions to isolate the visual comparison. Full-page captures had small dynamic frame and text raster differences. Browser interaction checks separately exercised the live local arcade and waterfall behavior.
- Astro check reported zero errors, warnings or hints. Node 22.23.5 ran the contribution and Worker suites with 12 passing tests and two expected TODO reproductions. Pa11y CI passed all six URLs. The verified feature commits are `30d6c73`, `1d19497` and `5c86b55`.
- Audited source imports, public assets, vendor notices and declared dependencies. No additional files qualified for removal. Maintained the [benchmark methodology and acceptance results](docs/optimization-plan.md#implementation-evidence).
- Remaining owner actions are university media reuse clearance, authorized metrics deployment and production smoke, Cloudflare settings and RUM review, and a read-only D1/KV audit before retention or reconciliation. Review the implementation and GitHub checks before authorizing any release.

## Checkpoint template

Date / commit / branch / PR:
- Completed:
- Tests and evidence:
- Remaining:
- Blockers and owner action:
- Next safe task:

## 2026-12-09 — PR #34 release review

- Reviewed the implementation and parsed all 48 SVGs to verify their hashes and lack of active or external content. Addressed review findings on benchmark report filenames and authorization for production engagement writes.


## 2026-12-09 — PR #34 released and follow-up work started

- Merged [PR #34](https://github.com/nabilrn/nabilrn.github.io/pull/34) at `bfa887e` after its two review fixes and green checks. GitHub recorded #33 as merged by ancestry. [Production deployment](https://github.com/nabilrn/nabilrn.github.io/actions/runs/48290716768) passed.
- Verified live homepage, blog and article, sitemap, search index, robots, Dino asset, custom 404, and the new Go SVG hash and one-day cache policy. The live edge returned Brotli and gzip, security headers and HTTP/3 advertisement. The public metrics summary still returned 24 buckets using a read-only request.
- A saved mobile trace attributed 842 ms and 266 ms raw parent layout events to Dino's per-frame media query. The first follow-up build removed the repeated query, reduced waterfall markup and consolidated clock, experience and contribution lifecycle. Further work rendered the already-approved education and lower panels in static HTML and removed duplicate home engagement reads.
- Both prior TODO regressions now pass as ordinary tests. The Worker imports legacy values only where canonical rows are missing and applies state and counter changes transactionally. Isolated Wrangler 4.172.1 D1/KV verified a legacy unlike and 60 concurrent or retried operations. No production Worker, binding, schema or data changes were made.

## 2026-12-09 — Follow-up implementation and verification

- [PR #35](https://github.com/nabilrn/nabilrn.github.io/pull/35) carries Worker correction `51054f0` and the verified frontend implementation through `3920536`. Node 22 passed all 16 tests, with both former TODOs active. A local D1 trigger then rejected the second statement of a like batch. A read confirmed D1 rolled back the preceding aggregate update. Wrangler dry run produced a 16.73 KiB bundle, or 4.53 KiB gzip.
- Rendered the existing panels in static HTML, delegated contribution tooltip events, removed duplicate homepage engagement reads, and preserved a typed search query while the index arrives. Kept the waterfall layout and timing while removing redundant markup and tracked both experimental and retained changes in the [benchmark evidence](docs/optimization-plan.md#follow-up-performance-and-correctness).
- Verified the CSP compatibility candidate with local report-only headers. Internet smoke checks confirmed existing edge behavior and the live summary's 24 buckets. The proxy could not negotiate QUIC, so the public check establishes HTTP/3 advertisement only.
- The final fixed-response profile reduced sampled blocking from 3,858 to 1,714 ms on mobile and from 1,334 to 691 ms on desktop. With real external requests, final Lighthouse medians were 70 mobile and 71 desktop. The same-session release baseline was 71 on both. Lighthouse 95+ and field Web Vitals remain open.
- The follow-up frontend and Worker remain pending release authorization. The production audit, account access and university rights actions are listed in the [operations runbook](docs/cloudflare-operations.md#owner-actions-for-release).

## 2026-12-09 — RUM-guided photo and arcade follow-up

- Branched from main `f913457`, which includes PRs #34–#36 and the active Cloudflare Web Analytics beacon. Read-only production HTML contains one beacon.
- December 8–9 production RUM supplied by the owner reported LCP P50 1,206 ms, P75 2,584 ms, and P90/P99 15,608 ms. The rectorate photo was the LCP element, with 2,445 ms resource load time and 2,027 ms render delay. The standalone Dino route had CLS 0.89 attributed to the arena wrapper. INP had one good sample and remains insufficient to diagnose.
- The university origin served a 545×307 JPEG of 152,636 bytes with a seven-day cache lifetime. No file-specific redistribution permission was established. Moved the media-qualified high-priority hint into the document head. The matching image uses eager, high-priority loading and browser-selected decoding in that wide layout. Narrow screens retain lazy, low-priority loading. The all-width eager experiment pulled the offscreen mobile photo into startup and was replaced. The photo URL, dimensions, crop, filters, and hover styling stay the same.
- Baseline Chromium traces reproduced arena movement through idle, play and pause on the direct game route and in the homepage iframe. The exact field score of 0.89 did not reproduce. Fixed the 150 px arena track and its two text slots, sized the iframe to its existing bento track, and coalesced resize work with a width and pixel-ratio guard. The embedded baseline arena moved 29.14 px across the three states, with a 0.06790 sum of layout-shift entries without recent input in this test. The candidate held the arena at 21.50 px throughout, with zero frame layout-shift entries. Both direct-page runs had zero idle CLS.
- Private encoding trials at 320, 480 and 545 px produced WebP files of 14.3, 27.9 and 36.4 KB at quality 84, and AVIF files of 10.1, 18.7 and 25.3 KB at quality 55. The trials establish a size range. Visual approval and the correct source size for the desktop cover crop still need confirmation after permission is obtained. No derivative was added to the site or pull request.

### Cold and warm browser measurements

Baseline `f913457` and responsive candidate `9d3ddbc` used Chromium 156 and Playwright 1.58.2. Three alternating pairs per device started in fresh contexts and revisited each build in the same context for the warm run. Virtual desktop was 1350×940 with 40 ms RTT, 10.24 Mbps down and 1× CPU. Mobile was 412×823 with 150 ms RTT, 1.638 Mbps down and 4× CPU. Both builds used local HTTP fixtures serving identical university image bytes with a 450 ms response delay and a 10-minute cache lifetime. The timing window extended 3.8 seconds from DOMContentLoaded. The beacon was blocked in lab runs.

| Median | Baseline cold | Candidate cold | Baseline warm | Candidate warm |
|---|---:|---:|---:|---:|
| Desktop photo request start | 115 ms | 73 ms | 67 ms | 65 ms |
| Desktop photo transfer duration | 763 ms | 839 ms | 0 ms | 0 ms |
| Desktop photo LCP | 2,180 ms | 2,200 ms | 1,240 ms | 1,248 ms |
| Desktop delay after photo response | 1,250 ms | 1,288 ms | 1,174 ms | 1,179 ms |
| Mobile avatar LCP | 1,220 ms | 1,308 ms | 572 ms | 620 ms |

All 12 warm photo requests used the browser cache. The warm mobile candidate median uses two LCP samples because the third trace did not report one inside the observation window. Desktop photo discovery moved earlier, but the fixture showed no material improvement in LCP or render delay. The preload moved from HTML byte 196,653 into the head at byte 201. Effective desktop request priority was High, with one photo request per visit. The mobile request stayed Low and followed the avatar. The same two mobile and four desktop WOFF2 files loaded in both revisions.

### Cold Lighthouse with real university URLs

Three cold runs per revision and device used the same local Astro preview configuration, Chromium 156 and Lighthouse 13.7.0 default mobile or desktop preset. The baseline was sampled earlier in the same session. [Reproduction commands](docs/optimization-plan.md#lighthouse-measurements)

| Median | Baseline desktop | Candidate desktop | Baseline mobile | Candidate mobile |
|---|---:|---:|---:|---:|
| Performance score | 67 | 75 | 72 | 70 |
| LCP | 1.22 s | 1.09 s | 2.09 s | 2.10 s |
| CLS | 0.00019 | 0.00029 | 0.00000 | 0.00000 |
| Total blocking time | 817 ms | 548 ms | 1,925 ms | 2,661 ms |
| Photo request start | 62 ms | 42 ms | 939 ms | 879 ms |

The rectorate photo was LCP in the desktop runs. The local avatar remained LCP on mobile. Style and layout remained the largest main-thread category (desktop 2,375 → 1,801 ms, mobile 5,426 → 6,777 ms). Trace samples showed PNG and JPEG decode work, with style and layout larger overall. Mobile long tasks were distributed across the document and the arcade or navigation scripts. Fonts and request totals stayed stable at 80 requests on desktop and 78 on mobile. These lab results leave 95+ and the mobile TBT regression open. They do not establish a production LCP or CLS improvement, and TBT is not INP.

### Review and acceptance

- [PR #37](https://github.com/nabilrn/nabilrn.github.io/pull/37) contains the focused changes. Build, static asset checks, all 16 Node regressions and the CI accessibility audit passed. The final Chromium trace still showed zero direct and embedded arena shift entries across idle, play and pause.
- Compared photo crop, filter, and photo and iframe geometry across 1440×1000, 820×1180, 390×844 and 320×720. Chromium exercised both themes, keyboard and touch, game audio initialization, Snake and Pong start controls, unchanged-width and real resize behavior, SPA return and one beacon execution. The new stable text slots place the pause message in the instruction row.
- Homepage lab LCP and CLS were within the numeric targets. The supplied production LCP p75 and Dino CLS are above target and need post-release RUM. One good INP sample is insufficient to evaluate field p75. Release approval and university redistribution clearance remain open. [Release evidence and blockers](https://github.com/nabilrn/nabilrn.github.io/pull/37)

## 2026-12-09 — Dino-only scope update

- Kept the changes on [PR #37](https://github.com/nabilrn/nabilrn.github.io/pull/37) and used its prior head `0cecbc4` as the arcade benchmark baseline. The build removes the game selector and switching code along with eight Snake and Pong files totaling 21,211 bytes. The Dino heading, source link, frame, card dimensions and stable instruction and control slots are retained.
- The embedded game preloads and requests one sprite sheet for the current display density. Desktop and mobile browser traces selected the 1× and 2× sheets respectively. Idle blinking is driven by timers for closing and opening the eyes, with the animation-frame loop reserved for active play. Reduced motion, tab visibility and navigation still govern idle work.
- Native iframe lazy loading was tested at 390 px wide and heights of 430, 540, 640 and 844 px. Chromium requested the game before scroll in all of those tests. The iframe keeps its eager source so the visible game remains immediately available. These changes keep the responsive education photo scheduling from the earlier PR commits.
- At 1440×940, 390×844, 390×640 and 320×720, the Dino iframe made five initial requests instead of six and scheduled zero animation-frame callbacks during a 3.8-second idle window, compared with 204–218 before. Blinking still occurred. The arena and iframe geometry matched, with zero frame layout-shift entries through idle, play and pause. Keyboard, touch, audio initialization, and theme switching passed. Screenshots of the game matched pixel for pixel at 1440×940, 820×1180, 390×844 and 320×720 in both themes. These checks also covered reduced-motion changes, page hide and restore, and SPA return from the blog.

### Dino-only cold Lighthouse results

Three alternating cold runs per revision and device used Lighthouse 13.7.0 and Chromium 156, the default device presets, local production builds with the engagement API disabled, and the real university and beacon URLs. The comparison uses the prior PR head and Dino-only commit `7355cba`. Values are medians.

| Metric | Desktop before | Desktop Dino only | Mobile before | Mobile Dino only |
|---|---:|---:|---:|---:|
| Performance score | 69 | 66 | 70 | 70 |
| LCP | 1.29 s | 1.29 s | 2.07 s | 2.08 s |
| Homepage CLS | 0.00018 | 0.00018 | 0.00000 | 0.00062 |
| Total blocking time | 724 ms | 721 ms | 2,571 ms | 2,714 ms |
| Main-thread work attributed to Dino runner | 213 ms | 71 ms | 795 ms | 94 ms |
| Style and layout | 2,004 ms | 3,388 ms | 5,888 ms | 6,236 ms |

The Dino work reduction did not translate into a homepage score gain. Style and layout remained the largest measured main-thread category, while LCP was nearly unchanged. In the three candidate mobile traces, raw layout events accounted for 1,100–1,619 ms per run and image decode events for 27–37 ms. Lab LCP and CLS met their numeric targets. The Lighthouse 95+ goal remains open. Field LCP, CLS and INP require production RUM after an approved release.

### Dino-only cold and warm Chromium results

Three cold and warm pairs per device used the same 450 ms campus image fixture, viewport sizes, network and CPU settings as the earlier cold and warm browser measurements. Each pair used a fresh browser context followed by a repeat navigation in that context. The benchmark used unchanged external asset bytes and blocked the beacon for repeatability.

| Median LCP | Before cold | Dino only cold | Before warm | Dino only warm |
|---|---:|---:|---:|---:|
| Desktop campus photo | 2.42 s | 2.32 s | 1.24 s | 1.23 s |
| Mobile avatar | 1.36 s | 1.22 s | 0.61 s | 0.93 s |

The photo hit the browser cache in all 12 warm runs. Desktop used four fonts and mobile two in each run. Mobile warm candidate LCP ranged from 0.63 to 3.76 seconds, so the warm median difference needs more samples to interpret. These are synthetic results.

The site build, Cloudflare asset verification, Astro checks, 16 Node regression tests and the GitHub accessibility audit passed. The build contains 106 static assets. The pull request is the review checkpoint.

## 2026-12-09 — homepage rendering follow-up

- Started `codex/homepage-rendering-profile` from deployed main `6a014ff40c1e595dd5d3642eebce6c62f3e0c1a4`, which includes PR #37.
- Chromium's instrumented baseline trace on a 412×823 viewport at 4× CPU throttling showed three expensive document-root layout passes during startup (2,732, 2,664 and 1,768 ms). These are trace timings with invalidation and stack collection enabled. They identified where to look rather than supplying the benchmark medians. Isolating the contribution and education panels each removed much of that work. Both participate in the intrinsic sizing of the nested, single-column board grids. A CSS-only probe replacing the three outer stacked grids with block flow reduced combined style and layout time from 9.57 s to 0.95 s with matching panel geometry. The final comparison uses separate, uninstrumented browser runs.
- The stacked board now uses normal block flow. For wide landscape viewports, a flex column keeps the original row split and the two existing column grids. The first prototype used default grid stretch for the outer rows and made desktop Lighthouse style and layout slower, from 1,768 to 2,976 ms across five cold pairs. Replaced that variant after isolated desktop probes of the flex rows measured 1,075 ms combined style and layout, compared with 1,869 ms for the first prototype. The waterfall tracks are positioned inside their existing clipped columns so their repeated sequences stay out of grid sizing. Their transforms, direction, timing, masks and hover behavior are preserved.
- In the desktop interaction trace, the display-frame functions compiled as `G` and `U` map to `springShift` and `paintGradient` in `nrMarkController.ts`. The first handles the spring geometry and the second moves the radial gradient. The spring repeatedly parsed SVG data attributes and repainted identical positions. The candidate parses the coordinates once and skips redundant paints and settled spring starts. The motion constants and rendered paths are preserved.
- A controlled NR comparison advanced the same 936 frame callbacks through 12 press and release cycles per run. Across five alternating pairs, median time to run the callbacks fell from 190 to 123 ms, and SVG writes fell from 41,184 to 40,176. Both revisions reached the same press transform and returned to exactly the same paths at rest. This isolates the animation's DOM work from browser painting.

### Final cold Lighthouse comparison

Baseline `6a014ff` and candidate `08c9edc` each ran five times per device in Chromium 156 and Lighthouse 13.7.0. Both were local production builds with the engagement API disabled and the real university and Web Analytics request URLs. Every run started with cold storage. The order alternated which build went first in each pair. Both used the same Lighthouse presets, with 4× simulated CPU slowdown on mobile and 1× on desktop.

| Median | Mobile baseline | Mobile candidate | Desktop baseline | Desktop candidate |
|---|---:|---:|---:|---:|
| Performance score | 71 | 80 | 75 | 84 |
| Style and layout | 5,597 ms | 1,789 ms | 1,902 ms | 1,061 ms |
| Total blocking time | 2,318 ms | 824 ms | 555 ms | 357 ms |
| LCP | 2.08 s | 2.08 s | 1.10 s | 1.11 s |
| CLS | 0 | 0 | 0.00029 | 0.00029 |

The candidate improved score, style and layout time, and total blocking time in all five pairs on both devices. Median style and layout time fell 68% on mobile and 44% on desktop. Candidate scores ranged from 78–83 mobile and 80–93 desktop. Desktop TBT fell below 200 ms in two of five runs, and all candidate LCP and CLS samples met their thresholds. The Lighthouse 95+ and median TBT below 200 ms targets remain open. These are synthetic results.

Panel bounds matched at 19 distinct viewport sizes across the geometry sweeps, including breakpoints and 3840×2160. At five viewport sizes in both themes, all 50 matching screenshot pairs of the waterfall, NR panel, Dino viewport, education photo, and experience panel were pixel-identical under fixed time and reduced motion. GitHub's Astro check, production build, asset validation, 16 Node regression tests and accessibility audit passed. [PR #38](https://github.com/nabilrn/nabilrn.github.io/pull/38)

### SPA and interaction verification

- Traced the homepage → blog → homepage Astro navigation on mobile and desktop. The experience rail's `updateOverflowState` ResizeObserver ran once on homepage initialization and once on return. The observed callbacks took at most 0.4 ms in the traced navigations. With the expensive work attributed to grid sizing, the existing observer and read/write timing were retained.
- Verified waterfall motion and desktop hover, contribution tooltip keyboard focus, search, theme switching, Dino start and pause with audio initialized, and one Web Analytics beacon execution through SPA return. Both revisions produced three pre-existing lexical redeclaration errors from the blog's legacy per-card inline script. The active shared dialogs opened from all blog cards and closed with Escape in both revisions. The PR keeps the existing engagement implementation and request behavior.
- The PR is the review checkpoint. Frontend deployment is pending release approval.

## 2026-12-10 — engagement controller consolidation

- Branched from deployed main `d359de6e22acbd7e7ed0c81bd650ed6093db7751`, which includes PR #38.
- The blog cards previously emitted a script with top-level lexical declarations. The page-wide delegated controller already received clicks, while the older script also loaded counters and owned article view tracking. Removed the per-card script, its hidden dialog and toast, and its special Astro swap hook. The shared dialog, buttons, keyboard behavior, heart animation and site Web Analytics beacon remain in use.
- The controller uses one article view request for both tracking and counters, with a read-only fallback if the response fails. A failed response never triggers a second view mutation. Feed and home surfaces use read-only hydration. Like responses update only likes, share responses update only shares, and the controller keeps the exact count behind compact formatting. An in-progress clipboard action blocks another click on the same copy control until it completes.
- A fresh mobile startup trace at the baseline scored 86 with 534 ms TBT. Simulated style and layout accounted for 1,483 ms versus 420 ms script evaluation. The heaviest raw layout slices were rooted at the document, with no script stack or forced-reflow attribution. Lighthouse attributed 83 ms to the Dino runner and 60 ms to the Astro router, and the controller was below its script attribution threshold. The trace did not justify speculative homepage scheduling changes.

### Five-pair cold Lighthouse comparison

Baseline `d359de6` and the candidate ran five cold pairs per device using the PR #38 methodology. Chromium 156 and Lighthouse 13.7.0 used the same mobile and desktop presets, local production previews with the engagement API disabled, and the real university and Web Analytics URLs. Which build went first alternated by pair.

| Median | Mobile baseline | Mobile candidate | Desktop baseline | Desktop candidate |
|---|---:|---:|---:|---:|
| Performance score | 84 | 85 | 80 | 84 |
| Total blocking time | 607 ms | 560 ms | 413 ms | 327 ms |
| Style and layout | 1,474 ms | 1,517 ms | 1,127 ms | 1,043 ms |
| LCP | 2.08 s | 2.07 s | 1.12 s | 1.10 s |
| CLS | 0 | 0.00062 | 0.00029 | 0.00029 |

Score and TBT improved in three of five pairs on each device. Mobile candidate scores ranged from 79 to 93 and desktop scores from 76 to 89. The best TBT was 283 ms on mobile and 224 ms on desktop. These runs show variability and no consistent general homepage speedup. Every candidate run met the LCP and CLS targets. Lighthouse 95+ and sub-200 ms TBT remain open.

The blog index fell from 115,592 to 53,637 bytes before compression, a 54% reduction. The candidate keeps one shared dialog where the baseline emitted that dialog plus four dormant copies.

### Engagement and browser regression evidence

The Chromium API fixture intercepted all engagement requests. No production API writes were used in these checks.

| Scenario | Baseline | Candidate |
|---|---|---|
| Home → blog SPA navigation | 3 lexical redeclaration errors, 5 counter reads for 4 cards | 0 errors, 4 reads |
| Direct article load | 2 counter reads and 1 view write | 1 view write with counters in the response |
| SPA article navigation | 1 counter read, no view write after the legacy script failed | 1 view write and no separate read |
| Failed article view response | — | 1 view attempt followed by 1 read |
| Two copy clicks before the clipboard resolved | 2 share writes | 1 share write |

The fixture exercised a rapid like and unlike, preserving the two intended boolean requests. The baseline briefly rendered 2.1 likes from a compact 1.1K label, and the candidate kept the correct 1.1K value through the change. Repeated initialization on the same article sent no extra request. The homepage sent two card reads and one summary request, and the analytics beacon executed once through SPA navigation.

All measured homepage panel bounds matched at 19 viewport sizes. The same 50 homepage screenshot pairs from PR #38 matched pixel for pixel. Another 12 pairs of feed controls, article docks, and shared dialogs also matched on mobile and desktop in both themes, with identical fixture counts and a common preview URL in the dialog. Astro checks, build, asset validation, the 16 Node regressions, and the CI accessibility audit passed. [PR #39](https://github.com/nabilrn/nabilrn.github.io/pull/39)

### Review follow-up

- Reproduced the hydration regressions reported by CodeRabbit and Codex. An early like stayed at 1 after the read returned 100, and a failed early share hid the server total of 75.
- Reconciled pending likes against the read's confirmed count and liked state. A delayed read keeps a newer confirmed write, and hydration respects the existing retry backoff.
- Separated confirmed shares from pending increments. Reads and share writes are ordered per post so a snapshot cannot double-count a pending increment. A failed write removes its optimistic increment without replaying the mutation. The request may wait for an in-flight read or share for the same post, while the UI still responds immediately.
- Added six deterministic controller tests to CI, covering failed writes, delayed snapshots, rapid reversals, same-post queueing and repeat initialization. The changes leave the existing markup and styles in place.
