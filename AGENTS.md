# Workspace Rules — TOEIC Reading Personal Platform (`D:\TOEIC-PRACTICE`)

> Always-on workspace rules for `D:\TOEIC-PRACTICE` (`web-tieng-anh`). Keep global invariants here; load domain workflows on demand from `.agents/skills/`.

## 1. Project Scope & Hard Boundaries

- **Active product scope (`CR-02` & `CR-04`)**: Personal, single-user TOEIC Reading Part 5–7 web application running locally on Windows (`127.0.0.1` loopback), opening directly to the personal Dashboard with Full Reading (`100 questions / 75 minutes`), Practice, Mini Reading, Review, Smart Dictionary, and local Content Management.
- **Phase gating & environment reality**:
  - Listening, exam audio, Full L&R 200-question tests, total score 990, and public Internet deployment remain in Phase 2 / backlog ([PERSONAL_USE_SCOPE.md](docs/product/PERSONAL_USE_SCOPE.md), [READING_FIRST_SCOPE.md](docs/product/READING_FIRST_SCOPE.md)). Never expand scope or treat `research/` proposals as approved PO decisions unless explicitly instructed.
  - Primary runtime uses local PostgreSQL native (or optional local Supabase) with separate DB roles. Never assume hosted Supabase Cloud or Vercel production.
- **Compliance, Data & Ethics**:
  - Never bypass authentication, paywalls, rate limits, CAPTCHAs, or access controls.
  - Never copy copyrighted test questions, audio, images, or proprietary branding from reference sites (`dauenglish.com`, `byetoeic.com`).
  - Never commit, log, or expose API keys, DSNs, tokens, `.env*` secrets, or personal backups.
  - Never reset, drop, truncate, seed, or destructively migrate the user's personal database, and never discard or overwrite uncommitted workspace changes.

## 2. Skill Activation & Priority Policy

- **Never activate all skills at once.** Select **1 primary project-local skill** from `.agents/skills/` for the active domain (plus at most **2 conditional supporting skills** when boundaries genuinely overlap; load QA at verification time).
- **Single routing authority**: Follow [SKILL_ACTIVATION_POLICY.md](docs/tools/SKILL_ACTIVATION_POLICY.md) for all domain routing across the 7 project-local TOEIC skills (`toeic-reading-ui-ux`, `toeic-reading-exam-runtime`, `toeic-reading-content-pipeline`, `toeic-learning-review-dictionary`, `toeic-ai-provider-governance`, `toeic-postgres-data-safety`, `toeic-reading-regression-qa`) and optional global skills.
- **Cross-agent portability**: Machine-global skills/plugins (e.g., Superpowers, UI/UX Pro Max, Vercel, Supabase) are optional helpers—use them only when actually detected in the current agent runtime (do not assume Antigravity's global inventory exists identically in Codex).

## 3. Token, Quota & Tool Economy

Follow [TOKEN_OPTIMIZATION_POLICY.md](docs/tools/TOKEN_OPTIMIZATION_POLICY.md):
- Activate only task-relevant skills; never load `vercel-react-native-skills` or unrelated platform skills.
- Prefer `codegraph_explore` / `codegraph` CLI over multi-file grep-and-read loops once `src/` is indexed, then read targeted line ranges (`StartLine`/`EndLine`).
- Prefer CLI tools (`playwright-cli`, `chrome-devtools` CLI, `webanalyze.exe`) over full MCP sessions for single-shot checks; never invoke duplicate browser MCP tools on the same check without cross-check justification.
- Default AI features to mock/fixtures with `$0` budget; never trigger live/paid external APIs without explicit user approval.

## 4. Windows Runtime Conventions

- **Node / npm**: Invoke `npm.cmd` / `npx.cmd` in Windows PowerShell 5.1.
- **Python**: `python` on `PATH` resolves to the Microsoft Store stub (`WindowsApps\python.exe`). Always invoke Python 3.12 via `C:\Users\ACER\AppData\Local\Programs\Python\Python312\python.exe` (or `py`).
- **Webanalyze**: Installed outside repo at `C:\Users\ACER\.local\bin\webanalyze\webanalyze.exe` (run with working directory `C:\Users\ACER\.local\bin\webanalyze` or `-apps C:\Users\ACER\.local\bin\webanalyze\technologies.json`).
- **Tool isolation**: Never clone third-party tool repositories or install tool binaries inside `D:\TOEIC-PRACTICE\src`.

## 5. Session Continuity & Stage-Gate Governance

- **New Session Bootstrap**:
  1. Read `AGENTS.md` and [WORKSPACE_AGENT_BRIEF.md](docs/tools/WORKSPACE_AGENT_BRIEF.md) first, and check `git status --short` before editing any file.
  2. Read only the relevant sections of [07_PROJECT_PROGRESS.md](docs/07_PROJECT_PROGRESS.md) and [08_DECISION_LOG.md](docs/08_DECISION_LOG.md) rather than loading both full files unconditionally on every turn—while treating `07_PROJECT_PROGRESS.md` and `08_DECISION_LOG.md` as the canonical sources of truth for progress and PO decisions.
  3. Route skills via [SKILL_ACTIVATION_POLICY.md](docs/tools/SKILL_ACTIVATION_POLICY.md) (see [09_TASK_SKILL_MCP_MATRIX.md](docs/09_TASK_SKILL_MCP_MATRIX.md) for historical Stage-Gate milestones) and read the selected `.agents/skills/<skill>/SKILL.md`.
- **Stage-Gate & Evidence Discipline**: Never advance Stage Gates without explicit PO approval against [05_ACCEPTANCE_CRITERIA.md](docs/05_ACCEPTANCE_CRITERIA.md). Distinguish verified facts, inferences, proposals, and unverified items; never claim tests passed without running them.
- **Framework First & Data-Driven Guardrail (`CR-01`)**: Never hardcode questions, answers, test lists, media URLs, or explanations in source code. Keep all test data separate via Admin/Import & immutable `Published` `test_version` versioning; label synthetic fixtures clearly as `DEMO` / `TEST DATA`; AI never alters canonical answer keys or scores.

## 6. Delivery Sequence (`CR-02` & `CR-04`)

- Phase 1 delivers personal local Reading Part 5–7, Full Reading `100 questions / 75 minutes`, Practice, Mini Reading, Review, Smart Dictionary, and Content Management. Phase 2 holds Listening, audio, Full L&R, and total score 990. See [Personal Use Scope](docs/product/PERSONAL_USE_SCOPE.md), [Reading First Scope](docs/product/READING_FIRST_SCOPE.md), and the [roadmap](docs/product/READING_IMPLEMENTATION_ROADMAP.md).

## 7. GitHub Sync Workflow

- **Trigger `"up github"`**: Do not commit or push unless explicitly requested. Whenever the user says `"up github"` (case-insensitive), inspect `git status` and `git diff` to verify no secrets, `.env*` (other than `.env.example`), or `.local-run/` files are staged, then run `git add -A`, `git commit` with a concise descriptive message, and `git push origin main` to `https://github.com/cuongnnpixelz/web-tieng-anh`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
