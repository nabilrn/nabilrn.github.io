# AGENTS.md

Astro + TypeScript portfolio. Keep changes native to the existing stack and preserve SEO, theme behavior, search, blog, and accessibility.

## Key paths

- `src/components/Page.astro` — global shell, fonts, theme tokens, and SEO.
- `src/pages/index.astro` — portfolio homepage.
- `src/pages/blog/index.astro` — blog index and client-side article search.
- `src/pages/blog/[slug].astro` — static blog article route.
- `src/content/blog/` — Markdown blog content.
- `src/data/siteContent.ts` — single-language site copy and schema metadata.
- `src/pages/search-index.json.ts` — internal page and published blog search index.
- `worker/` — engagement metrics backend (independent Worker and D1).
- `wrangler.jsonc` — production frontend Worker and custom domain.
- `.github/workflows/ci.yml` — quality checks, daily profile refresh, frontend deployment and live smoke tests.

## Active optimization plan

Read `TASKS.md`, `PROGRESS.md`, `docs/optimization-plan.md` and `docs/cloudflare-operations.md` before continuing the optimization initiative. `docs/codex-handoff.md` contains the execution brief. Treat unverified production actions and data deletion as blocked until explicitly authorized.

## Skills

Use only when relevant:

- `.agents/skills/design-system/SKILL.md` — portfolio UI and typography.
- `.agents/skills/technical-isometric/SKILL.md` — NR isometric mark.

## Rules

- Reuse existing data and assets instead of duplicating them.
- Keep the public site English-only unless localization is explicitly requested again; do not recreate locale route wrappers or locale helper infrastructure by default.
- Do not reintroduce the legacy terminal-theme homepage.
- Prefer semantic design tokens over one-off colors.
- Keep keyboard focus and `prefers-reduced-motion` behavior intact.
- For risky visual changes, use a temporary branch-local fixture and remove it before merge; do not add permanent public dev routes.
- Run `pnpm check`, `pnpm build` and `node scripts/verify-cloudflare-assets.mjs` before completion.
- Keep the frontend static. Do not reintroduce a container, tunnel or VPS dependency.
- Preserve the production custom domain and keep frontend deployment separate from the metrics Worker.

## Commands

```bash
pnpm dev
pnpm check
pnpm build
pnpm preview
```
