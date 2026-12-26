# Workspace Agent Brief — TOEIC Practice (`web-tieng-anh`)

> **Low-context bootstrap summary** (reconciled `2026-12-24` against `main` @ `0072b19636dabfc37407808810a44608bf27d5c4` + uncommitted workspace state through `2026-12-23`).
> **Not a decision source**: If this brief ever differs from [README.md](../../README.md), [08_DECISION_LOG.md](../08_DECISION_LOG.md), [07_PROJECT_PROGRESS.md](../07_PROJECT_PROGRESS.md), or live code/migrations, report the discrepancy and defer to those canonical sources. Never alter Stage-Gate states here.

## 1. Active Product Scope (`CR-02` & `CR-04`)

- **Current product**: Personal, single-user TOEIC Reading (Part 5–7) web app running locally on Windows (`127.0.0.1` loopback). Home opens the personal Dashboard directly (no login wall under `CR-04`, stable server-resolved Actor ID).
- **Modes**: Full Reading (`100 questions / 75 minutes`: Part 5 `30`, Part 6 `16`, Part 7 `54`), Practice (timed/untimed by Part), Mini Reading presets, resume, repeat-timed, Result grid/inline view, Review, Wrong-Answer Notebook, Error Causes, Study Notes, Vocabulary Basket, and Smart Dictionary.
- **Content management**: Local Admin/Editor, Excel/JSON templates, PDF/OCR conversion & layout tools, validation, preview, and immutable `Published` test versions.
- **Out of scope (Phase 2 / Backlog)**: Listening, audio playback for exams, Full L&R 200q, 990 total score, and public Internet SaaS deployment. Research follow-ups in `research/` (e.g., Dec 20 daily review queue / 5q-5w drills) are **unapproved proposals** unless explicitly authorized by the PO.

## 2. Tech Stack & Runtime Reality

- **Runtime**: Windows local, Node.js `^24.0.0`, npm `^11.0.0` (`npm@11.6.1`), Python 3.12 (`C:\Users\ACER\AppData\Local\Programs\Python\Python312\python.exe` or `py`).
- **App**: Next.js `16.5.1` (App Router), React `19.3.1`, TypeScript `6.0.3`, vanilla CSS + Reading design tokens (`design/tokens/reading.css`).
- **Database & Storage**: Native local PostgreSQL via `pg 8.23.1` (or optional local Supabase) with separate least-privilege DB roles (exam app, content author, expiry worker) and Host/Origin/CSRF enforcement. Media stored in a local directory or optional Supabase Storage bucket. **Never assume hosted Supabase Cloud or Vercel production.**
- **Testing**: Vitest `5.1.2` + `@electric-sql/pglite 0.6.3` (unit/integration), Playwright `1.65.2` (Chromium E2E), `tests/security/bundle-check.mjs`.

## 3. Codebase Module Map

- `src/app/` — App Router pages (`/dashboard`, `/reading`, `/exam/[id]`, `/results/[id]`, `/results/[id]/review`, `/admin`, `/admin/ai-explanations`), global styles (`globals.css`, `reading.css`, `learner.css`, `workspace.css`), and `/api/v1/*` handlers.
- `src/components/` — Shared Reading UI primitives (`reading-ui.tsx`, `site-navigation.tsx`, `workspace-icon.tsx`).
- `src/features/reading/` — Exam controller/state/clock/sync/drafts, scoring & result server, structured content & evidence rendering, Wave 1 client UX tools (`split-pane.tsx`, `passage-highlighter.tsx`, `option-eliminations.ts`, `text-anchor.ts`), review controller/drawer, study notebook/notes, and Reading AI (`ai-policy.ts`, `ai-providers.ts`, `ai-server.ts`, `ai-vocabulary.ts`, `ai-studio.tsx`, `ai-ui.tsx`).
- `src/features/learning/` — Dashboard, attempt history, Reading analytics, and goal projections.
- `src/features/dictionary/` — Smart Dictionary selection, lookup service/cache, AI fallback, popup, word highlights, pronunciation, and vocabulary basket.
- `src/features/imports/` — Package schema validation, XLSX/JSON import, portable export, media handling, editor, and versioned publishing.
- `src/features/identity/` — Stable personal Actor ID repository, loopback HTTP/CSRF guards, profile mutation.
- `supabase/migrations/` — Chronological PostgreSQL DDL & role grants (`25` migrations through `20261223120000_reading_error_causes.sql`).
- `scripts/` — `pdf-to-package.mjs`, `part6/part7-layout-*`, `cr10-ocr-*`, `reading-expiry-worker.mjs`, `personal-backup.mjs`, `local-health.mjs`.

## 4. Non-Negotiable Product & Safety Invariants

1. **Preserve Local Work**: Always run `git status --short` first; never discard, reset, or overwrite uncommitted workspace changes.
2. **Database Safety**: Never run `db:reset:local`, `seed:reading`, `DROP`/`TRUNCATE`, or migrations against the personal database. Native PG E2E suites require a verified disposable loopback test DB (e.g., `reading_13r_<hex>`) and temp media folder.
3. **Server-Authoritative Exam**: Server owns `deadline_at`, state, revision ordering, idempotent submission, pinned `test_version`, and immutable result snapshots. Never leak answer keys or explanations while Mock Test locks apply.
4. **Content Integrity & Versioning**: Zero hardcoded exam data (`CR-01`); label synthetic fixtures `DEMO`/`TEST DATA`; never copy copyrighted reference-site content; never overwrite `Published` versions in place; OCR is positioning aid, not truth.
5. **AI Governance**: Mock/fixture default, `$0` budget default, zero unapproved live/paid API calls, no cross-provider fallback, and zero AI authority over answer keys or scores.
6. **Secrets & Git**: Never print or commit `.env*`, DSNs, tokens, or personal backups. Never commit/push unless explicitly requested (`"up github"` workflow).

## 5. Verification Commands (Windows)

- Fast static & unit checks: `npm.cmd run typecheck` · `npm.cmd run lint` · `npm.cmd run format:check` · `npm.cmd test`
- Build & client bundle security: `npm.cmd run build` · `npm.cmd run test:bundle`
- Browser E2E: `npm.cmd run test:e2e` (isolated native PG suites `test:e2e:owner`, `test:e2e:reading`, `test:e2e:audit` require disposable DB env vars per [README.md](../../README.md)).

## 6. Canonical Sources & Project Skills

- **Project-local Skills**: `.agents/skills/` — routed via [SKILL_ACTIVATION_POLICY.md](SKILL_ACTIVATION_POLICY.md) (activate 1 primary skill + at most 2 conditional supporting skills).
- **Canonical Docs**: [README.md](../../README.md) · [START_HERE.md](../../START_HERE.md) · [PERSONAL_USE_SCOPE.md](../product/PERSONAL_USE_SCOPE.md) · [READING_FIRST_SCOPE.md](../product/READING_FIRST_SCOPE.md) · [07_PROJECT_PROGRESS.md](../07_PROJECT_PROGRESS.md) · [08_DECISION_LOG.md](../08_DECISION_LOG.md)
