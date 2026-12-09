# Codex handoff

Repository: `nabilrn/nabilrn.github.io`.
Use the latest main once the planning PR is merged, or the planning branch `docs/portfolio-optimization-plan` as the starting ref if it remains open. Do not create a competing implementation branch without checking existing PRs.

## Task prompt

Implement the portfolio infrastructure optimization plan from AGENTS.md, TASKS.md, PROGRESS.md, docs/optimization-plan.md and docs/cloudflare-operations.md.

Begin with Phase 1: inventory browser-loaded assets, vendor only the pinned Simple Icons and Lobe Icons variants actually used by SkillWaterfall, retain licenses and exact visual behavior, switch to local paths, and add asset integrity checks. Capture baseline and after-change browser evidence where possible. Do not vendor university images without confirmed usage rights.

Then continue through Phase 2 and other independently executable safe work. For blocked cloud account actions, data retention or migrations, document the exact owner action and continue non-blocked tasks. Keep the UI unchanged, the site static, search limited to pages/blog, and infrastructure within Cloudflare Free limits. Do not add R2 or paid products.

Use existing CI and test commands. Maintain TASKS.md and PROGRESS.md with exact commit, tests, evidence, blockers and next task. Open a reviewable PR with changes and tests. Do not automatically merge, deploy new changes, mutate production counters, delete data, or change unrelated DNS. Report actual measured performance, not hypothetical targets.
