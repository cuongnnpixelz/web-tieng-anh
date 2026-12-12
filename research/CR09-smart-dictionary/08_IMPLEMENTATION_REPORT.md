# CR09 — Smart dictionary implementation handoff

Date: **2026-12-12**. This report records the implemented frontend, its API integration and the evidence available at handoff. **Implemented** describes inspected source; **verified** describes an executed check. This document does not grant a product gate or replace [the QA report](09_TEST_REPORT.md).

## 1. Delivered behavior

| Area | Implemented behavior | Qualification |
| --- | --- | --- |
| Allowed surfaces | Automatic selection lookup in Practice, wrong-answer retry and completed Review; explicit lookup on `/dashboard/vocabulary`. Full/Mini Mock exam screens render no dictionary popup, toggle or vocabulary highlights. | The server remains responsible for the actor-wide active-Mock restriction, including forged library requests and legacy vocabulary routes. A browser preference is never authorization. |
| Selection | A 280 ms debounce; word/phrase/sentence classification plus the explicit **Kiểu tra cứu** selector (Từ / Cụm từ / Câu); up to 2,000 code points; selection across adjacent text nodes, existing evidence marks and table text. Inputs, buttons, links, popup controls and contenteditable regions are excluded. | Changing the lookup kind clears the old result and starts a new scoped lookup, aborting stale requests. DOM selection support does not guarantee that every cross-field selection can be resolved by the source API. Repeated occurrences and ambiguous sources need server disambiguation. |
| Answer preservation | Option-text clicks are delayed while automatic lookup is enabled so a double-click can select text without choosing an answer. Clicking the radio itself and keyboard answer selection remain immediate. | Capture suppression applies only to a real noncollapsed text selection. Turning automatic lookup off restores normal immediate option-text clicks. |
| Popup | Desktop positioning near the selected range with viewport clamping; a scrollable bottom sheet at widths up to 600 px; Escape and outside-click dismissal; focus restoration after interaction; abort/cleanup for superseded requests. | This is a nonmodal dialog. Browser viewport checks are not a real-device touch-selection or assistive-technology audit. |
| Dictionary content | Tabs **Nghĩa / Cụm từ / Ví dụ / Đồng nghĩa / Họ từ**; contextual meaning, other meanings, examples, collocations, synonyms/antonyms, word family, confusables and TOEIC tip when supplied. LOCAL/AI labels and server-cache indication. | Empty sections stay empty. The UI does not invent IPA, CEFR or lexical facts. Available fields are not evidence of broad dictionary coverage or factual accuracy. |
| Lookup policy | Selection requests allow server fallback after local/cache lookup. Retry and not-found/provider-error states are visible. Related terms open a library lookup with no inherited exam context or highlight anchor. | No browser calls a provider directly. Main exercised two real free-tier Groq calls across the initial v1 attempt and corrected v2 smoke. The final sentence translation and cache repeat passed; this is one checked sentence, not a broad quality benchmark. |
| Personal vocabulary | Save arbitrary words, phrases or sentences; add/edit personal meanings and notes; create/rename/remove collections; add/remove memberships; search, due filtering, source year/test/Part filtering and pagination. The old vocabulary notebook remains below the new basket. | Source filters are sent to the server before pagination. Their year/test dropdown choices currently derive from the loaded vocabulary page, so the choices are not a complete metadata index. |
| Flashcards | Flip a card and submit **Học lại / Khó / Nhớ / Dễ**, mapped to grades 0–3 with the current item revision. The UI shows due dates and server scheduling results. | Scheduling is server-owned. Do not describe the implementation as validated FSRS or infer mastery from the legacy studied flag. |
| Persistent highlights | Saved-vocabulary highlighting plus separately colored personal highlights. CSS Custom Highlight ranges traverse text nodes without replacing passage text or evidence marks. Personal ranges use block/field identity, normalized whitespace/NFC code-point offsets and the returned quote. | Stale, unrecognized or ambiguous DOM anchors stay unpainted. UI mapping follows the server-returned occurrence; it cannot repair an incorrectly resolved server source. |
| Automatic lookup preference | Accessible **Tra từ tự động** checkbox on allowed exam/review surfaces; only this preference is kept in localStorage. | No lookup response, exam authorization or personal vocabulary is persisted in browser storage by this feature. |

## 2. Frontend files and integration boundaries

New frontend files under [`src/features/dictionary`](../../src/features/dictionary/):

- `dictionary-provider.tsx`: allowed-surface integration, preference, scoped selection state, fresh vocabulary reads and denial handling.
- `use-text-selection.ts`: selection validation, range snapshot and debounced events.
- `dictionary-popup.tsx`: lookup lifecycle, positioning, content tabs, save/collection/highlight controls and related-term navigation.
- `dictionary-client.ts`: same-origin CSRF bootstrap, UUID idempotency headers, no-store requests and typed transport errors.
- `pronunciation.ts`: user-triggered US/UK browser speech, preferring a local voice for the requested accent when available, with matching remote synthesis as fallback and missing-voice/error messages.
- `word-highlight.tsx`: saved-term and exact personal-range painting through the CSS Highlight API.
- `vocabulary-basket.tsx`: manual lookup/save, collections, editing, filters, cards and review grades.
- `dictionary.css`: existing semantic design tokens, popup/sheet layout, controls and highlight colors.

Integrations are in `exam-controller.tsx`, `review-controller.tsx`, `exam-panels.tsx`, `structured-content.tsx`, `src/app/dashboard/[section]/page.tsx` and `src/app/layout.tsx`. Source elements gain dictionary data attributes; authored evidence marks remain in place. The provider does not remount the exam subtree on each position change.

The backend contract, provider adapter, service/routes, migrations and QA files belong to the other implementation owners. This frontend handoff did not edit those files. Main has finalized [06 implemented architecture](06_SYSTEM_ARCHITECTURE.md), including the actual request flow, authorization, storage, caches and API inventory. Shared project-progress documentation remains with main.

## 3. Actual frontend API contract

The current source of truth is [`dictionary-contract.ts`](../../src/features/dictionary/dictionary-contract.ts), with routing/service enforcement in `dictionary-http.ts` and `dictionary-service.ts`.

```ts
type DictionaryScope = {
  scope: 'practice' | 'result' | 'library';
  id?: string;
  position?: number;
};
```

Practice/Review requests carry the session/result ID and position. Library requests use `{scope:'library'}`. Library scope does not exempt a request from the server's active-Mock guard.

| Endpoint | Frontend use |
| --- | --- |
| `GET /api/v1/exam-sessions/csrf` | Bootstrap the same-origin mutation token. |
| `POST /api/v1/dictionary/lookup` | `{text, context, kind, scope, generate}`. Automatic popup lookup requests `generate:true`; server local/cache lookup precedes any permitted generation. Returns `{status:'ready'|'not_found', entry, cacheHit, source}`. |
| `GET /api/v1/vocabulary` | Query parameters `scope`, optional `id`/`position`, `q`, `collectionId`, `due`, `year`, `test`, `part`, `cursor`, `limit`. Returns `{items, collections, highlights, nextCursor, total}`. |
| `POST /api/v1/vocabulary` | Action dispatch: `save`, `update`, `remove`, `collection`, `membership`, `review`, `highlight`, `remove-highlight`. Every action includes the nested scope. Returns `{accepted:true,id,item?}`. |

POST requests include `X-CSRF-Token` and a UUID `Idempotency-Key`. Review actions include `grade` and `revision`; edits carry the observed revision. Lookup has a 20-second UI abort; transport has a 25-second ceiling. Failed/aborted requests are not treated as successful cached lookups.

`DICTIONARY_BLOCKED_DURING_MOCK` removes assisted UI/data on denial. Other errors remain visible and retryable. A provider failure does not prevent an independently authorized manual-meaning save. There is no shipped frontend job poller, separate translate route integration, IndexedDB dictionary cache or offline fallback. The earlier proposal in report 05 is not the shipped API inventory; [06 implemented architecture](06_SYSTEM_ARCHITECTURE.md) records the adopted design.

## 4. Verification and final execution checkpoint

| Evidence | Actual scope/result |
| --- | --- |
| Frontend `npx tsc --noEmit --pretty false` and focused ESLint | **Passed**, exit 0, after final frontend formatting/source changes. No tests were authored or changed by the frontend owner. |
| Independent native Chromium diagnostic on isolated app `127.0.0.1:3159` | At 390×844/dark: double-clicking `quiet` opened the popup with no answer selected; a previously selected second answer remained selected after another double-click; Escape closed the popup. Turning automatic lookup off restored immediate option-text selection. Measured popup bounds: x=0, y≈202.56, width=390, height≈641.44. This was a bounded diagnostic, not a full suite pass. |
| Dedicated QA helper/unit work | [09 QA](09_TEST_REPORT.md) records the executed DOM harness and unit checks, their exact counts and limitations. Read the latest version rather than treating authored tests as passed tests. |
| Popup-lifetime correction and focused native rerun | `use-text-selection.ts` retains the captured selection through live-range collapse and popup focus/control changes. The authorized `--grep 'native table lookup' --output test-results/dictionary-frontend` run **passed 1 test**, exit 0, total 4.4 seconds, covering save → highlight → Escape and unchanged answers/evidence. |
| Final CR09 browser suite after atomic legacy-guard fix | **12 passed in 22.9 seconds**, reported by main, output `test-results/dictionary-final-atomic`. This follows the last atomic legacy-guard fix and supersedes the post-v2 12-pass/18.1-second run and all earlier suite checkpoints. The suite comprises three DOM-selection helper checks and nine application flows. Main also reports the existing 150-test checkpoint unchanged; these checks were not rerun by the frontend owner. |
| Final production build and local runtime | Main reports the production rebuild after the atomic legacy-guard fix **passed** and the local app restart was in progress at this update. The prior v2 build/restart and live app on loopback port **3000** were confirmed. [Final provider-smoke metadata](local-production-smoke.json), timestamp `2026-12-12T14:42:05.226Z`, records HTTP 200 for `/`, `/reading` and `/dashboard/vocabulary` at that earlier smoke checkpoint. The restart report and earlier smoke are distinct evidence; neither is public deployment acceptance. |
| Final real-provider sentence and repeat | Groq `openai/gpt-oss-20b`, prompt `dictionary-v2`: HTTP 200 / `ready` / AI source / **956 ms** / `cacheHit:false`, **846 input / 118 output tokens**, IPA and CEFR null. The repeat was HTTP 200 / **24 ms** / `cacheHit:true` / same meaning. Input: “Please confirm your hotel reservation before Friday.” Output: **“Xin xác nhận đặt phòng khách sạn của bạn trước thứ Sáu.”** Main manually checked this one self-authored sentence and confirmed the full-sentence result. |
| Initial finding, correction and total live use | The [initial v1 smoke](local-production-smoke-initial.json) returned word-style output for the sentence. Kind-specific prompts, exact-term validation and a v2 cache identity isolated that old result. The final v2 smoke and post-change suite above succeeded. **Two real free-tier provider calls total** were used across v1/v2; cached repeats did not initiate additional inference. No paid provider was enabled. These samples are not a broad linguistic, latency or coverage benchmark. |

The earlier double-click failure with no popup was fixed by making the option text span fit its text: a stretched span's center had selected whitespace. The later empty-meaning failure was a distinct source-resolution issue. The third-run table failure was a separate popup-lifetime issue: disabling/re-enabling a control during save can collapse the browser range or move focus, which must not discard the captured source. No regression assertion was weakened for these fixes.

The browser suite used the orchestrator's dedicated CR09 database and self-authored **DEMO / TEST DATA**, with a mock provider; the two real-provider/local-production attempts are separate evidence. Personal deployment data/configuration was not reset or changed by this frontend work, and no push was performed by its owner. The final post-atomic-fix 12-test pass and earlier manually checked v2 sentence supersede intermediate failures without establishing every source case or broad provider accuracy. Main owns project-progress and final restart updates.

## 5. Known limits and follow-up

1. **Filter choices:** source filtering executes server-side, but year/test choices come from the loaded page. An all-vocabulary metadata index remains a follow-up.
2. **Highlight support:** requires browser support for `CSS.highlights` and `Highlight`; unsupported browsers retain readable content without this paint. No DOM-replacement fallback is installed. Ambiguous/stale personal anchors are skipped.
3. **Source identity:** text/context transport does not carry a unique DOM occurrence locator. Repeated identical occurrences within one field and selections spanning multiple source fields need further server/contract work before claiming exact occurrence support everywhere.
4. **Pronunciation:** depends on installed US/UK English speech voices. Missing voices produce a message; there is no bundled recording fallback. Synthesized speech is not IPA evidence or an authenticated accent recording. Real-device voice behavior was not tested.
5. **Offline:** no offline dictionary reads or persistent client result cache. Every new lookup goes through the guarded server; unavailable networking produces a failure state.
6. **Content coverage and provider evidence:** no comprehensive licensed English–Vietnamese dataset was imported in this frontend task. LOCAL/AI labels do not certify linguistic correctness. The final v2 smoke proves one manually checked full-sentence translation and its cached repeat, after an initial v1 semantic failure; total live inference was two free-tier Groq calls. Broad word/phrase/sentence quality, latency distributions, account billing status and sustained quota behavior remain unverified. The configured free-plan designation is not an independent provider billing audit.
7. **Reference comparison:** provider identities, cache internals and data rights on the reference sites remain unknown where reports 01/02 say unknown. See [10 final comparison](10_FINAL_COMPARISON.md); no feature-parity or quality-superiority claim is made.


Final restart confirmation: the post-atomic-fix production launcher restarted successfully on port3000. Vocabulary passed Chromium at1366/390px with no page errors or horizontal overflow. The final full Vitest rerun passed150, skipped15; full lint and23-asset bundle scan passed. Report09 is the final consolidated execution record.
