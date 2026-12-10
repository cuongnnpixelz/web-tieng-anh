# 15 — Admin, Content và Import

Admin dùng projection tìm kiếm theo bộ, test, version. Tạo collection/test, clone Published thành Draft, sửa câu/group/passage có base revision, upload ảnh, key và enrichment. Media là object private/quarantine; người dùng không tự cấp quyền đọc. Editor chỉ có CRUD trên Draft; publish/Archive có permission cụ thể trong Admin và audit. Các lệnh chỉnh nội dung dùng cùng validator khi xác định Ready. Hệ thống giữ asset/version còn tham chiếu.

## Excel, JSON và manifest

Excel v1 nhận đúng các worksheet bên dưới (không bắt buộc các sheet tùy chọn). Header dùng đúng tên canonical; ô chứa danh sách/object dùng JSON literal với size limit, không thực thi công thức. Parse và map sang [JSON Schema chuẩn](../../contracts/reading-import.schema.json); [gói DEMO practice_set](../../templates/reading-import-example.json) đủ ba Part và nhóm Part 7 ba passage. Bản Full Reading 100 câu được seed ở 06R.

| Worksheet | Header v1 | Cách chuẩn hóa |
| --- | --- | --- |
| Tests | title, kind, accessTier, isDemo | Một dòng; schemaVersion=1 từ adapter. Collection/đề đích lấy ở API, không đổi qua sheet. |
| Groups | id, part, order | id duy nhất theo group namespace. |
| Passages | id, groupId, order, kind, title, blocks, translationVi | blocks/translationVi JSON array; translation tùy chọn. |
| Questions | id, part, groupId, ordinal, prompt | groupId rỗng cho Part 5, bắt buộc Part 6–7. |
| Options | questionId, ordinal, body, explanation | Join theo questionId; đúng 4 ordinal không lặp. |
| Answers | questionId, correctOption | Một dòng mỗi câu, integer 1–4. |
| Explanations | questionId, explanation, grammar, translationVi, evidence, vocabulary | Tùy chọn; evidence/vocabulary là JSON array. |
| Media | id, uploadId, sha256 | File ảnh tải riêng, token upload scoped tenant/actor, checksum do server kiểm. |
| MiniPresets | id, label, minutes, questionIds | Tùy chọn, questionIds JSON array, trọn nhóm. |

Số thứ tự section/Part được suy từ taxonomy; đề Full Reading bắt buộc 100 câu, partition 30/16/54 trong thứ tự 5→6→7, Part 6 có 4 nhóm bốn câu, Part 7 gồm 1–3 passage/group và có nhóm đại diện theo DEMO. Practice set cho phép subset nhưng không biến thành Full Test; mỗi Part 6 group vẫn đủ bốn câu. Hạn chế đề xuất: xlsx/json ≤10 MiB, ảnh ≤5 MiB và pixel budget 16 MP, workbook tối đa 20 sheet và 100.000 ô/60 MiB giải nén; chặn macro, external references, file traversal, công thức, URL media tùy ý. Phần parser chạy bounded memory và timeout trong worker; nội dung sau parse còn qua JSON Schema/context checks.

```mermaid
sequenceDiagram
 participant A as Admin
 participant R as Import API
 participant W as Worker
 participant D as PostgreSQL / Storage
 A->>R: Xin signed upload, sau đó upload quarantine
 A->>R: Tạo import job với upload ID và target
 R->>D: Ghi job uploaded
 W->>D: Claim lease, đọc bytes và xác minh
 W->>D: Normalize canonical, validate, lưu issues và fingerprint
 A->>R: Xem preview/error theo dòng/trường
 A->>R: Xác nhận fingerprint, lưu Draft
 R->>D: Kiểm revision/asset, ghi Draft trong một transaction
 A->>R: Validate revision, preview và publish riêng
```

Fingerprint chuẩn hóa JSON theo RFC 8785 sau NFC, sha256 gồm metadata và asset fingerprints; giữ thứ tự các mảng có nghĩa. Lưu map đường dẫn JSON → worksheet/dòng/trường để chỉ chính xác lỗi. Preview chỉ khi không có error; warning không chặn. Hai import cùng payload và target dùng unique fingerprint ở trạng thái draft_saved, phản hồi cùng draft. Nếu cần cập nhật nội dung đã nhập, clone/chỉnh Draft hoặc thay gói; retry không tạo trùng. Nếu base revision thay đổi, trả IMPORT_PREVIEW_STALE và yêu cầu validate lại. Cancel giải phóng quarantine theo TTL; hủy import chưa publish chỉ được qua giao dịch archive control hoặc dọn Draft còn đúng revision nhập, có log và một hành động xác nhận. Bản đã publish dùng luồng versioning, không undo bằng xóa.
