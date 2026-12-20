# CR10 — Catalog, configuration and results

Date: 2026-12-13 (Asia/Saigon). Scope: the assigned catalog/configuration/result components, their Reading pages, isolated CSS and dedicated tests. This is a bounded implementation handoff, not acceptance of all CR10.

## Audit and disposition

The findings below come from the current local source and the supplied CR10 brief. They do not claim fresh verification of any reference website.

| Requirement | Before | Disposition / evidence |
| --- | --- | --- |
| Year, collection and individual Test metadata | COMPLETE | Retained the published metadata contract; original exam year remains separate from publication date. |
| Search, year/collection/Part/type/sort filters | COMPLETE | Retained GET links and filter-bound cursors. Dedicated tests verify projection arguments and cursor invalidation. |
| Question count and duration | COMPLETE | Retained published counts/duration; Full requires the existing 100-question, 75-minute, 30/16/54 profile. |
| Never started / currently doing / completed | IMPROVE → VERIFIED in scoped tests | Added `unstarted` and `in_progress`, plus visible card state. Active and paused sessions take priority over historical completion; locked sessions display submitted/waiting for results. |
| Latest completed accuracy | COMPLETE → VERIFIED in scoped tests | Retained the server's `latest_accuracy`, including when a new attempt is active. |
| Exact latest-result link / detailed latest score | Optional / not required | Parent confirmed latest accuracy satisfies the latest-result requirement. No migration or exact-link extension is needed. The earlier feasibility audit is retained below for context. |
| Continue an existing attempt | IMPROVE → VERIFIED in scoped tests | Cards link directly to the selected existing session. Read the existing resume projection per visible Test; do not infer card state from the global eight-session list. |
| Submitted session handoff | IMPROVE → VERIFIED in scoped tests | Locked cards/resume rows open `/results/{sessionId}` and its existing submission/scoring UI. |
| Retry and Practice / Mock choices | COMPLETE, small improvement | Completed cards label the configuration link “Làm lại đề”. Existing result retry buttons retain their server operation and pinned-version semantics. |
| Part/time and Mini configuration | KEEP_DEFAULT, improved feedback | Keep published presets and allowed durations. Preserve unlimited Practice default and Part deep links. Explain delayed review for Mock/Mini, show empty-selection feedback, disable inputs while submitting, guard duplicate submits synchronously, canonicalize Part order for the existing idempotency key. |
| Result correct/wrong/blank, per-Part and elapsed time | COMPLETE → VERIFIED in scoped tests | Existing `ResultSummary` retained and covered with DEMO props. |
| Converted Reading score | KEEP_DEFAULT → VERIFIED in scoped tests | Display the server estimate and conversion source only when present. Missing conversion still shows the existing explanation; no frontend conversion table is invented. |
| Wrong/blank review, individual ETS-number links, full review, retry wrong/all | COMPLETE → VERIFIED in scoped tests | Existing result links/buttons retained; no exam or review controller edits. |

“VERIFIED in scoped tests” means the mocked projection and/or server-rendered UI checks below passed. It does not mean live PostgreSQL or browser acceptance.

## Changes and behavior

- `catalog.ts`: adds the two statuses, returns `sessions` with catalog data, reads `exam_resumable(test_id)` using one parameterized lateral query per catalog batch, and caps requested page size at 50 to respect the progress projection's 50-ID contract. Status filtering continues across 50-item batches until a page plus lookahead is found; the cursor stays at the last displayed match.
- `test-card.tsx` and `catalog-cr10.css`: visible state badge, saved-answer count, paused state and direct resume/scoring links. Styles use existing theme variables and selectors confined to the card additions; action links wrap on narrow cards.
- Reading index: exposes “Chưa làm” and “Đang làm”; passes the projection's sessions to cards. Reading detail: reuses the already-loaded test-specific sessions.
- `resume-list.tsx`: a failed read is visible rather than indistinguishable from an empty list; submitted rows link to scoring status. Existing timer estimates remain informational and do not alter deadlines.
- `configuration.tsx`: pending-state feedback and submit guard described above. Session creation payload/schema and backend endpoints remain unchanged.
- `result-summary.tsx` and `result-actions.tsx`: audited and tested; implementation unchanged because the requested bounded result behavior already exists.

Filter semantics are intentional: `completed` means at least one completed ordinary attempt, so a Test can also match `in_progress` while a new attempt is open. The card shows that active attempt and retains the completion count/latest accuracy. `unstarted` requires neither an ordinary completion nor any projected active/paused/locked attempt. The legacy `pending` filter still means no completed ordinary attempt, including active/submitted Tests, so existing links keep working. Locked attempts are excluded from `in_progress`.

