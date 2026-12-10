# 12 — Timer, Session và Auto Save

**Chính sách PO xác nhận.** Phiên có giờ của Guest và Learner chỉ chấm delta máy chủ tiếp nhận hợp lệ trước hạn. IndexedDB giữ bản nháp thiết bị; lỗi reset/xóa storage của Guest có thể mất dữ liệu local. Chưa hợp nhất Guest vào tài khoản ở MVP.

| Cách lưu | Phù hợp | Kết luận |
| --- | --- | --- |
| localStorage | Thiết lập ít dữ liệu | Đồng bộ main thread, thiếu transaction; không dùng cho production exam. |
| IndexedDB | Delta offline và snapshot client | Có transaction, phân vùng actor/session, phục hồi F5. |
| PostgreSQL | Nguồn authoritative | Revision/locks, kết quả và deadline. |
| Hybrid | IndexedDB + snapshot server | Chọn. UI phân biệt “Đã lưu trên thiết bị”, “Đang đồng bộ”, “Đã đồng bộ” và “Có đáp án chưa kịp đồng bộ”. |

Server tạo UTC `started_at/deadline_at` và trả serverNow mỗi lần lấy session/ACK. Client ưu tiên `performance.now()` cộng offset tới server, 1s tick là hiển thị. Re-anchor khi visibility/network đổi, trước khi sửa sau sleep và khi refresh. Full 75, Mini theo preset, timed Practice 1–120 phút là ngưỡng đề xuất; cảnh báo lần lượt 5/3/1 phút hoặc lúc bắt đầu nếu ít hơn. Untimed pause cộng thời lượng vào accrued counter; paused khóa chỉnh đáp án. Không thay deadline theo giờ thiết bị.

```mermaid
sequenceDiagram
 participant C as Client
 participant I as IndexedDB
 participant D as Session transaction
 C->>I: Append actor/session delta
 C->>D: Batch baseRevision + idempotency key
 D->>D: FOR UPDATE, đọc clock_timestamp và so với deadline
 alt Trong hạn và revision đúng
  D->>D: Ghi batch nguyên tử, tăng revision và ACK
  D-->>C: acceptedAt + revision + serverNow
  C->>I: Xóa delta đã ACK
 else Hết hạn hoặc xung đột
  D-->>C: SESSION_EXPIRED hoặc REVISION_CONFLICT
  C->>I: Giữ delta chưa đồng bộ, báo trạng thái rõ
 end
```

Debounce 1.5s khi ngừng thao tác, tối đa một batch mỗi 10s lúc người dùng thay đổi liên tục; ưu tiên flush khi rời câu cuối, blur và trước nộp, request trước chưa ACK thì không xếp song song. Batch chứa desired option (null để xóa), desired flag và cursor. Retry exponential jitter, từ 1s tới 30s, giữ key khi cùng payload. Tra idempotency và so hash trước check revision/deadline cho batch đã ACK mất, trả ACK cũ, không ghi lại. Revision mismatch nhận snapshot mới; chỉ rebase từng delta không xung đột với server kể từ base, xung đột cùng field giữ pending và yêu cầu chọn khi còn hạn. Không retry ghi khi locked/403.

Dùng Web Locks theo actor/session, BroadcastChannel báo tab phụ chỉ đọc; nếu browser thiếu lock dùng takeover có xác nhận và dự phòng server revision. Logout/xoay tài khoản hủy writer, clear IndexedDB namespace của subject cũ và không tự replay dưới cookie mới. Guest quyền từ token ngẫu nhiên HttpOnly đã lưu hash, phạm vi một browser, thời hạn đề xuất 30 ngày.

Khi timed offline quá hạn: UI khóa cục bộ ngay và chờ server; request write không hợp lệ sau deadline. Worker thường quét phiên hết hạn, GET session/submission có thể reconcile nếu worker trễ. Snapshot khóa với timestamp deadline, giữ toàn bộ batch server đã nhận hợp lệ theo thời điểm kiểm sau khóa hàng. Submit tay trước hạn chưa flush có thể đưa batch pending vào cùng transaction. Worker trễ không đổi giá trị deadline, thời điểm khóa logic hay tập đáp án tính điểm. Nếu nộp chính xác lúc hết hạn, deadline thắng.
