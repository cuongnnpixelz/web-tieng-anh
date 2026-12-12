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
