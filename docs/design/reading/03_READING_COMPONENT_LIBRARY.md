# 03 — Reading Component Library

| Component | Đầu vào và biến thể | Trạng thái / resize |
| --- | --- | --- |
| Shell, logo, breadcrumb, menu | Route, quyền/tài khoản dự kiến; shell công khai, quản trị, focus | Menu chi tiết mở bằng bàn phím; mobile wrap hàng; phòng thi rút gọn navigation. |
| Button, link, input, select | Nhãn, affordance, giá trị/hint, trạng thái; primary/secondary/accent | Default/hover/focus/disabled; input error có nhãn và phản hồi; hành động chính ≥44 px chiều cao. |
| Collection/test card, badge | Collection, test/version/mode/status | Empty/loading/error độc lập với kết quả lọc; card xếp gọn ở mobile. |
| Mode selector, Part selector | Full/Practice/Mini, tập Part, preset và thời lượng | Active, checked, thiếu Part, preset không khả dụng; một cột mobile. |
| Question, radio answer, flag | Câu, bốn phương án, answer index, cờ độc lập | Focus/selected/locked; đúng/sai chỉ trong Review; bàn phím hỗ trợ native radio và phím tắt. |
| Passage panel, doc jump, table | Nhóm, tài liệu có thứ tự, đoạn, bảng, marker; văn bản 1–3 | Cuộn độc lập desktop, nhảy theo tài liệu; xếp dọc mobile, bảng rộng cuộn bên trong. |
| Navigator, progress, timer | 100 vị trí; in-scope, available, answered, current, flag; deadline/elapsed | Chưa trả lời, đã trả lời ✓, cờ, ngoài phạm vi. Modal navigator ở ≤850 px. Cảnh báo gần hạn và timeout. |
| Dialog, toast, notice | Xác nhận nộp, thay phiên, báo lỗi và feedback | Native modal, Escape khi được phép, lỗi/chờ/thành công; toast live region. |
| Result/stat, explanation | Snapshot, điểm thô, aggregates/part, enrichment và evidence | Không có bảng quy đổi, thiếu enrichment, empty bucket; bảng và số liệu kèm nhãn. |
| Admin editor, import wizard, validation | Draft, câu/passage, lựa chọn, key, gói, issue theo trường, revision | Draft/Ready, lỗi chặn/cảnh báo, preview/publish; form xếp dọc trên mobile. |

[Prototype](../../../design/reading-prototype/index.html) chứa các biến thể trực tiếp. Định nghĩa quyền, dữ liệu lỗi và phân trang kho ở [FR](../../product/02_FUNCTIONAL_REQUIREMENTS.md).
