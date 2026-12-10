# 09 — Vòng đời Test Version

Draft chỉnh được và có revision tăng đơn điệu. Validate ghi report ghim revision. Validating → Ready khi không có lỗi chặn; edit sau Ready đưa về Draft và tăng revision. Publish khóa hàng `tests` trước, kiểm version và report cùng revision, asset được chấp nhận, chuyển bản Published trước đó thành Archived rồi Publish bản mới trong cùng transaction. Một partial unique index cấm hai bản Published. Không publish tự động sau import.

```mermaid
sequenceDiagram
  participant A as Admin
  participant V as Publish use case
  participant DB as PostgreSQL
  participant E as Exam session
  E->>DB: Snapshot v1 và danh sách câu
  A->>V: Publish v2, revision, idempotency key
  V->>DB: Khóa test, kiểm report, archive v1 và publish v2
  DB-->>V: v2 Published
  E->>DB: Resume / submit pinned v1
  DB-->>E: DTO và kết quả theo v1
```

Tạo phiên cùng thứ tự khóa trên test, đọc version Published và ghi `session_questions` trong transaction; request với version cũ trả `VERSION_CHANGED` và đưa UI quay về chi tiết. Lượt đã tạo dùng v1 kể cả Archived. Archive chặn phiên mới từ kho. Khi cần sửa key sai, tạo bản mới, ghi lý do và thông báo phù hợp. Kết quả cũ không tự thay đổi; mọi cơ chế chấm lại là một đề nghị vận hành riêng với phê duyệt, giải thích và mẫu báo cáo trước/sau. Không cập nhật đè conversion đã duyệt. Chọn version bảng lúc khóa nộp (khi job timeout trễ, chọn theo `locked_at=deadline_at`), kiểm hợp lệ và ghim vào submission để retry ổn định. Bảng và media đã dùng vẫn được giữ.