The per-Test resume projection retains its existing limit of eight sessions per Test and existing server ordering. This is enough to classify existence and choose the server-preferred active session; it does not turn the resume list into an unlimited session-history view. Unfiltered library-wide resume still uses the existing global list.

## Checks

Final scoped round:

```text
npx.cmd vitest run tests/unit/reading-catalog-cr10.test.ts tests/unit/reading-catalog-results-cr10-ui.test.ts tests/unit/reading-engine.test.ts tests/unit/reading-sync.test.ts
4 files / 29 tests PASS (16 new scoped tests + 13 existing engine/sync tests)

npx.cmd tsc --noEmit
PASS

npx.cmd eslint <the six assigned components, both Reading pages and both new test files>
PASS
```

The dedicated tests cover sparse status matches across multiple batches, newest/oldest cursor continuity, all catalog filter arguments, stale/malformed cursors, the 50-ID bound, per-Test resume context, locked/paused/other-Test handling, latest accuracy alongside a new attempt, available Parts, mode/preset eligibility, unlimited Practice, empty selection, server-provided result metrics/conversion, and review/retry links. All new fixtures are explicitly DEMO data.

Scoped Prettier and `git diff --check` also passed. The existing code-review graph was incrementally refreshed with explicit `repo_root=D:/TOEIC-PRACTICE`; focused impact analysis identified the two Reading pages and the Dashboard's shared `ResumeList` call. The Dashboard still passes the supported `items` prop and required no edit.

Earlier verification caught and fixed an optional-progress TypeScript narrowing issue in the card. An interim workspace TypeScript run also saw an absent `study-notes` module in the concurrently edited exam controller; the final full TypeScript run passed once that separate module was present. No out-of-scope source was edited to fix it.

## Parent integration / remaining acceptance

1. Latest accuracy is sufficient for the current requirement, as confirmed by the parent. The optional exact latest-result link needs no further work or migration in CR10.
2. Run live PostgreSQL checks for the new read-only lateral composition and browser checks on the integrated build. Verify active/paused/locked/completed transitions, a newly opened attempt after a prior completion, more than eight active Tests across the library, sparse filtered pagination, mobile/tablet wrapping and dark mode. No live DB call, provider call, DB mutation, migration, production build/restart, or push was performed by this scoped task.
3. The parent owns the combined CR10 parity matrix, progress/decision updates, production build, integrated E2E/security/visual acceptance, and the brief's two comprehensive final clean rounds. Shared progress/decision files were intentionally not edited by this bounded worker.

Timer authority, scoring, persistence, pinned exam versions, backend security and SQL definitions are unchanged. Parallel edits elsewhere in the shared working tree belong to their respective owners.

## Follow-up: no-migration latest-result feasibility

The parent requested a bounded extension using only existing safe `reading_app` access, with no migration or live DB access. Source audit confirms the extension is **BLOCKED under those constraints**; no additional product-code patch was made.

| Existing access path | Evidence and limitation |
| --- | --- |
| Direct `exam_results`, `exam_sessions`, `test_versions` reads | The foundation migration ends with `REVOKE ALL ON ALL TABLES IN SCHEMA reading FROM PUBLIC` (`20261209151109_reading_foundation.sql`, line 478). The app role is introduced separately with only actor/profile column grants (`20261209151115_reading_identity_grants.sql`, lines 1–15). No migration grants this role SELECT on the three result/catalog tables or transfers their ownership to it. The role's NOLOGIN/limited identity does not make it their owner. Direct joins are therefore unsupported by the source-defined runtime privilege contract, even with an actor predicate. |
| `reading_library_progress(uuid[])` | It is SECURITY DEFINER, actor-scoped and executable by `reading_app`, but its return type is exactly `(test_id uuid, completed integer, latest_accuracy numeric)` (`20261210140000_reading_library.sql`, lines 48–65). Its JSON/row result has no hidden ID/count/time fields to select. Latest means `completed_at DESC, session_id DESC`, excluding `wrong_retry`. |
| `exam_result(uuid)` | Safe actor-scoped SECURITY DEFINER projection, executable by the app (`20261210100500_reading_review.sql`, lines 15–26 and 129–132). It exposes Test ID, result/session ID, counts, duration, completion time and score, but requires the already-known session ID; it cannot discover the latest ID. |
| `learning_attempts` view | No SELECT grant to `reading_app`; its PUBLIC privileges are explicitly revoked (`20261210110000_reading_learning.sql`, line 264). Its owner executes the history function, not arbitrary caller SQL. |
| `learning_history(jsonb)` | Safe actor-scoped SECURITY DEFINER function with app EXECUTE grant. It returns at most 21 attempts, has no Test ID filter, and orders/cursors by `started_at,id`, not `completed_at,id` (`20261210110000_reading_learning.sql`, lines 24–49 and 265–268). An older-started session can finish later, and another Test or `wrong_retry` can occupy these limited rows. Sorting one page by completion time or matching by title/version would not guarantee the latest ordinary result for a Test, especially across published versions. Reading every history page and resolving all IDs would abandon the requested bounded catalog read. |
| `exam_resumable(test_id)` | Returns only in-progress/paused/locked sessions. It cannot discover completed result IDs. |

