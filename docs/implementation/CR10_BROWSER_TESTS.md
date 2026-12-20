# CR10 native browser acceptance

Status: **PASS — two consecutive comprehensive production rounds after all final fixes**, including full current-catalog READ ONLY verification in each round. Frozen artifact `piwj66xcQKi-fQ1rXpZIJ` and catalog190-version fingerprint remained unchanged. Each round passed28 browser,260 Vitest / zero skips, typecheck/lint,7 OCR audit tests,22-client-asset scan and the full catalog integrity step;16 reviewed visual snapshots were compared without updates. This certifies the stated test scope, not live-provider quality or manual proofreading of every source character.

## Isolation and ownership

- Test app: `http://127.0.0.1:3160`; personal app on port 3000 remains untouched.
- PostgreSQL: new `reading_cr10_1797128591253` database on existing loopback port 56404, created without reset, truncate or deletion. All 18 migration files applied in order.
- Connection configuration stays in ignored `.local-run/cr10-test-env.json`. Do not print or commit its values.
- Fixtures are self-authored `DEMO / TEST DATA`, staged, validated and published through the existing content-service pipeline. Each run uses unique test slugs.
- AI explanation and dictionary providers are mock only; real provider enable flags and keys are cleared in the runner. Mock request budget is 120/minute for the comprehensive suite.
- Owned changes are `tests/e2e/cr10*.ts`, the promoted credential-free `scripts/cr10-test-server.mjs` and `scripts/cr10-test-rounds.mjs` with shared configuration guard `scripts/cr10-test-config.mjs`, ignored `.local-run/cr10-test-*` setup/diagnostics, browser evidence under `artifacts/CR10`, and this report. Product source changes belong to parent.

## Suite

`cr10-acceptance.spec.ts` covers native PostgreSQL workflows:

- Four Part 6 questions together, unique headings, clickable inline blanks, individual/group checking, immutable answers, progress and reload persistence.
- Opt-in instant feedback, offline selection/reconnect, and retry after an intercepted transport failure.
- Notes, saved questions, highlight/underline anchors, reload and independent notes when moving between questions.
- Radio Space/ArrowRight navigation, active cursor, fullscreen and focus controls.
- Part 7 groups with one, two and three passages and group checks.
- Mock feedback suppression and server rejection; submit, exact correct/incorrect/unanswered counts, per-Part summary, grouped Review, status subset, blank navigation, retry pinned to the same version, and completed catalog filter.
- Desktop 1440, tablet 768 and mobile 390 in light/dark mode, overflow and page errors.
- ETS display numbering: compact DEMO Part 6 ordinals 3–6 display as 103–106, with canonical API ordinals 3–6 and positions 1–4 explicitly preserved. Notebook tests verify canonical 31 displays 131 and existing display ordinal 131 is not double-offset; exported canonical metadata stays unchanged.

`cr10-dictionary.spec.ts` adapts the existing `dictionary.spec.ts` assertions with the isolated database path/prefix, base URL, screenshot directory and native quota-wait hook changed. Its 12 cases contain **9 native app/API tests and 3 DOM helper harness tests**. Evidence includes dictionary option selection, table text, basket/flashcards, evidence markup, unavailable provider and strict Mock guards. These do not claim real provider quality.

The catalog worker added three component-only `cr10-study-notebook.spec.ts` cases. The comprehensive configuration now discovers **28 cases: 22 native app/API cases and 6 DOM/component harness cases**.

## Findings during exploratory runs

