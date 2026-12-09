# Tasks — portfolio optimization

Canonical scope and detailed checklists: [docs/optimization-plan.md](docs/optimization-plan.md).

| Phase | State | Next action |
|---|---|---|
| 1 Asset self-hosting | Verified locally | Obtain university media reuse permission |
| 2 Frontend performance | Follow-up implemented and benchmarked. Lighthouse 95+ remains unmet | Review PR #35, obtain university media clearance and collect RUM |
| 3 Metrics Worker deployment | Local readiness verified. Production blocked | Confirm token scope, rate-limit namespace IDs and quota, then authorize manual workflow dispatch |
| 4 Database efficiency | Corrections passed local SQLite and Wrangler D1/KV | Run production read-only inventory and verify backups before authorizing Worker rollout |
| 5 Cloudflare edge | Free entitlements, public headers and local CSP audit complete | Verify plan, quotas, RUM, WAF and TLS settings through the dashboard |
| 6 Finalization | PR #34 merged and live portfolio verified. PR #35 open for review | Review the follow-up and authorize any additional release |

## Agent workflow

Read AGENTS.md, the master plan, PROGRESS.md and docs/cloudflare-operations.md. Inspect latest main and open PRs. Work through independent items sequentially, make narrowly scoped commits, update progress and test evidence at each checkpoint, and open a PR. Do not reimplement already merged work. No automatic merge or live deployment of new changes. No paid services or destructive operations. If a task is blocked, record it and move to the next safe task. Stop at a reviewable milestone if continuation cannot be completed in the current run.
