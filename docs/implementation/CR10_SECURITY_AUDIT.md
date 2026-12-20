# CR10 Reading security and AI audit

Date: 2026-12-13 (Asia/Saigon). Scope: backend Reading/AI policy and focused tests. This is a component handoff, not whole-CR10 acceptance. Parent owns learner UI, reference research, OCR, and integrated browser/build validation.

**Integrated final evidence:** the coordinated production suite subsequently passed two consecutive rounds on frozen build `piwj66xcQKi-fQ1rXpZIJ`: each **28/28 Playwright, 260/260 Vitest with zero skips**, TypeScript, lint, **7/7 OCR audit tests**, and a **22-client-asset** security scan. Native PostgreSQL content/HTTP and the cross-scope security case were enabled. Artifact, application-source and 16-image baseline hashes remained unchanged. See [final browser acceptance](CR10_BROWSER_TESTS.md) and [machine-readable rounds](../../artifacts/CR10/browser/final-rounds.json). Counts and skipped native cases below are earlier component checkpoints, not the final integrated result. Providers remained DEMO/mock; this does not establish live-provider language quality.

No personal database was queried or modified, no migration was applied to a user database, no provider was called, and no Git push was performed. Default SQL tests create only an in-memory PGlite database from migrations and self-authored DEMO fixtures. The later explicit native opt-in uses only the coordinated `reading_cr10_*` test database and loopback server3160; credentials from the supplied ignored environment file remain in memory and are never printed. Existing database-creating native PostgreSQL suites remain disabled for baseline runs by clearing `E2E_CONTENT_PG_OWNER_URL` in the test subprocess.

## Confirmed findings and implemented fixes

| Finding | Before | Implemented behavior and evidence |
| --- | --- | --- |
| Cross-scope AI assistance during Mock | Learner target checks prevented forging a Mock as Practice, but Studio read/generate and a valid old Practice/Result target could bypass the current Mock. | Every `aiDb` operation asserts the actor policy before work and delivery. Reuses CR09 `dictionary_assert_allowed()` and its actor row lock shared with session creation. Studio/cache/provider claims stop before loading protected content; a Mock beginning during generation prevents publication/delivery. API returns 403, never provider payload. |
| Old Practice/Result as a second-tab answer oracle | A valid older Practice session returned checked answers/translations; older completed Result questions/Review returned selection correctness, answer keys, explanations and translations. | `sessionData` guards Practice feedback, `check-answer` HTTP operation guards feedback before executing, and `resultData` guards `questions` and `review` before/after projection. Summary/part counts remain available. Real HTTP/PGlite tests cover denial and absence of answer data. Server-rendered Exam/Review pages use these same functions and catch failures without serializing protected data. |
| Provider configuration checked before usable cache | `runExplanation` validated a requested model before looking for official/cached content. Removing a model could break an otherwise valid cache hit. | Official and valid approved cache paths return before `providerConfig`, budget reservation or generation. A removed-model test verifies zero configuration/generation/network calls. |
| Stored approval flags trusted without revalidation | Cached `approved`/pending data was returned/promoted using stored flags and offsets. | `readExplanation` revalidates content against the pinned source, imported key, option structure and original evidence. Invalid approvals/pending drafts are withheld as `needs_review`; offsets are recomputed. Atomic pending promotion writes the newly validated envelope and compares persisted content before promotion. Actual promotion SQL is exercised in PGlite. |
| Empty option analysis accepted | Four distinct option ordinals with whitespace-only text passed validation. | Whitespace-only analyses are quarantined with `INVALID_OPTIONS`; extra scoring fields remain rejected by the closed JSON schema. |

The assistance policy deliberately follows CR09's actor-wide rule: an unexpired, answerable Full/Mini session blocks assistance even when another tab targets an older attempt. Expired/locked/completed sessions follow the existing SQL policy. Data already loaded by an owner before beginning a Mock cannot be retracted from browser memory; UI handling of such state belongs to parent validation.

## Existing invariants verified

