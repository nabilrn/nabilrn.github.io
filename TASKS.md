# Tasks — portfolio optimization

Canonical scope and detailed checklists: [docs/optimization-plan.md](docs/optimization-plan.md).

| Phase | State | Next action |
|---|---|---|
| 1 Asset self-hosting | Verified locally | Obtain university media reuse permission |
| 2 Frontend performance | Benchmarked and verified locally | Collect real-user measurements after dashboard verification |
| 3 Metrics Worker deployment | Local readiness verified. Production blocked | Confirm token scope, rate-limit namespace IDs and quota, then authorize manual workflow dispatch |
| 4 Database efficiency | Local audit and regression reproductions complete | Authorize production read-only audit and verify reconciliation and backup |
| 5 Cloudflare edge | Free entitlements, public headers and local CSP audit complete | Verify plan, quotas, RUM, WAF and TLS settings through the dashboard |
| 6 Finalization | Local verification complete | Review PR and GitHub checks. Any release requires owner authorization |

## Agent workflow

Read AGENTS.md, the master plan, PROGRESS.md and docs/cloudflare-operations.md. Inspect latest main and open PRs. Work through independent items sequentially, make narrowly scoped commits, update progress and test evidence at each checkpoint, and open a PR. Do not reimplement already merged work. No automatic merge or live deployment of new changes. No paid services or destructive operations. If a task is blocked, record it and move to the next safe task. Stop at a reviewable milestone if continuation cannot be completed in the current run.
