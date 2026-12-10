# Skill Registry (`PRE-00`)

> Inventory of Antigravity Skills discovered globally (`~/.gemini/config/skills`, `~/.agents/skills`, `~/.gemini/config/plugins/*/skills`). Built-in Antigravity skills (`agy-customizations`, `antigravity-guide`, etc.) are omitted from third-party install counts.

## 1. Installed Skill Packages Summary

| Source Repository | Version / Ref | License | Install Location | Skills Count | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `obra/superpowers` | `7.0.2-agy.a9b6a98c` | MIT | `C:\Users\ACER\.gemini\config\plugins\superpowers\skills\` | 15 | Installed & Validated |
| `nextlevelbuilder/ui-ux-pro-max-skill` | `2.15.0` | MIT | `C:\Users\ACER\.agents\skills\ui-ux-pro-max\` | 1 (+ companion design skills) | Installed & Verified |
| `anthropics/skills` (`frontend-design`) | `main` | Apache-2.0 | `C:\Users\ACER\.gemini\config\skills\frontend-design\` | 1 | Installed & Verified |
| `anthropics/skills` (`webapp-testing`) | `main` | Apache-2.0 | `C:\Users\ACER\.gemini\config\skills\webapp-testing\` | 1 | Installed & Verified |
| `vercel-labs/agent-skills` | `main` (`package.json` private) | No root `LICENSE` file | `C:\Users\ACER\.gemini\config\skills\` | 8 | Installed & Verified |
| `supabase/agent-skills` | `0.1.9` | MIT | `C:\Users\ACER\.gemini\config\skills\` | 2 | Installed & Verified |
| `morluto/rea` (Pre-existing) | Skill `v42` (`rea-agents@6.7.0`) | MIT | `C:\Users\ACER\.gemini\config\skills\reverse-engineer-anything\` | 1 | Pre-installed & Aligned |
| `skill-creator` (Pre-existing) | — | — | `C:\Users\ACER\.agents\skills\skill-creator\` | 1 | Pre-installed |
| `figma` plugin (Pre-existing) | `2.2.239-agy.82ddeba0` | Partner plugin | `C:\Users\ACER\.gemini\config\plugins\figma\skills\` | 18 | Pre-installed (Enabled) |
| `meshy` plugin (Pre-existing) | `0.1.0` | Partner plugin | `C:\Users\ACER\.gemini\config\plugins\meshy\skills\` | 1 | Pre-installed (Disabled) |

## 2. Detailed Skill Inventory by Source

### A. `obra/superpowers` (`superpowers` plugin — 15 skills, 1 session-start hook)
- `brainstorming` — Creative/feature design exploration before implementation
- `writing-plans` — Detailed multi-step implementation planning
- `executing-plans` — Inline plan execution workflow
- `subagent-driven-development` — Delegating independent tasks to subagents with review
- `dispatching-parallel-agents` — Coordinating 2+ independent parallel tasks
- `test-driven-development` — Red/green TDD workflow
- `systematic-debugging` — Root-cause debugging before proposing fixes
- `verification-before-completion` — Mandatory fresh verification evidence before completion claims
- `requesting-code-review` / `receiving-code-review` — Rigorous code review workflows
- `using-git-worktrees` / `finishing-a-development-branch` — Isolated git branch/worktree workflows
- `writing-skills` / `using-superpowers` / `diagnosing-superpowers` — Meta-skills for skill authoring & diagnosis

### B. `nextlevelbuilder/ui-ux-pro-max-skill` (`ui-ux-pro-max`)
- `ui-ux-pro-max` — Design system generator & BM25 search (`scripts/search.py` via Python 3.12) covering 80 UI styles, 194 palettes/rules, 74 font pairings, 141 UX guidelines, 22 tech stacks.
- Companion skills already present in `C:\Users\ACER\.agents\skills\`: `design`, `design-system`, `ui-styling`, `brand`, `banner-design`, `slides`.

### C. `anthropics/skills` (Selected 2 skills)
- `frontend-design` — High-craft aesthetic direction, typography, layout anti-cliché guidance.
- `webapp-testing` — Python Playwright automation toolkit (`scripts/with_server.py` + `examples/`).

### D. `vercel-labs/agent-skills` (8 skills)
- `vercel-react-best-practices` — React/Next.js performance rules (waterfalls, bundle size, SSR, re-renders).
- `web-design-guidelines` — 100+ Web Interface Guidelines (a11y, focus, forms, typography, i18n).
- `vercel-composition-patterns` — Compound components & scalable React API architecture.
- `vercel-react-view-transitions` — React `<ViewTransition>` and CSS view-transition recipes.
- `vercel-optimize` — Vercel cost, caching, CWV, and route performance optimization.
- `deploy-to-vercel` / `vercel-cli-with-tokens` — Vercel deployment workflows.
- `writing-guidelines` — Technical documentation style & clarity audit.
- `vercel-react-native-skills` — Mobile React Native/Expo *(kept inactive for web-only TOEIC scope)*.

### E. `supabase/agent-skills` (2 skills)
- `supabase` — Full Supabase stack (Auth, SSR, Database, Storage, Edge Functions, Realtime, RLS).
- `supabase-postgres-best-practices` — Postgres schema, indexing, RLS, locking, and query tuning.

### F. Bundled Optional Skills (Not Copied to Active Discovery to Save Context)
- `chrome-devtools-mcp` ships 8 reference skills inside `C:\Users\ACER\AppData\Roaming\npm\node_modules\chrome-devtools-mcp\skills\` (`chrome-devtools`, `chrome-devtools-cli`, `a11y-debugging`, `cookie-debugging`, `debug-optimize-lcp`, `inspect-in-devtools`, `memory-leak-debugging`, `troubleshooting`). Can be read on-demand without polluting global skill discovery.
