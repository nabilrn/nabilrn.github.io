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

Next: Phase 1, with pre-change performance/visual baseline when feasible. See [master plan](docs/optimization-plan.md) for exact scope and acceptance criteria.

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

## Checkpoint template

Date / commit / branch / PR:
- Completed:
- Tests and evidence:
- Remaining:
- Blockers and owner action:
- Next safe task:
