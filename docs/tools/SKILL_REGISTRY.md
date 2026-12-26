# Skill Registry

> Tracks both **version-controlled Project-Local Skills** (`.agents/skills/`) and the **machine-local Antigravity Global Inventory Snapshot** (`PRE-00`, `2026-12-09`).

---

## 1. Project-Local Skills (`.agents/skills/` — Shared Across Codex & Antigravity)

- **Repository Baseline**: `main` @ `0072b19636dabfc37407808810a44608bf27d5c4` + local workspace state reconciled on `2026-12-24` (including Dec 22–23 migrations and Wave 1 UX / AI Vocabulary updates).
- **Discovery Mechanism**: Standard default `.agents/skills/<skill-name>/SKILL.md` directory discovery (no `.agents/skills.json` required).
- **Routing Policy**: Governed by [SKILL_ACTIVATION_POLICY.md](SKILL_ACTIVATION_POLICY.md) (1 primary skill + at most 2 conditional supporting skills per task).

| # | Skill Name | Repo Path | Domain Scope | Antigravity Status | Codex Status |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `toeic-reading-ui-ux` | `.agents/skills/toeic-reading-ui-ux/SKILL.md` | Reading UI, tokens, responsive (`390px`–`1440px`), keyboard/a11y, split-pane & client-only reading tools | File & schema validated (`2026-12-24`); reload/new session required for active skill list injection | `NOT VERIFIED` *(verify in Codex skill picker on local workstation)* |
| 2 | `toeic-reading-exam-runtime` | `.agents/skills/toeic-reading-exam-runtime/SKILL.md` | Session lifecycle, server-authoritative timer, autosave/IndexedDB sync, repeat-timed, idempotent submit, scoring, pinned `test_version`, anti-leak locks | File & schema validated (`2026-12-24`); reload/new session required for active skill list injection | `NOT VERIFIED` *(verify in Codex skill picker on local workstation)* |
| 3 | `toeic-reading-content-pipeline` | `.agents/skills/toeic-reading-content-pipeline/SKILL.md` | PDF/OCR/layout reconstruction, XLSX/JSON import, Part 5–7 schema, inline blanks, rich blocks, media, evidence, validation & versioned publish | File & schema validated (`2026-12-24`); reload/new session required for active skill list injection | `NOT VERIFIED` *(verify in Codex skill picker on local workstation)* |
| 4 | `toeic-learning-review-dictionary` | `.agents/skills/toeic-learning-review-dictionary/SKILL.md` | Dashboard, history, analytics, goals, Review, wrong-answer notebook, error causes, study notes, Smart Dictionary & vocabulary basket | File & schema validated (`2026-12-24`); reload/new session required for active skill list injection | `NOT VERIFIED` *(verify in Codex skill picker on local workstation)* |
| 5 | `toeic-ai-provider-governance` | `.agents/skills/toeic-ai-provider-governance/SKILL.md` | AI explanations, passage translations, vocabulary metadata, Dictionary AI, schema/evidence checks, cache revalidation, mock/`$0` budget policy | File & schema validated (`2026-12-24`); reload/new session required for active skill list injection | `NOT VERIFIED` *(verify in Codex skill picker on local workstation)* |
| 6 | `toeic-postgres-data-safety` | `.agents/skills/toeic-postgres-data-safety/SKILL.md` | Native local PostgreSQL (and optional local Supabase), SQL migrations, least-privilege DB roles/grants, transactions, backup/restore, disposable test DB safety | File & schema validated (`2026-12-24`); reload/new session required for active skill list injection | `NOT VERIFIED` *(verify in Codex skill picker on local workstation)* |
| 7 | `toeic-reading-regression-qa` | `.agents/skills/toeic-reading-regression-qa/SKILL.md` | Verification tier selection (`typecheck`, `lint`, `vitest`, `build`, `test:bundle`, isolated Playwright E2E), visual/OCR regression & factual evidence reporting | File & schema validated (`2026-12-24`); reload/new session required for active skill list injection | `NOT VERIFIED` *(verify in Codex skill picker on local workstation)* |

> **Runtime Verification Note**: Existence of `.agents/skills/*/SKILL.md` on disk does not by itself prove live UI registration in a separate app. Verify Codex (`$skill-name` / `/skills` picker) and Antigravity (`Customizations` panel or `/skills reload` in a fresh turn/session) independently and update the status columns only after observing each runtime directly.

---

## 2. Machine-Local Global Skill Inventory Snapshot (`PRE-00` — Antigravity `2026-12-09`)

