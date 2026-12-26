# Skill Activation Policy

> **Single Canonical Routing Matrix** for `D:\TOEIC-PRACTICE` (`web-tieng-anh`).
> **Core Rule**: Never activate all skills at once. Select **1 Primary TOEIC Skill** from `.agents/skills/` for the active task, plus at most **2 Conditional Supporting Skills** only when technical boundaries genuinely intersect. Load `toeic-reading-regression-qa` at the verification phase rather than preloading it on simple read/design turns.

---

## 1. Project-Local TOEIC Skills Matrix (`.agents/skills/`)

These 7 version-controlled skills live in `.agents/skills/<skill-name>/SKILL.md`, work across both Codex and Antigravity without `skills.json`, and are self-contained (they never require a machine-global plugin to function).

| # | Project-Local Primary Skill | Task Triggers | Conditional Supporting Skills *(max 2)* | Explicit Negative Triggers *(Use Another Primary)* |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `toeic-reading-ui-ux` | Layouts, CSS tokens, responsive (`390px`–`1440px`), dark/light mode, keyboard/focus, a11y, split-pane & client-only reading tools (`passage-highlighter`, `option-eliminations`), visual defects across Dashboard, Catalog, Exam, Result/Review, Admin | `toeic-reading-regression-qa`; optional runtime globals: `ui-ux-pro-max`, `frontend-design`, `web-design-guidelines`, `vercel-react-best-practices` | Server exam timers/sync/scoring (`exam-runtime`), PDF/OCR/import logic (`content-pipeline`), SQL DDL (`postgres-data-safety`) |
| 2 | `toeic-reading-exam-runtime` | Exam session lifecycle, server-authoritative `deadline_at`/timer, IndexedDB drafts, autosave, revision sync, multi-tab recovery, resume, repeat-timed, idempotent submit, scoring, pinned `test_version`, result snapshot & Mock Test leak locks | `toeic-postgres-data-safety`, `toeic-reading-regression-qa`; optional runtime globals: `test-driven-development`, `systematic-debugging` | Pure CSS/spacing tweaks (`ui-ux`), test package import/OCR (`content-pipeline`), vocabulary basket (`learning-review-dictionary`) |
| 3 | `toeic-reading-content-pipeline` | PDF/OCR conversion, Part 6/7 layout reconstruction, XLSX/JSON import/export, Part 5–7 passage/question normalization, inline blanks, rich blocks, media assets, answer keys, evidence anchors, package validation, preview, versioned publishing | `toeic-postgres-data-safety`, `toeic-reading-regression-qa`; optional runtime globals: `test-driven-development`, `systematic-debugging` | Pure Admin page CSS (`ui-ux`), AI explanation cost/provider config (`ai-provider-governance`), explaining a single published question to a user |
| 4 | `toeic-learning-review-dictionary` | Learner Dashboard, history, Reading analytics, goals, Result-to-Review actions, wrong-answer notebook, error causes, study notes, Part 6/7 review context, Smart Dictionary selection/popup, pronunciation, word sources, recommended vocabulary save flows, vocabulary basket | `toeic-reading-ui-ux`, `toeic-ai-provider-governance`, `toeic-postgres-data-safety`, `toeic-reading-regression-qa` *(pick <= 2 matching touched boundary)* | Exam timer/autosave/scoring (`exam-runtime`), LLM provider billing/quota ceilings (`ai-provider-governance`), pure CSS (`ui-ux`) |
| 5 | `toeic-ai-provider-governance` | Reading AI explanations, passage translations, recommended vocabulary schema, Dictionary AI fallback, provider adapters, prompts, JSON schema & evidence checks, cache revalidation, mock/fixture defaults, `$0` budget & quota guards, AI Studio | `toeic-postgres-data-safety`, `toeic-reading-regression-qa`; optional runtime globals: `test-driven-development`, `verification-before-completion` | Canonical question/answer-key editing (`content-pipeline`), exam scoring (`exam-runtime`), pure AI card styling (`ui-ux`) |
| 6 | `toeic-postgres-data-safety` | SQL migrations (`supabase/migrations/`), native local PostgreSQL schema/indexes, least-privilege DB roles & grants (exam/author/worker), transaction locks, optional local Supabase/Storage adapters, `personal-backup.mjs`, disposable test DB isolation | Primary domain skill of the feature (`exam-runtime`, `content-pipeline`, `learning-review-dictionary`, or `ai-provider-governance`), `toeic-reading-regression-qa`; optional runtime global: `supabase-postgres-best-practices` | Pure frontend UI (`ui-ux`), routine TypeScript changes with no schema, locking, role, or data-safety impact |
| 7 | `toeic-reading-regression-qa` | Verification tier selection (`typecheck`, `lint`, `vitest`, `build`, `test:bundle`, isolated Playwright E2E), visual/a11y/OCR regression checks, release audits, bug triage, empirical test evidence reporting | Domain skill of the modified code; optional runtime globals: `verification-before-completion`, `webapp-testing`, `requesting-code-review` | Early conceptual Q&A or initial design planning before any test design or verification step is needed |

### Cross-Boundary Coordination Rules

