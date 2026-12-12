# Workspace Rules — TOEIC Listening & Reading Platform (`D:\TOEIC-PRACTICE`)

> Antigravity Workspace Rules (PRE-00). Always active for `D:\TOEIC-PRACTICE`.

## 1. Project Scope & Hard Boundaries

- **Target product**: TOEIC Listening & Reading mock-test and practice web platform (research, design, build, test, optimize).
- **Phase gating**: Never start implementing product code or analyzing reference sites unless explicitly instructed by the active task.
- **Compliance & Ethics**:
  - Never bypass authentication, paywalls, rate limits, CAPTCHAs, or access controls.
  - Never copy copyrighted test questions, audio, images, or proprietary branding from reference sites (`dauenglish.com`, `byetoeic.com`). Use research strictly for UX, functional structure, and architecture insights.
  - Never commit or expose API keys, tokens, OAuth files, or credentials.

## 2. Skill Activation & Priority Policy

- **Never activate all skills at once.** Load only the skills required for the active task phase.
- **Primary vs. Supporting rule**: Use the designated primary skill for each domain; load supporting skills only when needed. See [SKILL_ACTIVATION_POLICY.md](docs/tools/SKILL_ACTIVATION_POLICY.md) for the full 13-domain matrix.
- Quick routing:
  - **Product Planning**: Primary `brainstorming` + `writing-plans`; Supporting `using-superpowers`, `executing-plans`
  - **Website Research**: Primary `webanalyze` CLI + built-in `browser` / `search_web`; Supporting `playwright` MCP, `chrome-devtools` MCP
  - **Reverse Engineering**: Primary `reverse-engineer-anything` (`rea` MCP/CLI)
  - **UI/UX Design**: Primary `ui-ux-pro-max`; Supporting `frontend-design`, `ui-styling`, `web-design-guidelines`, `figma-*`
  - **Frontend & Performance**: Primary `vercel-react-best-practices`; Supporting `vercel-composition-patterns`, `vercel-react-view-transitions`
  - **Backend & Database**: Primary `supabase` + `supabase-postgres-best-practices`
  - **Code Intelligence**: Primary `codegraph` (`codegraph_explore` / CLI) once `src/` exists
  - **Testing**: Primary `test-driven-development` + `playwright` (`@playwright/test` / `webapp-testing`); Supporting `playwright` MCP, `verification-before-completion`
  - **Multi-agent**: Primary built-in `invoke_subagent` / `run_workflow`; Supporting `dispatching-parallel-agents`, `subagent-driven-development`

## 3. Token, Quota & Tool Economy

Follow [TOKEN_OPTIMIZATION_POLICY.md](docs/tools/TOKEN_OPTIMIZATION_POLICY.md):
- Activate only task-relevant skills; never load `vercel-react-native-skills` or unrelated platform skills for web tasks.
- Prefer `codegraph_explore` / `codegraph` CLI over multi-file grep-and-read loops once `src/` is indexed.
- Prefer CLI tools (`playwright-cli`, `chrome-devtools` CLI, `webanalyze.exe`) over full MCP sessions for single-shot checks.
- Persist research and architecture findings into `research/*.md` and `docs/*.md` so subsequent tasks do not re-analyze.
- Read targeted file line ranges rather than whole repositories.
- Never invoke duplicate tools (e.g., both `playwright` MCP and `chrome-devtools` MCP) for the same step unless cross-checking.
- Never automatically trigger paid external APIs without explicit user approval.

## 4. Windows Runtime Conventions

- **Python**: `python` on `PATH` resolves to the Microsoft Store stub (`WindowsApps\python.exe`). Always invoke Python 3.12 via `C:\Users\ACER\AppData\Local\Programs\Python\Python312\python.exe` (or `py`).
- **Webanalyze**: Installed outside repo at `C:\Users\ACER\.local\bin\webanalyze\webanalyze.exe` (run with working directory `C:\Users\ACER\.local\bin\webanalyze` or `-apps C:\Users\ACER\.local\bin\webanalyze\technologies.json`).
- **Tool isolation**: Never clone third-party tool repositories or install tool binaries inside `D:\TOEIC-PRACTICE\src`.

## 5. Session Continuity & Stage-Gate Governance (TASK 00)

- **New Session Bootstrap**: At the start of every session, read [07_PROJECT_PROGRESS.md](docs/07_PROJECT_PROGRESS.md) and [08_DECISION_LOG.md](docs/08_DECISION_LOG.md) first, then consult [09_TASK_SKILL_MCP_MATRIX.md](docs/09_TASK_SKILL_MCP_MATRIX.md) for the active task's allowed skills and tools. Do not re-read past conversation transcripts when project docs already capture the state.
- **Stage-Gate Discipline**: Never advance from `TASK N` to `TASK N+1` without explicit Product Owner approval of Gate `GN` against [05_ACCEPTANCE_CRITERIA.md](docs/05_ACCEPTANCE_CRITERIA.md). Always update [07_PROJECT_PROGRESS.md](docs/07_PROJECT_PROGRESS.md) and [08_DECISION_LOG.md](docs/08_DECISION_LOG.md) before closing a task.
- **Evidence-Based & Defer Tech Lock-in**: Distinguish observed facts from hypotheses in all research/design docs. Do not lock in application frameworks or databases before PO approval of `ADR-001` in `TASK 05R`, the architecture milestone that replaces the former `TASK 07`.
- **Framework First & Data-Driven Guardrail (CR-01)**: Never hardcode questions, answers, test lists, media URLs, or explanations in source code. Keep all test data separate via Admin/Import & `test_version` versioning; label any self-authored sample data clearly as `DEMO` / `TEST DATA`. Focus reference-site research strictly on UI/UX, workflows, and engine architecture—never catalog question counts or copy exam content.

## 6. Delivery sequence (CR-02)

- Phase 1 delivers Reading Part 5–7, Full Reading 100 questions / 75 minutes, Practice, and Mini Reading. Phase 2 holds Listening, audio, Full L&R, and total score 990. See [Reading First Scope](docs/product/READING_FIRST_SCOPE.md) and the [roadmap](docs/product/READING_IMPLEMENTATION_ROADMAP.md).

## 7. GitHub Sync Workflow

- **Trigger `"up github"`**: Whenever the user says `"up github"` (case-insensitive), inspect `git status` and `git diff` to verify no secrets, `.env*` (other than `.env.example`), or `.local-run/` files are staged, then run `git add -A`, `git commit` with a concise descriptive message, and `git push origin main` to `https://github.com/cuongnnpixelz/web-tieng-anh`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