- `exam_content_window` constructs question/option projections and `exam_blocks` allowlists original passage presentation fields; it does not select keys, authored explanations, translations or evidence. Tests examine every one of the 100 Full Reading content windows with private explanation/translation sentinels present in the source.
- Full/Mini `exam_session_state` returns empty `checked` and `practicePassageTranslations`; direct check calls return `CHECK_ONLY_IN_PRACTICE`; Result/Review SQL projections require completed results and correct actor ownership.
- Actual HTTP handlers are exercised for CSRF bootstrap, session, content, resumable list, writer claim, answer batch/autosave, flag write, progress write, check-answer denial, submit, scoring, submission/scoring status, Result summary/parts/questions/Review. Responses are checked for private sentinels and answer/AI/translation keys. This does not replace browser E2E or every malformed-input permutation.
- Dictionary library/Practice/Result lookups and vocabulary HTTP reads are denied by the real SQL actor policy while Mock is active. Existing CR09 tests additionally cover cache/provider delivery rechecks and SQL cache isolation.
- Scoring uses `score_reading_submission` joined to pinned `answer_keys`. A Full Reading test deliberately inserts an approved AI cache suggesting option 4, answers canonical option 1 for one question, and produces exactly 1 correct / 1 incorrect / 98 unanswered. AI cannot update canonical keys or supply scoring inputs.
- Existing AI claim/advisory locking, interrupted-claim handling, timeout, per-provider rate limit, and monthly budget reservation remain in place. Mocked tests verify an active claim is not generated twice; existing unit tests verify budget rejection and one-attempt quota behavior. This audit does not claim live-provider concurrency/load benchmarking.

## AI brief completeness and compatible additions

Existing fields already cover question type, main explanation, all four option analyses, grammar, question translation (`translation`), vocabulary, evidence and paraphrase. Added optional fields:

| Field | Shape | Validation |
| --- | --- | --- |
| `analysisSteps` | `string[]` | At most 12; nonempty items. |
| `testTips` | `string[]` | At most 8; nonempty items. |
| `optionTranslations` | `{ ordinal, translationVi }[]` | Exactly four distinct option ordinals when supplied; nonempty translations. |
| `passageTranslations` | `{ passageId, translationVi }[]` | At most three; source passage IDs only, no duplicates; nonempty translations. |

The provider prompt grounds explanations in the imported `correctOption`. The four fields remain optional in the shared JSON schema and default cache validator: existing valid cache payloads remain usable, no automatic enrichment regeneration occurs, and the existing cache/prompt key version is intentionally retained. Parent owns rendering in `ai-ui.tsx`.

**New-generation completeness gate (final bounded addition):** only the fresh provider-output call in `runExplanation` enables `verifyExplanation(..., { requireCompleteness: true })`. Fresh output must include at least one nonblank `analysisSteps` item, at least one nonblank `testTips` item, four distinct nonblank `optionTranslations`, nonblank `questionType` and question `translation`, and for Parts6/7 nonblank `passageTranslations` covering every source passage. Missing enrichment produces `INCOMPLETE_EXPLANATION` and `needs_review` even with automatic approval enabled. Existing canonical/option/evidence validations still apply. Partial/whitespace/foreign/duplicate fields cannot bypass the gate. A selected optional-section list cannot remove these mandatory new-generation fields. The in-process mock generator now supplies the same required content for Parts5/6/7, labeled DEMO.

Cache reads and legacy pending promotion keep the default compatibility validation; valid legacy payloads are never regenerated merely to add these fields. Explicit human Studio editing/approval retains its existing validation path. Unit/integration tests demonstrate that the same legacy-shaped payload remains valid as cache content, is withheld when newly generated, and that complete new content can auto-approve. No provider or database calls are needed for these tests. This is a structural coverage gate, not a linguistic quality guarantee: it does not prove that a step is pedagogically useful, a translation is accurate, or an entire existing content library is COMPLETE. Grammar/vocabulary/paraphrase relevance remains content-dependent.