1. Parent fix requested: focusing a radio in an inactive grouped question called `navigate`, whose heading-focus effect stole focus. `radio.focus(); page.keyboard.press('Space')` left the answer unselected. Keep this assertion in final runs.
2. Dictionary Review lookup initially hit the default mock quota of five requests/minute; the popup correctly displayed the rate-limit message. Runner-only change increases `AI_MOCK_REQUESTS_PER_MINUTE` to 120. This was a test-environment limit, not a new dictionary UI defect.
3. Test harness corrections: use actual previous/next controls rather than ArrowLeft for question navigation; use the validated `writerId/baseRevision/position/option` payload when asserting Mock check rejection; Node Fetch exposes `response.ok` as a property.
4. Exploratory native checks already passed for Part 6/7 groups, instant feedback/offline recovery, notes/annotations, Mock result/Review/retry/filter, transient check retry, and mobile light/dark. The first dictionary probe passed 11/12; its remaining case was the mock quota above. These partial probes are **not** the required final rounds.
5. A later full exploratory pass yielded 21/28. The radio focus failure persisted; six additional failures hit the native 12-session-starts/minute policy. `cr10-native-budget.ts` now observes the isolated database and waits for the real rolling window, leaving room for retry sessions. It changes no timestamps, database functions, policy or rate limits.
6. Desktop blank space was real scrollable overflow: at 1440×1000, root document height was 1814px while body/main were 1120px. Absolute `legend.sr-only` escaped an unpositioned fieldset inside the question pane. Diagnostic `.exam-options { position: relative; }` reduced document height to 1120px. Independently, `.exam-pane { contain: layout paint; }` also reduced it to 1120px while the question pane still scrolled to 1000px. See `browser/desktop-geometry.json`. No product CSS was edited by this worker.
7. Parent applied the focused radio and fieldset fixes; both regression assertions passed on production. Visual review found missing Part 6 paragraph/blank spacing and a squeezed tablet header; parent fixed those before the candidate build. The old baseline was an exploratory probe, not final acceptance.
8. Candidate baseline on build `bT8Zy7NKNWG1IsBlvSivb` passed **28/28** in 93.4s of Playwright execution (including actual quota waiting). IPC server teardown succeeded. Parent reviewed all 16 views and recorded `browser/visual-review.json` as `PASS_WITHIN_REVIEWED_VIEWS`.
9. Nine modified historical CR06.2 images matched the writer in `reading-native.spec.ts`, which is excluded by the CR10 config. Their producing process was not identified in this worker's history. At parent request they were copied to `artifacts/CR10/legacy-probe/` and restored from HEAD; historical evidence is clean again.
10. After the last four OCR fixes, a rerun passed its full first round but the second found an ambiguous basket-note assertion: both the displayed paragraph and still-open edit textarea contained `DEMO UI note`. The selector now targets the displayed paragraph for meaning/note in both the CR10 and inherited dictionary suites; the CR10 case additionally verifies the persisted API values. No product behavior was changed. That pair is diagnostic (`browser/diagnostic-note-selector/`), not two clean final rounds. Its failed trace was moved into ignored private diagnostics because traces can contain ephemeral request credentials.

## Reproduction

Run from `D:\TOEIC-PRACTICE` with the existing dependencies and native PostgreSQL service available:

Prepare a new dedicated `reading_cr10_*` database and apply every `supabase/migrations/*.sql` file in filename order using its owner connection. Keep connection configuration in the ignored `.local-run/cr10-test-env.json` file with the following keys; replace descriptions with local connection values without printing or committing them:

```json
{
  "dbName": "reading_cr10_1234567890",
  "owner": "<owner connection for this isolated database>",
  "app": "<application-role connection for this isolated database>",
  "author": "<author-role connection for this isolated database>",
  "worker": "<worker-role connection for this isolated database>"
}
```

All four connections must use loopback and the same dedicated database/port. `CR10_ENV_FILE` can select another ignored configuration path. The test fixture guards additionally expect the current native PostgreSQL port 56404 and a numeric unique database suffix. The server uses OS Temp outside the repo for uploads and generates an ephemeral CSRF secret. No DSN is embedded in either tracked harness.

