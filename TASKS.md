# Tasks — portfolio optimization

Canonical scope and detailed checklists: [docs/optimization-plan.md](docs/optimization-plan.md).

| Phase | State | Next action |
|---|---|---|
| 1 Asset self-hosting | Verified locally | Obtain university media reuse permission |
| 2 Frontend performance | PR #38 deployed. [PR #39](https://github.com/nabilrn/nabilrn.github.io/pull/39) verified engagement request counts and browser regressions | Review PR #39 and track the open Lighthouse and TBT targets |
| 3 Metrics Worker deployment | Local readiness verified. Production blocked | Confirm token scope, rate-limit namespace IDs and quota, then authorize manual workflow dispatch |
| 4 Database efficiency | Corrections passed local SQLite and Wrangler D1/KV | Run production read-only inventory and verify backups before authorizing Worker rollout |
| 5 Cloudflare edge | One live Web Analytics beacon verified. December 8–9 RUM supplied | Compare field results after release |
| 6 Finalization | PRs #34–#38 included on main | Review the engagement consolidation before authorizing a release |

The current follow-up targets duplicated engagement work and measured browser bottlenecks from main commit `d359de6`. The campus image variants still depend on confirmed redistribution rights. Field INP needs more samples.

## Agent workflow

Read AGENTS.md, the master plan, PROGRESS.md and docs/cloudflare-operations.md. Inspect latest main and open PRs. Work through independent items sequentially, make narrowly scoped commits, update progress and test evidence at each checkpoint, and open a PR. Do not reimplement already merged work. No automatic merge or live deployment of new changes. No paid services or destructive operations. If a task is blocked, record it and move to the next safe task. Stop at a reviewable milestone if continuation cannot be completed in the current run.
