# CR09 — Implemented system architecture

Date: 2026-12-12. This replaces the initial proposal with the actual implementation. Execution evidence belongs to report 09.

## Request flow

`DictionaryProvider` wraps Practice, Wrong Answer Practice and completed Review. Selection normalizes NFC/whitespace, rejects controls and text above 2,000 code points, debounces, then opens the popup. Scope changes clear the active selection. Obsolete requests are aborted. Tabs expose meaning, phrases, examples, synonyms and family, with related lookup, personal meaning, collections, pronunciation and four highlight colors. No image OCR or Listening implementation is added.

The client always reaches the server before displaying lookup data. There is no IndexedDB/localStorage dictionary cache; only the automatic-lookup preference persists locally. A lookup fetches the existing CSRF token then sends one POST. Saved words load through a separate bounded GET. PostgreSQL cache hits avoid provider calls, not authorization requests.

## Authorization and sources

Existing personal identity and restricted PostgreSQL pools remain authoritative. The client submits `practice` session/position, completed `result`/position, or `library`; never an actor or authoritative version ID. Existing projections resolve ownership and pinned content. Selected text must occur in authorized question, option, passage or table text. Server-derived context, fingerprint and code-point offsets are returned. Exact field context precedes substring matches; differing ambiguous candidates produce `AMBIGUOUS_SOURCE`. Repeated occurrences within one field currently anchor the first match, rather than serializing the exact client Range.

`dictionary_assert_allowed()` serializes dictionary transactions on the actor and rejects an unexpired in-progress/paused serious Full or Mini Reading session. This conservative actor-wide policy also blocks another tab or forged library scope. API checks and RLS cover vocabulary/caches; legacy vocabulary aliases and server rendering are guarded too. Expired sessions do not permanently block the notebook. Already displayed information cannot be retroactively removed from another tab; later requests are checked.

## Hybrid lookup and capacity

1. Authorize and resolve source.
2. Prefer saved personal meaning, then authored/imported vocabulary from the pinned version (or published/archived versions in the library).
3. Read a valid PostgreSQL cache entry.
4. Return `not_found` for a cache-only request. Generate only on request with an enabled free-plan provider configuration.
5. Reserve capacity and claim a cache key atomically, call once, validate JSON, and guard/save the result.

Lexical, contextual and phrase/sentence caches are separate. Identity includes actor, selected text, authorized context/source fingerprint, kind, provider, model and prompt version. TTL is 30 days; running claims lease for 45 seconds. Duplicate claims return 409 `LOOKUP_RUNNING`, without a duplicate provider call. No automatic polling, retry or paid fallback exists. SQL cache helpers remain available, but the production service uses explicit guarded queries; helper tests do not prove the service path.

Dictionary prompts/schema/cache are separate from answer-bearing explanations. Only selected text and bounded context are sent, with no answer key or other options. Instructions prohibit solving multiple-choice questions. Schema validation does not prove linguistic correctness or defeat every prompt injection. IPA/CEFR stay null without trustworthy sourced data. No reference-site data/audio/private API serves this application.

Existing server-only Groq/Gemini/DeepSeek configuration is reused. Initial local choice is the already configured free-plan Groq model; paid-only/disabled configuration fails closed while manual saves remain available. Mock fixtures are separately labelled DEMO / TEST DATA.

An advisory lock shared with explanation reservation protects dictionary admission. Dictionary admission counts visible explanation and dictionary usage, excludes cache hits, applies configured RPM, and conservatively caps 500 calls / 180,000 tokens daily. Pending calls reserve 5,000 tokens; output cap is 2,200, timeout at most 25 seconds. Failed calls retain conservative ledger reservations. No automatic 429 circuit-breaker exists. Explanation admission keeps its prior policy: this is not a complete organization-wide scheduler or guarantee about provider billing. The account free-plan flag must match the provider account.

## Storage and compatibility

Migration `20261212120000_smart_dictionary.sql` adds nine RLS tables: three caches, words, collections, memberships, highlights, review log and usage. Existing exam content/history and `user_vocabulary` are not rewritten. The app role has no direct dictionary-table CRUD; guarded server operations use the author pool. Legacy notebook entries remain separately accessible on the same page.

Words deduplicate by actor + normalized selected text. Personal meaning edits persist independently of AI cache. Collection rename/delete preserves words. Highlights store version/block/field/quote/offset; CSS Highlight painting does not rewrite evidence DOM. Unsupported browsers and stale anchors skip painting.

Flashcards persist due date, interval, repetitions, lapses, ease, studied state and revision. The server calls the shared tested `scheduleReview` helper under a word lock. An actor/request-key/payload-hash log makes identical review retries idempotent and rejects changed payloads or stale revisions with 409. This is a small local scheduler, not FSRS or proven learning-outcome improvement.

## Actual API

| Endpoint | Behavior |
| --- | --- |
| `POST /api/v1/dictionary/lookup` | Strict payload; 200 `{status:'ready'|'not_found',entry,cacheHit,source}`. |
| `GET /api/v1/vocabulary` | Guarded list/total/collections/highlights/cursor; `q`, `collectionId`, `due`, `year`, `test`, `part`; at most 50 words/page. |
| `POST /api/v1/vocabulary` | Actions `save`, `update`, `remove`, `collection`, `membership`, `review`, `highlight`, `remove-highlight`; CSRF and ownership. |

Errors: malformed 400; Mock denied 403; missing owned object 404; revision/running conflict 409; ambiguous/outside source 422; quota 429; unavailable/provider error 503. Responses are private/no-store. Separate translation jobs and collection/flashcard REST endpoints from the initial proposal were not adopted.

## Limits

No licensed general EN–VI dataset or offline dictionary is bundled. Browser TTS depends on installed voices. Mobile checks use Chromium at 390px, not physical touch hardware. Server filters work across saved rows, but dropdown options derive from the loaded page. Real provider quality and reference-site comparative latency require separate evidence; mock success does not establish either.

## Sentence-mode correction

The first real Groq smoke revealed a semantic error: the model explained one word instead of translating the selected sentence. Prompt version `dictionary-v2` gives an explicit whole-sentence task, requires the original full text in term/lemma, and rejects substituted selections before caching. A fresh real-provider call returned the expected whole-sentence translation; the old v1 key is not reused. This one-sentence check does not establish general accuracy. See `local-production-smoke.json`.