- **Result UI + Wrong-Answer Filtering**: `toeic-learning-review-dictionary` owns data/filter logic; `toeic-reading-ui-ux` supports presentation; `toeic-reading-regression-qa` verifies at completion.
- **Part 7 Review + Evidence Anchor**: `toeic-learning-review-dictionary` owns review UX; add `toeic-reading-content-pipeline` only if canonical package/evidence structure changes.
- **Timer Countdown Display**: `toeic-reading-ui-ux` if strictly visual CSS; `toeic-reading-exam-runtime` is primary whenever `deadline_at`, clock offset, or expiry logic changes.
- **AI Explanation + Cache Table**: `toeic-ai-provider-governance` is primary; `toeic-postgres-data-safety` supports migration/grants; never let AI modify answer keys.
- **XLSX/PDF Import Writing to DB**: `toeic-reading-content-pipeline` is primary; `toeic-postgres-data-safety` supports transaction, author role, and rollback safety.

---

## 2. Optional Machine-Global Skills & Tooling Matrix

> **Portability Rule**: Global skills in `~/.gemini/config/*` or `~/.agents/skills/*` depend on the host application and workstation. Activate them **only if detected in the active runtime**, and subordinate them to the project-local TOEIC invariants (e.g., native local PostgreSQL over hosted Supabase; local loopback over Vercel deployment).

| # | General Engineering Domain | Optional Global Primary / Tool *(if available)* | Optional Supporting Tools | Explicitly Inactive / Avoid |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Product Planning** | `brainstorming`, `writing-plans` | `using-superpowers`, `executing-plans`, `writing-guidelines` | Unapproved scope expansion into Phase 2 Listening or public SaaS |
| 2 | **Website Research** *(when authorized)* | `webanalyze` CLI + built-in `browser` / `search_web` | `playwright` MCP (DOM/a11y), `chrome-devtools` MCP (network/perf/styles) | Running both `playwright` and `chrome-devtools` on the same check without reason; copying copyrighted exam content |
| 3 | **Reverse Engineering** | `reverse-engineer-anything` (`rea` MCP / CLI) | `chrome-devtools` CLI | Running `rea` on local repo source files; `craft-anything` unless explicitly requested by user |
| 4 | **UI/UX Design Support** | `ui-ux-pro-max` | `frontend-design`, `ui-styling`, `web-design-guidelines`, `figma-*` *(only with Figma input)* | `design`, `banner-design`, `slides`, `brand` during regular app UI work |
| 5 | **Software Architecture** | `writing-plans`, `brainstorming` | `vercel-composition-patterns` | Assuming hosted Supabase Cloud or Vercel lock-in |
| 6 | **Frontend React/Next.js** | `vercel-react-best-practices` | `vercel-composition-patterns`, `vercel-react-view-transitions` | `vercel-react-native-skills` (mobile-only, never load), `deploy-to-vercel` |
| 7 | **Backend / Local Server** | Relevant `.agents/skills/toeic-*` domain skill | `test-driven-development` | Assuming Supabase Auth/Edge Functions for the local personal app |
| 8 | **Database Tuning** | `toeic-postgres-data-safety` | `supabase-postgres-best-practices`, `supabase` *(only if optional local Supabase CLI/Storage is used)* | Running `db:reset:local` or destructive SQL on personal DB |
| 9 | **Code Intelligence** | `codegraph` (`codegraph_explore` / CLI) | Built-in `read_file` with targeted `StartLine`/`EndLine` | Brute-force multi-file `grep` + whole-file reads |
| 10 | **Testing & Debugging** | `toeic-reading-regression-qa` | `test-driven-development`, `playwright` (`@playwright/test` / `webapp-testing`), `systematic-debugging`, `verification-before-completion` | Unverified native DB E2E runs against live personal data; `--update-snapshots` without approval |
| 11 | **Security Audit** | `toeic-postgres-data-safety` + `toeic-reading-exam-runtime` | `toeic-ai-provider-governance`, `verification-before-completion` | Unsanctioned probing tools; bypassing Host/Origin/CSRF or Mock Test locks |
| 12 | **Performance Optimization** | `vercel-react-best-practices` + `chrome-devtools` CLI / MCP | `supabase-postgres-best-practices` (SQL indexes/plans) | `vercel-optimize` (unless explicitly analyzing a Vercel deployment) |
| 13 | **Multi-agent Orchestration** | Built-in `invoke_subagent` / `run_workflow` | `dispatching-parallel-agents`, `subagent-driven-development`, `requesting-code-review` | `swarm` (only when user explicitly invokes `/swarm`), `SoduWork` |

---

## 3. Tool Conflict Resolution Rules

1. **Browser Automation Overlap (`@playwright/test` vs `playwright` MCP vs `chrome-devtools` MCP/CLI)**:
   - **Deterministic E2E / CI suites**: Use `@playwright/test` (`npm.cmd run test:e2e*`).
   - **Single-shot CLI inspection / screenshots**: Prefer `playwright-cli` or `chrome-devtools` CLI (low token cost).
   - **Interactive accessibility-tree exploration**: Use `playwright` MCP (or built-in `browser` subagent).
   - **Network, Console, Performance Traces, LCP, Memory**: Use `chrome-devtools` MCP / CLI.
2. **UI Design Overlap (`toeic-reading-ui-ux` vs `ui-ux-pro-max` vs `frontend-design`)**:
   - Always load `toeic-reading-ui-ux` first for Reading tokens, split-pane/highlight rules, and Mock Test UI locks.
   - Add `ui-ux-pro-max` or `frontend-design` only when generating new component patterns or refining high-craft visual layout.
3. **Code Analysis Overlap (`codegraph` vs `rea` vs `read_file`)**:
   - **Local repo (`D:\TOEIC-PRACTICE\src`)**: Use `codegraph_explore` first, then `read_file` with targeted `StartLine`/`EndLine`.
   - **External packaged/compiled artifacts**: Use `rea` only when source is unavailable.