Table evidence now uses the existing input shape `{ passageId, blockId, quote }`, with the original table block ID. Validation searches caption, headers and individual cells; only one exact NFC match in one field is accepted. Verified `evidenceOffsets` adds optional `field`: `table:caption`, `table:header:0`, or `table:2:1` (zero-based indices). `start/end` are Unicode code-point offsets within that field. Existing text offsets are unchanged. Repeated quotes across/within cells and quotes crossing cell boundaries are rejected. No database/schema migration or provider call is needed. Parent must wire these field anchors into table highlighting if desired; successful backend validation alone is not proof of visual table highlighting or authored evidence for the existing ETS tables.

## Author boundary closed after scope expansion

The first handoff identified Owner Admin source/export as a remaining leak. Parent explicitly expanded ownership to imports/backend handlers. `content-http.ts` now uses the existing atomic actor policy before and after protected author work, including source/export/bundled export/preview, imports source/preview/reports/issues, import creation/draft responses, validation reports, correction notes and templates. Imports/draft operations are conservatively blocked as a whole during an answerable Mock: their reports and future saved responses may include author content. Metadata-only tests/collections/media lists, uploads, publish/archive and media management remain available; publish returns version metadata and cannot replace the active session's pinned version. No migration or role change was made.

Admin image reads now perform `serveAsset` inside the guarded transaction, so a concurrent Mock start cannot slip between the asset query and file delivery. Generic public media URLs using `versionId` are also guarded: `read_content_asset` could otherwise expose any linked version asset rather than only original manifest passages. Normal exam images remain available through `sessionId`; existing `exam_media` SQL restricts them to accepted original passage assets in that actor's session manifest. Translation blocks support text/tables only and are not passed through this original image route. This validates data/asset boundaries, not the semantic contents of arbitrary images supplied by an author.

PGlite tests exercise all protected Admin GET families, no-store responses, safe metadata availability, generic version-media denial and rejection of non-manifest session media. Native HTTP tests are an explicit opt-in in `cr10-native-security.test.ts`; they create only unique `demo-cr10-security-*` fixtures and an original blank DEMO PNG, use source sentinels, verify the real actor mutex against concurrent session creation, check active-Mock denials and successful post-submission access, and submit only their own test session IDs. The initial native attempt stopped before fixture/Mock creation because upload storage returned503. After parent configured `READING_MEDIA_DIR` to an absolute OS temp directory outside the repository and restarted3160, the comprehensive native case **passed in 4.10 seconds** on `reading_cr10_1797128591253`. The lock observer uses a fresh PostgreSQL activity snapshot and `pg_blocking_pids`, so it also sees waits in personal-actor initialization before `exam_start` itself.

Real HTTP evidence: version source/export/bundled export/preview, import source/preview/report/issues and templates/corrections all returned403 during Mock. POST import/draft/validation also returned403. Prior Practice feedback, prior Result questions/Review/explanation, AI Studio/prior Result and vocabulary/dictionary scopes were blocked. Admin images and generic version-image URLs returned403; the original image through the current session returned200 and a non-manifest asset returned404. Metadata-only publish succeeded without changing the session's pinned version. After submitting that session, source/import source/Admin image/version image/Review returned200; canonical scoring reported 100 unanswered out of100. A separate read-only SQL check then confirmed **zero security Full/Mini sessions in in_progress/paused/locked**. Server3160 and `.next` were explicitly released to parent for browser acceptance/build; no native test dependency remains.

The database author connection is intentionally privileged to read keys. Local owner filesystem/direct database access and browser content loaded before a Mock are outside the HTTP sandbox. These are trust boundaries, not remaining unguarded content APIs.

No complete frontend/deployed-host/live-provider/reference-site security acceptance is asserted by this report. Native evidence covers the coordinated self-authored fixture and HTTP workflows above; it does not certify an entire content library.

## Reproduction and validation

Focused tests (no DB environment or secrets required):

```powershell
npx.cmd vitest run tests/integration/cr10-ai-security.test.ts tests/integration/cr10-mock-sql-security.test.ts tests/integration/dictionary-security.test.ts tests/integration/dictionary-service-security.test.ts tests/unit/cr10-ai-validation.test.ts tests/unit/reading-ai.test.ts
```

Baseline without native DB access:

