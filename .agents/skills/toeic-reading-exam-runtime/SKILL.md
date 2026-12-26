---
name: toeic-reading-exam-runtime
description: >-
  Protects and evolves the TOEIC Reading exam engine, including session
  lifecycle, server-authoritative timers, IndexedDB drafts, autosave, revision
  sync, multi-tab recovery, idempotent submission, scoring, pinned test
  versions, and immutable result snapshots. Use for exam state, timing, sync,
  submit, repeat-timed flows, and anti-leak rules. Don't use for pure CSS
  styling, content import/OCR, or vocabulary basket features.
---

# TOEIC Reading Exam Runtime Skill

Safeguard the core integrity of TOEIC Reading sessions from creation through active testing, autosave/recovery, submission, scoring, and result gating.

## When to Use vs. Avoid

- **Use when**:
  - Modifying exam session creation, configuration (`Full Reading 100q / 75m`, `Practice`, `Mini Reading`, `repeat-timed`), timer countdowns, `deadline_at`, or expiry worker behavior.
  - Changing IndexedDB draft storage, autosave debouncing, revision numbers, multi-tab conflict handling, offline/reconnect sync, resume flows, or submission retry/idempotency.
  - Touching raw/scaled Reading scoring (5–495 eligibility), pinned `test_version` isolation, result snapshots, or active-mock-session answer-leak gating.
- **Do not use as primary when**:
  - Adjusting purely visual CSS spacing, colors, or client-only highlight/split-pane styling (`toeic-reading-ui-ux`).
  - Importing or validating PDF/OCR/XLSX/JSON question packages (`toeic-reading-content-pipeline`).
  - Working on post-exam vocabulary flashcards, notes, or Smart Dictionary lookups (`toeic-learning-review-dictionary`).

## Targeted Sources to Read (On-Demand Only)

Read only the architecture docs, runtime modules, and tests relevant to the change:

- **Architecture & Security Specs**:
  - `docs/tools/WORKSPACE_AGENT_BRIEF.md`
  - `docs/architecture/11_TEST_ENGINE_DESIGN.md`
  - `docs/architecture/12_TIMER_AND_SESSION_DESIGN.md`
  - `docs/architecture/13_SCORING_ENGINE_DESIGN.md`
  - `docs/architecture/14_REVIEW_ENGINE_DESIGN.md`
  - `docs/architecture/16_SECURITY_ARCHITECTURE.md`
  - `docs/architecture/17_PERFORMANCE_ARCHITECTURE.md`
  - `docs/implementation/CR10_SECURITY_AUDIT.md`
- **Runtime Implementation**:
  - Client state & sync: `src/features/reading/exam-controller.tsx`, `exam-state.ts`, `drafts.ts`, `session-clock.ts`, `session-sync.ts`, `session-timer.tsx`, `sync-contract.ts`, `resume-list.tsx`, `client.ts`
  - Server authority & scoring: `src/features/reading/server.ts`, `http.ts`, `contract.ts`, `result-server.ts`, `result-contract.ts`, `submitted-exam.tsx`
  - Routes & background expiry: `src/app/api/v1/exam-sessions/[[...segments]]/route.ts`, `src/app/api/v1/results/[...segments]/route.ts`, `scripts/reading-expiry-worker.mjs`
  - Relevant migrations: `20261209231000_reading_exam.sql`, `20261209235500_reading_session_sync.sql`, `20261210100000_reading_scoring.sql`, `20261220160000_reading_result_actions.sql`, `20261220170000_reading_repeat_timed.sql`
- **Tests**:
  - `tests/unit/reading-engine.test.ts`, `tests/unit/reading-sync.test.ts`
  - Related suites in `tests/integration/` and `tests/e2e/`

## Mandatory Invariants

1. **Server Authority**: The server is the sole source of truth for `deadline_at`, session lifecycle state, actor ownership, revision ordering, submission cutoff, and score computation. Never trust client clocks or client-computed scores.
2. **Mode & Pinned Version Fidelity**:
   - Full Reading enforces 100 questions / 75 minutes (Part 5: 30, Part 6: 16, Part 7: 54). Practice and Mini Reading follow their configured presets and time limits.
   - Every session remains permanently pinned to its `test_version` at start; publishing a successor version must never mutate an in-progress or historical session.
3. **Idempotent Submit & Immutable Snapshot**: Duplicate submit clicks, network retries, or concurrent expiry worker runs must converge cleanly without double-scoring or overwriting finalized result snapshots.
4. **Zero Premature Answer Leakage**: Never expose `answer_key`, scoring secrets, explanations, translations, or evidence anchors in exam payloads—or on Result/Review endpoints while another strict Mock Test restriction blocks answer disclosure (read-only submitted question view and status grid may display only policy-approved graded states).
5. **AI Non-Authority**: AI modules have zero authority to alter canonical answer keys or Reading scores.
6. **Database Safety**: Never run destructive resets, seeds, or native E2E suites against the personal database; require an explicitly verified disposable test database.

## Workflow

1. **Trace State Machine & Contracts**: Inspect `sync-contract.ts`, `contract.ts`, `server.ts`, and existing unit tests to map valid state transitions, locks, and HTTP status codes.
2. **Reproduce with Tests First**: Write or extend unit/integration tests covering the target edge case (timer expiry, stale revision, duplicate retry, parallel open mock sessions, CSRF/Origin checks).
3. **Implement at the Correct Layer**: Keep authoritative validation and transactional locking on the server (`server.ts` / `result-server.ts`) and keep client recovery deterministic (`session-sync.ts` / `drafts.ts`).
4. **Verify Thoroughly**:
   - Run `npm.cmd run typecheck`, `npm.cmd run lint`, and targeted `vitest` suites (`reading-engine`, `reading-sync`, security/integration specs).
   - Run `npm.cmd run test:bundle` if client/server import boundaries (`server-only`) were touched.
   - Only run native Playwright E2E if disposable test database environment variables are explicitly configured and confirmed.

## Optional Supporting Skills

If detected in the active agent runtime:
- `test-driven-development`, `systematic-debugging`, `verification-before-completion`, or `requesting-code-review`.
- `toeic-postgres-data-safety` when changing SQL transactions, locks, or migrations.
- `toeic-reading-regression-qa` for final regression and bundle checks.

## Definition of Done

- Timer, revision sync, recovery, repeat-timed, and idempotent submission invariants hold under retry and race conditions.
- Automated tests prove zero answer-key leakage before policy-permitted disclosure and zero mutation of pinned historical sessions.
- Test execution environment, passed/skipped counts, and any unexecuted native DB suites are reported transparently.
