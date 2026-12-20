# 10 — REST API Specification

[OpenAPI 3.1](../../contracts/openapi.yaml) lưu thiết kế API của TASK 05R. CR-03 giới hạn API Reading và quản lý nội dung cho UUID Owner đã cấu hình. Endpoint đăng ký của ứng dụng luôn trả 403 và Supabase Auth local tắt đăng ký. [Luồng quản lý nội dung 12R](../user-guide/CONTENT_MANAGEMENT_GUIDE_VI.md)

API dùng tiền tố `/api/v1`, chạy cùng origin, dùng ISO 8601 UTC, ID UUID và lỗi có `requestId`. Catalog chỉ đưa ra phiên bản đã xuất bản.

| Nhóm operation | Quy tắc server |
| --- | --- |
| Auth/Profile | `GET /auth/bootstrap` cấp token CSRF gắn với cookie. Login xác minh UUID Owner phía máy chủ. Logout thu hồi phiên. Hồ sơ và mục tiêu Reading thuộc actor Owner. |
| Catalog | GET collection/test/detail; Published và visibility policy, search q ≤80, lọc collection/Part/kind. Cursor keyset ổn định theo `published_at DESC,id DESC` (collection slug/id); query filter bind trong cursor; default 25, max 50. |
| Session/Timer | Create idempotent, GET session là resume và reconcile time, timestamp server. Content theo `position` trong manifest; thiếu hoặc ngoài scope từ chối. Answers, flags, progress có API độc lập cùng cơ chế batch/revision; pause/resume chỉ untimed. |
| Practice check | `POST /api/v1/exam-sessions/{id}/check-answer` dùng writer, revision và idempotency key. Check mới cần phiên Practice đang làm và lựa chọn đã được autosave xác nhận. ACK và GET session khôi phục kết quả lần đầu theo version đã ghim. Bản dịch cả đoạn chỉ được trả khi mọi câu của nhóm trong phiên đã kiểm tra. |
| Submit/Result/Review | Submit 202 cho một logical submission, sau đó poll riêng tôn trọng retry interval; trả kết quả Completed. `resultId` chính là session ID. Review có filter theo Part/status/flag và phân trang trọn nhóm; response lịch sử gồm dữ liệu ghim metadata tối thiểu của phiên. Question explanation chỉ gọi theo result owner và câu trong manifest. |
| Learning | Owner đọc lịch sử, thống kê, câu lưu và sổ ôn của actor hiện tại. Luyện lại câu sai tạo phiên riêng. Review có ghi chú cá nhân để mở nội dung cần sửa. |
| Quản lý nội dung | Cùng tài khoản Owner dùng kết nối PostgreSQL có role author cho nhập XLSX/JSON, soạn bản nháp, kiểm tra, xem trước, xuất bản, lưu trữ và quy đổi điểm. Xuất JSON theo phiên bản, có tùy chọn kèm ảnh; upload kiểm tra nội dung ảnh phía server. |
| Media proxy | Đúng một trong sessionId, resultId hoặc previewVersionId. Exam/Review kiểm owner và phạm vi asset trong bản ghim; previewVersionId chỉ cấp Admin có quyền version. Chỉ phục vụ accepted image. API preview nhận position tùy chọn để xem một nhóm. |

| HTTP | Mã điển hình và cách dùng |
| --- | --- |
| 400 | INVALID_REQUEST, BAD_CURSOR, CSRF_TOKEN_REQUIRED khi thiếu header. |
| 401/403/404 | AUTH_REQUIRED, FORBIDDEN/CSRF_FAILED, NOT_FOUND. Dùng 404 cho ID private của chủ khác. |
| 409 | REVISION_CONFLICT có currentRevision, VERSION_CHANGED, SESSION_EXPIRED, SESSION_LOCKED, RESULT_PENDING, IDEMPOTENCY_MISMATCH, IMPORT_PREVIEW_STALE, INVALID_TRANSITION. |
| 413/422 | PAYLOAD_TOO_LARGE, VALIDATION_FAILED, MODE_CONFIGURATION_INVALID, MEDIA_REJECTED. |
| 429/503 | RATE_LIMITED kèm Retry-After; TEMPORARILY_UNAVAILABLE cho lỗi hệ thống recoverable, không lộ nội bộ. |