```powershell
$env:E2E_CONTENT_PG_OWNER_URL=''
npx.cmd vitest run
npx.cmd tsc --noEmit --incremental false
node tests/security/bundle-check.mjs
```

Use `.cmd` entrypoints because this Windows PowerShell session blocks `npx.ps1` by execution policy. No execution-policy change is needed.

For later native integration, `tests/integration/content-postgres.test.ts` requires an explicitly supplied **disposable local** `E2E_CONTENT_PG_OWNER_URL` with the privileges needed to create/drop its isolated database and roles; it must never target a production/user database. Optional native HTTP coverage also uses `E2E_CONTENT_NATIVE_HTTP=1`; benchmark cases require `E2E_12R_BENCHMARK=1`. Those were not enabled here. PGlite tests need only installed npm dependencies and the committed DEMO fixture/migrations.

The new coordinated native runner does **not** create/drop/reset databases and needs only the already migrated isolated CR10 database, running mock-only server3160, and an outside-repo `READING_MEDIA_DIR` on that server:

```powershell
$env:CR10_NATIVE_ENV_FILE='D:/TOEIC-PRACTICE/.local-run/cr10-test-env.json'
npx.cmd vitest run tests/integration/cr10-native-security.test.ts
```

The runner rejects database names without the `reading_cr10_` prefix, non-loopback database hosts and HTTP origins other than loopback3160. Its default baseline behavior is skip, so ordinary Vitest runs never open the environment file or connect to PostgreSQL.

Final post-table validation: **210 passed / 15 skipped**, across 19 passing files and one skipped native integration file (225 tests total). The three new CR10 files contain 41 passing tests. A focused four-file CR10/existing-AI run also passed 48/48 before the final broader run. TypeScript (`tsc --noEmit --incremental false`), focused ESLint, Prettier and `git diff --check` passed. Existing `.next/static` scan passed 23 client assets; this is an existing-build checkpoint, not evidence that the final CR10 build was rebuilt. The earlier pre-table full run passed 206/15, and the pre-table six-file AI/dictionary/security run passed 55/55. These are incremental checkpoints, not the brief's two complete integrated browser/build acceptance rounds. Graph queries used explicit `D:/TOEIC-PRACTICE`; the incremental local graph was refreshed after the final source changes, with no indexing errors.

Final expanded-Admin checkpoint: **224 passed / 16 skipped** across21 passing files and two skipped native-dependent files (240 tests total), followed by the explicit native HTTP case **1/1 passed**. The new native case is skipped in the default suite unless explicitly enabled. The isolated PGlite suite now passes14 cases. Final TypeScript, focused ESLint, Prettier and diff checks pass; the previously reported unrelated `Storage` test typing issue was fixed by parent before the final TypeScript check. The existing-build bundle scan still passes23 assets. No production build was run by this worker while parent coordinates `.next` ownership.

Final new-generation completeness checkpoint: **236 passed / 16 skipped** (252 total), with the focused CR10/AI four-file run **62/62 passed**. TypeScript and focused ESLint passed after this last change. Only three backend AI files and their two CR10 test files changed for the completeness gate; no native server restart, provider request, database mutation, cache-key/prompt-version bump, migration or `.next` operation was performed. Source/test is frozen again for parent build and integrated browser acceptance.

## Changed paths owned by this audit

- `src/app/api/v1/ai-explanations/route.ts`
- `src/features/reading/ai-content.ts`
- `src/features/reading/ai-providers.ts`
- `src/features/reading/ai-server.ts`
- `src/features/reading/http.ts`
- `src/features/reading/result-server.ts`
- `src/features/reading/server.ts`
- `src/features/imports/content-http.ts`
- `tests/integration/cr10-ai-security.test.ts`
- `tests/integration/cr10-mock-sql-security.test.ts`
- `tests/integration/cr10-native-security.test.ts`
- `tests/unit/cr10-ai-validation.test.ts`
- `docs/implementation/CR10_SECURITY_AUDIT.md`

Other concurrent working-tree changes belong to parent/other workers. Progress/decision integration and whole-CR10 acceptance remain with parent.
