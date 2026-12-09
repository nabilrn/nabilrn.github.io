# Tasks — portfolio optimization

Canonical scope and detailed checklists: [docs/optimization-plan.md](docs/optimization-plan.md).

| Phase | State | Next action |
|---|---|---|
| 1 Asset self-hosting | Implemented locally | Compare browser captures. University media reuse permission remains open |
| 2 Frontend performance | Baseline captured | Compare measured lifecycle and network costs |
| 3 Metrics Worker deployment | Blocked on credentials/authorization | Use existing manual workflow after owner approval |
| 4 Database efficiency | Read-only audit ready | Local query plans and regression tests |
| 5 Cloudflare edge | Blocked on dashboard access | Prepare scoped settings; no live changes without authorization |
| 6 Finalization | Pending | Consolidate evidence and final review |

## Agent workflow

Read AGENTS.md, the master plan, PROGRESS.md and docs/cloudflare-operations.md. Inspect latest main and open PRs. Work through independent items sequentially, make narrowly scoped commits, update progress and test evidence at each checkpoint, and open a PR. Do not reimplement already merged work. No automatic merge or live deployment of new changes. No paid services or destructive operations. If a task is blocked, record it and move to the next safe task. Stop at a reviewable milestone if continuation cannot be completed in the current run.