Auth giới hạn đề xuất 10 lần/15 phút theo actor/IP và thêm theo định danh đã băm, không lưu email trong limiter logs. Đọc 120/phút/actor; ghi exam 60/phút/actor + guard active session; Admin 30 ghi/phút và tối đa 2 import đồng thời/admin. Rà theo staging. Idempotency theo actor+operation+key, hash canonical payload, stored reference/dữ liệu ACK an toàn, mặc định 24 giờ; vướng timeout nhưng batch đã ACK thì trả ACK gốc khi cùng key. PK submission vẫn bảo đảm một kết quả sau TTL idempotency. Mutation cần `Origin`/CSRF trước đọc body; signed upload trực tiếp dùng grant một tệp riêng. Protected, auth, preview và result `Cache-Control: private, no-store`; ảnh riêng dùng private cache ngắn nếu policy cho phép.

## CR09 — Smart Dictionary (2026-12-12)

Implemented endpoints use the existing personal actor and CSRF/Origin policy:

- `POST /api/v1/dictionary/lookup`: `{text, context?, kind?:word|phrase|sentence, scope, generate?:boolean}`. Scope is `{scope:library}` or `{scope:practice|result,id:UUID,position:1..100}`. Response `{status:ready|not_found,entry:null|DictionaryEntry,cacheHit:boolean,source:null|DictionarySource}`. Source is server-derived from owned pinned content. No client actor/version override.
- `GET /api/v1/vocabulary`: same scope encoded in query; `q`, `collectionId`, `due=true`, `year`, `test`, `part`, `limit` (max50), offset `cursor`. Returns `{items,collections,highlights,nextCursor,total}`. This offset cursor is specific to dictionary and does not change the catalog keyset contract.
- `POST /api/v1/vocabulary`: strict action payload for `save`, `update`, `remove`, `collection`, `membership`, `review`, `highlight`, `remove-highlight`. Review requires `Idempotency-Key`, grade0..3 and current revision; identical retries return the same ID, changed payload/stale revision returns409. Collection rename uses its owned ID; collection deletion preserves saved words.

Selected text/context/notes are bounded at2,000 code points; names80; shared request body cap remains in force. Private/no-store responses. Codes: `INVALID_REQUEST`400, `DICTIONARY_BLOCKED_DURING_MOCK`403, `NOT_FOUND`404, `REVISION_CONFLICT`/`LOOKUP_RUNNING`409, `TEXT_OUTSIDE_SOURCE`/`AMBIGUOUS_SOURCE`422, `RATE_LIMIT`/`QUOTA`429 and provider/unavailable503. During an active unexpired serious Mock, the actor-wide guard also blocks forged library scopes and legacy vocabulary API access. There is no public dictionary endpoint, generation on GET or paid fallback.

[Implemented architecture and limits](../../research/CR09-smart-dictionary/06_SYSTEM_ARCHITECTURE.md) · [Validation](../../research/CR09-smart-dictionary/09_TEST_REPORT.md).

## CR10 — Reading parity and assistance policy (2026-12-13)

No endpoint, session revision, scoring or canonical ordinal contract is replaced. Group checking is a client sequence of the existing single-question `check-answer` operation, with each answer autosaved/acknowledged before checking. UI numbers101–200 are presentation only; API ordinals/positions stay1–100 and request IDs stay unchanged.

The unexpired active Full/Mini Mock guard now applies across assistance scopes: prior Practice feedback, prior Result questions/Review/AI, AI Studio, dictionary/vocabulary, Admin source/export/preview/import reports and answer-bearing draft/validation responses. Guarded operations check before and after reading/generating; they return403 rather than answer-bearing content if Mock starts concurrently. Admin/generic version images are guarded; the current Mock's manifest-authorized original image remains available. Metadata-only publication keeps its existing permissions and pinned-version behavior. Private responses keep `Cache-Control: private, no-store`.

AI explanation cache reads are revalidated against the pinned canonical source/answer. Fresh generations additionally require nonempty `analysisSteps`, `testTips`, four distinct `optionTranslations`, question `translation` and Part6/7 `passageTranslations` covering their source passages. Missing/invalid content goes to `needs_review`. These fields remain optional for already valid legacy cache payloads; no automatic regeneration or cache-key version change is introduced. Table evidence offsets can include a validated field (`table:caption`, `table:header:{column}`, `table:{row}:{column}`); offsets are NFC Unicode code points within that exact field. Repeated/ambiguous/cross-cell quotes are withheld.

Device notes/bookmarks/annotations use localStorage key `reading-study:v1:{versionId}:{questionId}`. They create no new API and are distinct from existing server bookmarks/vocabulary. Exported JSON is a device backup; no import endpoint is added. `/exam/{id}?position={n}` validates `n` against the pinned manifest and redirects a completed attempt to its corresponding Review position.

[Security evidence](../implementation/CR10_SECURITY_AUDIT.md) · [Full implementation and limits](../implementation/CR10_FEATURE_PARITY_REPORT.md).
