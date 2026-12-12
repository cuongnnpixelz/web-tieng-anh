# CR09 — Final QA execution report

Date: **2026-12-12**. Final source is running locally at **http://127.0.0.1:3000**. This report separates native app tests, isolated DOM checks, simulated failures and real-provider evidence.

## Executed checks

| Check | Final result | Evidence and limits |
| --- | --- | --- |
| Full Vitest suite | **150 passed, 15 skipped**, 10.00 s | Last full run after the atomic legacy-guard fix; 14 files passed, one skipped. Existing engine/integration tests and new dictionary cases included. |
| Dictionary Playwright suite | **12/12 passed**, 22.9 s | `test-results/dictionary-final-atomic`: nine native app flows and three DOM harness checks; final legacy PUT/PATCH/DELETE denial assertions included. |
| Dictionary unit file | **74 passed** | Includes whole-sentence prompting and substituted-term rejection, hostile inputs, cache identity, SRS and free-only policy. |
| Independent security tests | **11 passed** | Eight fresh PGlite permission/lease cases and three simulated DB/provider delivery-race cases. Not a two-connection native race benchmark. |
| TypeScript / full lint | **Passed** | Final build checks TypeScript; final full ESLint passed after source/test edits. |
| Production build / restart | **Passed** | Final build and local launcher restart completed after atomic guard changes. |
| Client bundle security | **23 assets passed** | Existing server-only/credential-marker scan. |
| Production browser UI | **Passed** | Vocabulary rendered at 1,366 and 390 px with no page errors or horizontal overflow. An initial smoke script used the wrong heading label; its corrected rerun passed. |

## Native functional evidence

App3159 and the dedicated `reading_cr09_1797084268581` database used fresh self-authored **DEMO / TEST DATA** with a mock provider. Tests did not reset/delete databases, target personal data or invoke real providers.

Passed flows cover authored local vocabulary; cache miss/generation/hit and context separation; word/phrase/sentence modes; two simultaneous phrase requests with exactly one completed provider attempt in the isolated ledger; saved-word deduplication; collection rename preserving identity/membership; personal edits; SRS identical retries, stale revisions and changed-grade rejection; actual option double-click preserving answers; 390px dark popup bounds/Escape; table save/highlight; Review selection across evidence nodes without rewriting markup; basket/flashcard workflow; and strict Mini Mock denial including forged library scope and legacy notebook reads/writes.

The three DOM harness checks load the actual selection helper outside React/app routes. The unavailable-provider UI case injects a mocked503 response and verifies that manual meaning saves remain available when authorized. It does not establish a live outage. The legacy write guard now executes in the same transaction as `learning_bookmark`; legacy reads also acquire the actor guard. P0903 maps to HTTP403.

Reproduce with the explicitly isolated server already running, exclusively:

```powershell
npx playwright test --config tests/e2e/dictionary.config.ts --output test-results/dictionary-recheck
npm test
npm run typecheck
npm run lint
npm run build
npm run test:bundle
```

The ignored `.local-run/cr09-test-env.json` identifies the dedicated native database. This is not a reset command or configuration for the personal database. The test server is temporary; production remains on3000.

## Live provider and semantics

Main made **two inference calls using the existing configured Groq free plan**, with no paid provider enabled or paid fallback. The first v1 response explained one word instead of translating the full sentence. Its HTTP200/cache hit did not pass semantic review.

Prompt/cache **dictionary-v2** explicitly requests the whole sentence, requires selected-term identity and full-sentence lemma identity, and avoids reusing the incorrect v1 key. A fresh real Groq `openai/gpt-oss-20b` call translated:

- Input: “Please confirm your hotel reservation before Friday.”
- Output: “Xin xác nhận đặt phòng khách sạn của bạn trước thứ Sáu.”
- Fresh: **956ms**, **846 input /118 output tokens**; repeat: **24ms**, cache hit with identical meaning; IPA/CEFR null.

This is one manually checked self-authored sentence, not a broad accuracy/latency/quota benchmark or independent billing audit. [Final metadata](local-production-smoke.json) and [initial transport metadata](local-production-smoke-initial.json) are separate. The final automated suite passed after the v2 fix.

## Data preservation and visual evidence

Before actual additive migration, main backed up to `D:/TOEIC-BACKUPS/cr09-before-1797084711285`. Existing counts remained **27 tests,82 versions,78 sessions,45 results,0 legacy vocabulary rows**. Nine new tables were added without rewriting exam/history data.

Inspected self-authored DEMO screenshots: [390px dark popup](screenshots/dictionary-native-popup-390-dark.png), [table highlight](screenshots/dictionary-native-table-highlight.png), [vocabulary basket](screenshots/dictionary-native-vocabulary-basket.png). Reference observations and the single cropped reference screenshot belong to reports01–02.

Earlier parser, replay, source-matching, popup-lifetime and fixture/navigation failures were fixed before the final passes. Remaining limits: no offline dictionary or new licensed EN–VI corpus; device-dependent TTS/CSS Highlight; first-occurrence anchors within repeated fields; page-derived filter dropdown options; no physical touch/assistive-technology audit, broad provider-quality benchmark, paid-provider testing or complete reference-site parity verification. No GitHub push occurred.