> **Important Portability Caveat**: The inventory below reflects machine-local installations verified inside **Antigravity on `2026-12-09`**.
> - Paths under `C:\Users\ACER\.gemini\config\skills\` and `C:\Users\ACER\.gemini\config\plugins\*\skills\` are **Antigravity-specific** and are **not** automatically discovered by OpenAI Codex.
> - Paths under `C:\Users\ACER\.agents\skills\` use the shared user-level Agent Skills convention when running on the same Windows user profile.
> - Therefore, all machine-global skills are treated as **optional supporting skills**; the 7 project-local skills in Section 1 remain self-sufficient without them.

### Installed Global Packages Summary (Antigravity Snapshot)

| Source Repository | Version / Ref | License | Install Location | Visibility | Skills Count | Status (`2026-12-09`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `obra/superpowers` | `7.0.2-agy.a9b6a98c` | MIT | `C:\Users\ACER\.gemini\config\plugins\superpowers\skills\` | Antigravity plugin | 15 | Installed & Validated |
| `nextlevelbuilder/ui-ux-pro-max-skill` | `2.15.0` | MIT | `C:\Users\ACER\.agents\skills\ui-ux-pro-max\` | Shared `~/.agents/skills` | 1 (+6 companion) | Installed & Verified |
| `anthropics/skills` (`frontend-design`) | `main` | Apache-2.0 | `C:\Users\ACER\.gemini\config\skills\frontend-design\` | Antigravity global | 1 | Installed & Verified |
| `anthropics/skills` (`webapp-testing`) | `main` | Apache-2.0 | `C:\Users\ACER\.gemini\config\skills\webapp-testing\` | Antigravity global | 1 | Installed & Verified |
| `vercel-labs/agent-skills` | `main` (`package.json` private) | No root `LICENSE` file | `C:\Users\ACER\.gemini\config\skills\` | Antigravity global | 8 | Installed & Verified |
| `supabase/agent-skills` | `0.1.9` | MIT | `C:\Users\ACER\.gemini\config\skills\` | Antigravity global | 2 | Installed & Verified |
| `morluto/rea` (Pre-existing) | Skill `v42` (`rea-agents@6.7.0`) | MIT | `C:\Users\ACER\.gemini\config\skills\reverse-engineer-anything\` | Antigravity global | 1 | Pre-installed & Aligned |
| `skill-creator` (Pre-existing) | — | — | `C:\Users\ACER\.agents\skills\skill-creator\` | Shared `~/.agents/skills` | 1 | Pre-installed |
| `figma` plugin (Pre-existing) | `2.2.239-agy.82ddeba0` | Partner plugin | `C:\Users\ACER\.gemini\config\plugins\figma\skills\` | Antigravity plugin | 18 | Pre-installed (Enabled) |
| `meshy` plugin (Pre-existing) | `0.1.0` | Partner plugin | `C:\Users\ACER\.gemini\config\plugins\meshy\skills\` | Antigravity plugin | 1 | Pre-installed (Disabled) |

### Detailed Global Skill Inventory by Source

#### A. `obra/superpowers` (`superpowers` plugin — 15 skills, 1 session-start hook)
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

#### B. `nextlevelbuilder/ui-ux-pro-max-skill` (`ui-ux-pro-max`)
- `ui-ux-pro-max` — Design system generator & BM25 search (`ui-ux-pro-max/scripts/search.py` via Python 3.12) covering UI styles, palettes/rules, font pairings, UX guidelines, and tech stacks.
- Companion skills present in `C:\Users\ACER\.agents\skills\`: `design`, `design-system`, `ui-styling`, `brand`, `banner-design`, `slides`.

#### C. `anthropics/skills` (Selected 2 skills)
- `frontend-design` — High-craft aesthetic direction, typography, layout anti-cliché guidance.
- `webapp-testing` — Python Playwright automation toolkit (`webapp-testing/scripts/with_server.py` + `examples/`).

#### D. `vercel-labs/agent-skills` (8 skills)
- `vercel-react-best-practices` — React/Next.js performance rules (waterfalls, bundle size, SSR, re-renders).
- `web-design-guidelines` — 100+ Web Interface Guidelines (a11y, focus, forms, typography, i18n).
- `vercel-composition-patterns` — Compound components & scalable React API architecture.
- `vercel-react-view-transitions` — React `<ViewTransition>` and CSS view-transition recipes.
- `vercel-optimize` — Vercel cost, caching, CWV, and route performance optimization.
- `deploy-to-vercel` / `vercel-cli-with-tokens` — Vercel deployment workflows *(inactive for local personal app scope)*.
- `writing-guidelines` — Technical documentation style & clarity audit.
- `vercel-react-native-skills` — Mobile React Native/Expo *(kept inactive for web-only TOEIC scope)*.

#### E. `supabase/agent-skills` (2 skills)
- `supabase` — Supabase stack reference *(use only when working with optional local Supabase CLI or Supabase Storage bucket adapters)*.
- `supabase-postgres-best-practices` — General Postgres schema, indexing, locking, and query tuning *(adapt to native local PostgreSQL role separation via `toeic-postgres-data-safety`)*.

#### F. Bundled Chrome DevTools Plugin Skills
- `chrome-devtools-plugin` provides `chrome-devtools`, `a11y-debugging`, `cookie-debugging`, `debug-optimize-lcp`, `inspect-in-devtools`, `memory-leak-debugging`, and `troubleshooting` inside Antigravity.