If an exact result link were requested in a future task, a backend projection change would be needed to return the latest ordinary session ID with the existing completion-time ordering/tiebreak and Test identity across versions. This is not required by the current scope: the parent subsequently confirmed that latest accuracy is sufficient. No migration is proposed for CR10.

This conclusion verifies committed/local SQL definitions and runtime code, **not live grants or live object ownership**. Those cannot be certified without querying the live database; the parent retains that validation. No SQL was executed and no migration, grant, ownership, runtime credential or provider configuration was changed.

The collection selector already exists in `src/app/reading/page.tsx` under **Bộ lọc khác → Bộ đề**. It is populated by `catalogCollections()` through the app-granted `list_content('collections',...)` projection, uses `name="collection"` and `defaultValue={filters.collection ?? ""}`, and is automatically exposed when a collection filter is selected. GET submissions and year/pagination links preserve the selected collection. No duplicate selector was added.

## Follow-up: retrievable device-local study notebook

The parent separately authorized a read-only notebook for its `StudyNotes` payload. Implemented `src/features/reading/study-notebook.tsx` with isolated `study-notebook.css` and mounted it only on `/dashboard/saved-questions` in `src/app/dashboard/[section]/page.tsx`. The existing server `Notebook` rendering remains in place below the client notebook, including its existing server filters/error handling. `study-notes.tsx` was not edited by this worker.

The notebook reads only `reading-study:v1:{versionId}:{questionId}` records with valid UUID identities. It shows saved flags, notes, highlight/underline quotes, optional question ordinal, title and update time. UUIDs remain internal; the learner sees only “Ghi chú gắn với phiên bản đề tại thời điểm lưu.” Entries from old and new content versions remain separate in storage. Legacy entries without context stay readable without a fabricated link. Empty/cleared records and corrupt/incompatible payloads are skipped; text/clip limits match the producer (4,000-character notes, 100 quotes, 2,000 characters per quote; title limited to 150). Stored text renders as escaped React text, never HTML.

Only `/exam/{uuid}` and `/results/{uuid}/review`, optionally followed by exactly one `?position=1..100`, become links. Absolute/protocol-relative URLs, schemes, fragments, extra query fields, encoded/invalid paths and trailing controls are rejected. The parent-added exam manifest validation remains responsible for resolving a stored position inside its pinned session. No session ID is inferred from a question ID or version ID.

The UI labels all entries as local to this browser/device, offers All / Saved question / Has note filters, and has a manual read-again button. It updates on the producer's `reading-study-changed` event, cross-tab `storage` events and window focus. Storage denial shows a retryable message instead of falsely claiming that no notes exist. It never writes localStorage, calls a server/provider or overwrites server bookmarks.

“Xuất ghi chú thiết bị” downloads `toeic-reading-device-notes.json` using a browser Blob. It rereads storage and exports all validated entries (not only the current filter) with `format: "reading-study-notebook"`, `version: 1` and an ISO export time. Only parsed known note/bookmark/quote/context fields are included; malformed records, unknown payload fields and unsafe links are excluded. Unavailable storage prevents a partial export. Empty/denied storage disables the button, and the object URL is revoked after the browser starts the download. No import, DB change or provider call is included.

Validation:

```text
npx.cmd vitest run tests/unit/reading-study-notebook-cr10.test.ts tests/unit/reading-catalog-cr10.test.ts tests/unit/reading-catalog-results-cr10-ui.test.ts tests/unit/reading-engine.test.ts tests/unit/reading-sync.test.ts
5 files / 39 tests PASS (10 new notebook tests)

$env:CR10_REPORT = Join-Path (Get-Location).Path 'artifacts/CR10/study-notebook-browser.json'
npx.cmd playwright test --config=tests/e2e/cr10.config.ts tests/e2e/cr10-study-notebook.spec.ts
3 isolated browser tests PASS

npx.cmd tsc --noEmit
PASS

Scoped ESLint + Prettier
PASS
```

