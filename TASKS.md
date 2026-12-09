# Tasks — portfolio optimization

Canonical scope and detailed checklists: [docs/optimization-plan.md](docs/optimization-plan.md).

| Phase | State | Next action |
|---|---|---|
| 1 Asset self-hosting | Verified locally | Obtain university media reuse permission |
| 2 Frontend performance | December 8–9 RUM follow-up and Dino-only arcade in PR #37 | Verify field LCP and Dino CLS after an authorized release |
| 3 Metrics Worker deployment | Local readiness verified. Production blocked | Confirm token scope, rate-limit namespace IDs and quota, then authorize manual workflow dispatch |
| 4 Database efficiency | Corrections passed local SQLite and Wrangler D1/KV | Run production read-only inventory and verify backups before authorizing Worker rollout |
| 5 Cloudflare edge | One live Web Analytics beacon verified. December 8–9 RUM supplied | Compare field results after release |
| 6 Finalization | PRs #34–#36 included on main | Review the focused RUM follow-up before authorizing a release |

The current follow-up targets the education photo, Dino layout stability, and measured rendering costs. The under-50 KB campus variant depends on confirmed redistribution rights. INP needs more field samples.

## Agent workflow

Read AGENTS.md, the master plan, PROGRESS.md and docs/cloudflare-operations.md. Inspect latest main and open PRs. Work through independent items sequentially, make narrowly scoped commits, update progress and test evidence at each checkpoint, and open a PR. Do not reimplement already merged work. No automatic merge or live deployment of new changes. No paid services or destructive operations. If a task is blocked, record it and move to the next safe task. Stop at a reviewable milestone if continuation cannot be completed in the current run.