```powershell
# Start the isolated dev server in its own terminal.
node scripts/cr10-test-server.mjs

# Run tests against that server.
node node_modules/@playwright/test/cli.js test --config tests/e2e/cr10.config.ts

# After a successful production build, freeze an isolated copy (no .env copied):
node scripts/cr10-frozen-build.mjs
$frozen = Get-Content -Raw artifacts/CR10/browser/frozen-build.json | ConvertFrom-Json
$env:CR10_BUILD_ROOT = $frozen.root

# For a genuinely new visual baseline only, generate then inspect images:
$env:CR10_BASELINE = '1'
node scripts/cr10-test-rounds.mjs --production
Remove-Item Env:CR10_BASELINE

# To revalidate an existing reviewed baseline on an equivalent frozen build:
$env:CR10_REVALIDATE_BASELINE = '1'
node scripts/cr10-test-rounds.mjs --production
Remove-Item Env:CR10_REVALIDATE_BASELINE

# Review the 16 production snapshots, then run two comprehensive rounds:
$env:CR10_FINAL_CATALOG = '1' # also verify the current personal catalog READ ONLY
node scripts/cr10-test-rounds.mjs --production
```

The rounds runner requires port 3160 to be free, starts/stops only its own server process through IPC, and stops on a failed round. It writes `artifacts/CR10/browser/final-round-1.json`, `final-round-2.json`, `final-rounds.json` and per-step logs. Build ID, compiled artifact hash, application-source hash and baseline manifest hash must remain unchanged. The frozen app lives under `.local-run/cr10-builds/`, separate from the personal app's `.next`; native HTTP integration and bundle security use the same frozen root. The snapshot has no `.env` or connection file. Playwright failure traces are temporary diagnostics; passing final runs should leave no failed-case traces.

Each final round runs Playwright first, then full Vitest with `E2E_CONTENT_PG_OWNER_URL` read privately from the config, `E2E_12R_BENCHMARK=1`, `E2E_CONTENT_NATIVE_HTTP=1`, `CR10_NATIVE_ENV_FILE` pointing to that config, and `CR10_NATIVE_ORIGIN=http://127.0.0.1:3160`. It rejects skipped/TODO tests. Native HTTP security never overlaps Playwright. The content integration uses its own disposable database. The same running production server remains available while Vitest completes. TypeScript, full project lint plus harness lint, seven OCR audit checks, and the client bundle check follow sequentially. No product rebuild occurs between rounds.

With `CR10_FINAL_CATALOG=1`, a seventh step runs `scripts/cr10-ocr-verify-current.mjs`. It opens the personal catalog in a `REPEATABLE READ READ ONLY` transaction, checks the recorded current catalog/source bindings, runtime projections, source packages, backup/media and history, and fails on catalog drift. This flag requires comprehensive production mode; it cannot be combined with baseline creation/revalidation. The result records `catalogFingerprint` and `catalogVersions` per round. It does not mutate the personal database or call a provider.

Visual regression uses real `toHaveScreenshot` assertions for Part 6 and Part 7 at 1440/768/390px in light/dark mode, plus four mobile question/option views that preserve scroll position. Random DEMO title, clock and synchronization status are masked; screenshots use the active viewport. Baseline mode is explicitly opt-in and production-only. The default mode sets `updateSnapshots: 'none'`; both final rounds compare the same 16 reviewed files in `tests/e2e/cr10-visual-snapshots`. `browser/visual-baseline-manifest.json` records their hashes. Two screenshots captured during one run are not counted as independent regression.

## Final evidence

The accepted pair is recorded in [final-rounds.json](../../artifacts/CR10/browser/final-rounds.json). Round 1 passed in **171.021s**, round 2 in **152.052s**; both include all seven checks and successful private-IPC server teardown. Each passed **28/28 Playwright**, **260/260 Vitest / zero skips**, typecheck, lint, **7/7 OCR audit tests**, the **22-client-asset** scan and full current-catalog READ ONLY integrity verification. Both catalog reads matched fingerprint `9c5453c5450bce7e2c7a2c8e1cddff27d0d33d9da299f1eba1b560e2abb39d43`:27 Published,190 versions,2,518 questions,10,072 choices;0 structural errors, confirmed regressions, unclassified risks or confirmed remaining defects. See [final validation](../../artifacts/CR10/final-validation.json) for the bounded result.