The isolated Chromium tests start a temporary Vite server with a small router-independent button/link fixture (`tests/fixtures/study-notebook-ui.tsx`). They test the actual notebook component with DEMO localStorage data: filter/retrieval, same-tab producer events, genuine updates from a second tab, unchanged storage after reading/filtering/export, actual JSON download with format/version and all three parsed entries, removal of unsafe links from the export, denied-storage handling, and long text at 390px with dark color preference. There were no page errors. The temporary server closes in test teardown. The JSON result is `artifacts/CR10/study-notebook-browser.json`; no live Next server, DB or provider is used. These tests do not certify the full site's dark styling or the integrated Dashboard/server-bookmark layout; parent acceptance covers those.

Evidence path correction: the successful earlier run initially landed under `tests/e2e/artifacts` because the JSON reporter resolved relative output paths against the test directory. The latest verified three-pass result (including JSON export) is normalized at the repository-root `artifacts/CR10/study-notebook-browser.json`, retaining run time, duration, counts, test titles and individual passed results. Configuration/environment data, absolute paths, stdout/stderr and attachment paths were omitted. The notebook's duplicate source JSON was removed. The native test owner has also fixed the shared reporter to resolve paths against `process.cwd()`; final inventory found no files remaining under `tests/e2e/artifacts`.

## Follow-up: ETS Reading display numbers

Implemented the parent-confirmed display convention in `src/features/reading/question-number.ts`:

```ts
readingNumber(n: number): number
// Integer 1..100 -> n + 100; every other value is unchanged.
```

The helper is pure and idempotent. It is applied to `result-summary.tsx` question labels and aria labels, `study-notebook.tsx` learner headings, and the question list labels in `ai-studio.tsx`. AI Studio option values remain question IDs. Stored notebook ordinals and exported entries keep their original values. Result links still use the unchanged manifest position; result totals, correct/wrong/blank counts, option ordinals and score calculations are untouched. This applies to DEMO and ordinary Reading content alike.

Audited `learning/components.tsx` and `learning/actions.tsx`: they currently show prompts, counts, Parts and question-ID links, not question ordinals. No patch was needed there and no new ordinal field was introduced. The parent owns the corresponding exam/review/StudyNotes/inline-blank and Admin display call sites.

Added `tests/unit/reading-question-number-cr10.test.ts` covering the full 1..100 range, Part boundaries, unchanged existing ETS labels, idempotence across 1..200, and unchanged zero/out-of-range/fractional/non-finite inputs. Added result/notebook UI assertions proving 1->101, 100->200 and 31->131 while preserving source props, stored ordinals and navigation positions. Added `reading-engine.test.ts` coverage for source blank label 3->103 and existing inline label 131->131, with source blocks unchanged. Existing manifest/navigation and answer/count assertions keep their original raw data expectations.

Focused validation after the numbering change:

```text
npx.cmd vitest run tests/unit/reading-question-number-cr10.test.ts tests/unit/reading-catalog-results-cr10-ui.test.ts tests/unit/reading-study-notebook-cr10.test.ts tests/unit/reading-engine.test.ts tests/unit/cr10-inline-reading.test.ts tests/unit/reading-sync.test.ts tests/unit/reading-catalog-cr10.test.ts
7 files / 47 tests PASS

npx.cmd tsc --noEmit
PASS

Scoped ESLint
PASS
```

Source is stable for the parent's next production build and visual baseline regeneration. The earlier isolated notebook browser report predates this display-only numbering change; the parent's new integrated browser/final-acceptance runs are authoritative for the final build.

## Integrated production acceptance

The final build is `piwj66xcQKi-fQ1rXpZIJ`, preserved as a separate frozen app to avoid changes by unrelated builds. [Integrated browser evidence](CR10_BROWSER_TESTS.md) and [round records](../../artifacts/CR10/browser/final-rounds.json) supersede the component checkpoints above. The suite includes catalog/result/Review navigation, all display-numbering unit cases, three notebook component browser cases, native notes/bookmark/annotation persistence, storage-denial recovery and mobile dark-mode wrapping. The acceptance report distinguishes native app/API cases from DOM/component harnesses. Device notes remain browser-local and are not part of PostgreSQL/media backup.
