---
name: toeic-learning-review-dictionary
description: >-
  Develops post-exam TOEIC Reading learning workflows including Dashboard,
  attempt history, analytics, goals, Review flows, wrong-answer notebook, error
  causes, study notes, vocabulary basket, pronunciation, and Smart Dictionary
  lookups. Use for learner progress, review filtering, notes, and dictionary UX
  or data logic. Don't use for exam timers/scoring or AI provider billing/quota
  governance.
---

# TOEIC Learning, Review & Smart Dictionary Skill

Evolve post-exam learning, mistake review, study notes, and contextual vocabulary workflows while preserving canonical exam records and strict Mock Test boundaries.

## When to Use vs. Avoid

- **Use when**:
  - Working on learner Dashboard, attempt history, Reading analytics, personal goals, or Result-to-Review navigation actions.
  - Modifying Review filtering (correct/wrong/unanswered/saved/part), wrong-answer notebook, error-cause tags, question/passage study notes, or Part 6/7 review context drawers.
  - Building or fixing Smart Dictionary text selection, popup lookup flow, manual/edited Vietnamese meanings, permanent word lookups, pronunciation playback, word-source backlinks, recommended vocabulary save flows, or vocabulary basket review.
- **Do not use as primary when**:
  - Changing active exam timers, `deadline_at`, autosave sync, submission idempotency, or canonical score calculation (`toeic-reading-exam-runtime`).
  - Configuring LLM providers, prompt schemas, token budgets, or AI cost ceilings (`toeic-ai-provider-governance`).
  - Making pure CSS/theme adjustments without behavioral or projection changes (`toeic-reading-ui-ux`).

## Targeted Sources to Read (On-Demand Only)

Read only the modules, migrations, and research docs matching the active feature:

- **Scope & Research Context**:
  - `docs/tools/WORKSPACE_AGENT_BRIEF.md`, `docs/product/PERSONAL_USE_SCOPE.md`
  - `docs/implementation/CR10_FEATURE_PARITY_REPORT.md`
  - `research/02.3-scoring-and-review/`, `research/02.4-history-analytics/`, `research/CR09-smart-dictionary/`
  - `research/READING_RESEARCH_FOLLOWUP_2026-12-20.md` *(Note: treat items in `research/` as unapproved proposals unless confirmed by Decision Log or user instruction)*
- **Learning & Review Modules**:
  - `src/features/learning/` (`model.ts`, `server.ts`, `components.tsx`, `actions.tsx`)
  - `src/features/reading/review-controller.tsx`, `question-review.tsx`, `review-question-drawer.tsx`, `result-actions.tsx`, `result-next-actions.tsx`, `result-question-panel.tsx`, `study-notebook.tsx`, `study-notes.tsx`, `text-anchor.ts`
  - Routes: `src/app/dashboard/`, `src/app/results/[id]/`, `src/app/api/v1/[...learning]/route.ts`
- **Smart Dictionary & Vocabulary Modules**:
  - `src/features/dictionary/` (`dictionary-contract.ts`, `dictionary-service.ts`, `dictionary-cache.ts`, `dictionary-http.ts`, `dictionary-client.ts`, `dictionary-provider.tsx`, `dictionary-popup.tsx`, `use-text-selection.ts`, `word-highlight.tsx`, `vocabulary-basket.tsx`, `pronunciation.ts`)
  - `src/features/reading/ai-vocabulary.ts` (recommended vocabulary card integration)
  - Routes: `src/app/api/v1/dictionary/lookup/route.ts`, `src/app/api/v1/vocabulary/route.ts`, `src/app/api/v1/collections/route.ts`
- **Recent Relevant Migrations**:
  - `20261210100500_reading_review.sql`, `20261210110000_reading_learning.sql`, `20261212120000_smart_dictionary.sql`, `20261219120000_dictionary_word_sources.sql`, `20261220160000_reading_result_actions.sql`, `20261222100000_dictionary_word_lookups.sql`, `20261223120000_reading_error_causes.sql`
- **Tests**:
  - `tests/unit/learning-model.test.ts`, `tests/unit/dictionary.test.ts`, `tests/integration/dictionary-*.test.ts`, `tests/e2e/dictionary.spec.ts`, `tests/e2e/cr10-dictionary.spec.ts`

## Mandatory Invariants

1. **Canonical Lineage & Ownership**: History rows, saved wrong answers, error causes, study notes, and vocabulary entries must remain scoped to the personal Actor ID and linked accurately to their pinned `test_version`, Part, passage group, and question number.
2. **Preserve Part 6/7 Passage Context**: Reviewing or reopening a saved Part 6 or Part 7 question (or following a verified vocabulary source link back to its origin) must retain its surrounding passage/group context. When a word cannot be uniquely anchored in source (`AMBIGUOUS_SOURCE` / `TEXT_OUTSIDE_SOURCE`), fallback `library`-scoped saves must clearly omit fake source backlinks.
3. **Respect Active Mock Test Locks**: Never bypass dictionary lookup restrictions or answer/explanation locks while an active strict Mock Test session prohibits assistance.
4. **Proposals Are Not Approved Scope**: Research follow-up ideas (e.g., Dec 20 "Ôn hôm nay" daily queue, 5-question/5-word micro-drills, or spaced-repetition schedules) are **proposals, not PO decisions** unless explicitly requested by the user.
5. **Non-Collision Selection UX**: Text-selection anchors (`text-anchor.ts` Unicode NFC normalization) and dictionary triggers must coexist cleanly with passage highlights without breaking `reading-study:v1:*` compatibility.

## Workflow

1. **Identify Canonical Data Sources**: Check projections and queries in `src/features/learning/` or `src/features/dictionary/` before adding new state or endpoints.
2. **Verify End-to-End Learner Journey**: Trace the flow across `Result → Review → Wrong-Answer Notebook / Error Causes / Notes / Dictionary Popup → Vocabulary Basket → Reopen Source Question`.
3. **Handle Edge & Degraded States**: Cover empty notebooks, 0-match review filters, parallel open Mock Test locks (403 explanation lock while keeping read-only submitted view), offline/missing dictionary entries (explicit "Tra bằng AI" trigger or manual meaning entry on failure), and optional IPA/audio metadata.
4. **Test Logic & Security**: Run `npm.cmd run typecheck`, `npm.cmd run lint`, and targeted `vitest` unit/integration specs (`learning-model`, `dictionary`, `dictionary-security`).

## Optional Supporting Skills

If detected in the active agent runtime:
- `toeic-reading-ui-ux` (or `ui-ux-pro-max` / `vercel-react-best-practices`) for complex popup/drawer UI layout.
- `toeic-ai-provider-governance` if modifying AI dictionary/vocabulary generation schemas or caching policy.
- `toeic-postgres-data-safety` if adding or altering SQL tables/migrations.
- `toeic-reading-regression-qa` for Chromium E2E verification.

## Definition of Done

- Attempt history, analytics, notebook items, error causes, and saved vocabulary preserve accurate actor ownership and source/version links.
- Part 6/7 passage context and Mock Test security locks behave properly across Result, Review, and Dictionary flows.
- No unapproved research backlog features are silently introduced; unit/integration tests pass and are reported accurately.