Both rounds used build `piwj66xcQKi-fQ1rXpZIJ`, compiled artifact SHA-256 `37426cf82bc5e351da5ded4e822e379d3b2c3960f0e392a003020ba3c3db4ced`, application-source SHA-256 `afe8f1af8955aac4cdbc74a4e6151f92df8f4744b178b70ba292c8d76dadddf4`, and visual-manifest SHA-256 `7fe3c0bbc2cdd11a0bd28e32c424ee71208c31235a483cecb8057cada5cb1a49`. The guards confirmed these values before and after both rounds. Screenshots and Playwright output live in separate [round 1](../../artifacts/CR10/browser/runs/1797150931994/round-1/) and [round 2](../../artifacts/CR10/browser/runs/1797150931994/round-2/) folders, avoiding Windows collisions when rewriting an existing PNG. No failed-case traces were produced by the accepted pair. The prior screenshot-write failure is retained under `browser/diagnostic-screenshot-write-1797149637223/` and is not counted. Earlier passing rounds before the last OCR fixes are retained under `browser/pre-round5-clean-pair/`; the later selector failure is retained under `browser/diagnostic-note-selector/`.

The same production build on the personal app passed an additional [12 read-only route/viewport checks](../../artifacts/CR10/production/read-only-smoke.json), covering catalog, saved questions and history at desktop/tablet/mobile sizes and light/dark settings, without page errors, horizontal overflow or client provider requests. Content-specific current-catalog acceptance is recorded separately in [the OCR report](CR10_OCR_AUDIT.md).

### Earlier diagnostic attempts — not accepted final rounds

The numbered baseline `_5LTrX2-4hbEUHZlwuyVz` passed 28/28 in 112.9s of Playwright execution including quota waiting. Its 16 images were reviewed and subsequently revalidated without changes on the frozen `piwj66xcQKi-fQ1rXpZIJ` build; `browser/visual-review.json` records the final revalidation.

The `_5L` attempt completed all checks in both rounds: **28/28 Playwright**, **260/260 Vitest with zero skips**, TypeScript, lint, **7/7 OCR**, and **22 client assets**. Round 1 was fully clean (203.5s), including invariant checks and IPC teardown. Round 2 passed all six checks but its final invariant read found `.next/BUILD_ID` missing; the file then returned with build ID `piwj66xcQKi-fQ1rXpZIJ` and creation time 03:30:52 UTC. Thus this pair is **not accepted as two clean final rounds**. Both teardown steps passed. The full evidence is preserved in `browser/diagnostic-build-drift-5L/`; historical CR06.2/CR09 image paths remained clean.

The initial comprehensive attempt on candidate `bT8Zy7NKNWG1IsBlvSivb` passed Playwright **28/28**, Vitest **254/254 with zero skips**, TypeScript, lint, OCR audit **7/7**, and bundle inspection of **22 client assets**. The count increased from the earlier requested totals because two inline-boundary unit tests and one OCR audit check were added before the final candidate.

The attempt is **not counted as a final clean round**: `.next/BUILD_ID` changed to `EwzZ7srK_TyMAit9PVyjW` before the final invariant check. No test/harness code invokes `next build`; the changing process was not identified by this worker. IPC teardown passed. Evidence is preserved under `browser/intermediate-build-drift/`. Parent subsequently reopened the source freeze for the explicit ETS display-number requirement, so all earlier baselines/runs remain diagnostic. Previous snapshot copies and their manifest are retained under `browser/pre-ets-numbering-baseline/`. Only the frozen pair listed above counts as the two final rounds.
