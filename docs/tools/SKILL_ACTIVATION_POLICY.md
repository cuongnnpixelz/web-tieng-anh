# Skill Activation Policy (`PRE-00`)

> **Core Rule**: Never activate all skills at once. Activate **only** the Primary skill(s) for the current task domain, plus Supporting skills only when the task genuinely requires them. When multiple skills share similar capabilities, use the designated Primary skill below.

## 1. Domain Routing Matrix (13 Required Categories)

| # | Task Domain | Primary Skill / Tool | Supporting Skills / Tools | Explicitly Inactive / Avoid |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Product Planning** | `brainstorming`, `writing-plans` | `using-superpowers`, `executing-plans`, `writing-guidelines` | Coding/UI/DB skills (`frontend-design`, `supabase`, `playwright`) |
| 2 | **Website Research** *(when authorized)* | `webanalyze` CLI + built-in `browser` / `search_web` | `playwright` MCP (DOM/accessibility structure), `chrome-devtools` MCP (network/perf/styles) | Running both `playwright` and `chrome-devtools` on the same check without reason |
| 3 | **Reverse Engineering** | `reverse-engineer-anything` (`rea` MCP / CLI) | `chrome-devtools` CLI (live bundle/network capture if needed) | `craft-anything` (excluded) |
| 4 | **UI/UX Design** | `ui-ux-pro-max` | `frontend-design` (visual craft/copy), `ui-styling`, `web-design-guidelines`, `figma-*` (only if Figma file is provided) | `design`, `banner-design`, `slides`, `brand` unless creating marketing assets/decks |
| 5 | **Software Architecture** | `writing-plans`, `brainstorming` | `vercel-composition-patterns`, `supabase` (schema/auth boundaries) | Low-level testing or styling skills |
| 6 | **Frontend Development** | `vercel-react-best-practices` | `vercel-composition-patterns`, `vercel-react-view-transitions`, `frontend-design` | `vercel-react-native-skills` (mobile-only, never load for web), `deploy-to-vercel` |
| 7 | **Backend Development** | `supabase` | `writing-plans`, `test-driven-development` | Frontend styling skills |
| 8 | **Database Engineering** | `supabase-postgres-best-practices` | `supabase` | Frontend/browser skills |
| 9 | **Code Intelligence** | `codegraph` (`codegraph_explore` / CLI) | Built-in `read_file` on exact line ranges returned by CodeGraph | Brute-force multi-file `grep` + full-file reads |
| 10 | **Testing** | `test-driven-development`, `playwright` (`@playwright/test` / `webapp-testing`) | `playwright` MCP (exploratory E2E), `verification-before-completion`, `systematic-debugging` | `chrome-devtools` unless debugging browser internals/LCP/memory |
| 11 | **Security** | `supabase` (RLS/Auth audit) + `supabase-postgres-best-practices` | `web-design-guidelines`, `verification-before-completion` | Unsanctioned probing tools; never bypass auth or access controls |
| 12 | **Performance Optimization** | `vercel-react-best-practices` + `chrome-devtools` (`chrome-devtools` CLI / MCP) | `vercel-optimize` (only if deployed on Vercel), `supabase-postgres-best-practices` (DB queries) | Heavy Playwright MCP loops when `chrome-devtools` trace suffices |
| 13 | **Multi-agent Orchestration** | Antigravity built-in `invoke_subagent` / `run_workflow` | `dispatching-parallel-agents`, `subagent-driven-development`, `requesting-code-review` | `swarm` (only when user explicitly invokes `/swarm`), `SoduWork` (excluded) |

## 2. Conflict Resolution Rules

1. **Browser Automation Overlap (`playwright` MCP vs `@playwright/cli` vs `webapp-testing` vs `chrome-devtools`)**:
   - **Deterministic E2E / CI test suites**: Use Node `@playwright/test` or Python `webapp-testing`.
   - **Single-shot CLI inspection / screenshots**: Prefer `@playwright/cli` or `chrome-devtools` CLI (low token cost).
   - **Interactive agent exploration**: Use `playwright` MCP (accessibility tree).
   - **Network, Console, Performance Traces, LCP, Memory**: Use `chrome-devtools` MCP / CLI.
2. **UI Design Overlap (`ui-ux-pro-max` vs `frontend-design` vs `design` vs `ui-styling`)**:
   - Use `ui-ux-pro-max` as Primary for structured design system generation (palette, typography, UX rules, tokens).
   - Add `frontend-design` only when shaping bespoke hero/exam layout polish and anti-cliché microcopy.
   - Do not load `design`, `brand`, `slides`, or `banner-design` during regular app UI coding.
3. **Code Analysis Overlap (`codegraph` vs `rea` vs `read_file`)**:
   - **Local repo (`D:\TOEIC-PRACTICE\src`)**: Use `codegraph` first, then `read_file` with targeted `StartLine`/`EndLine`.
   - **External packaged/compiled artifacts**: Use `rea` only when source is unavailable.
