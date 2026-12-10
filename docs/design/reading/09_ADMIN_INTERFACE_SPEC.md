# 09 — Quản trị Reading

Dashboard ghi tổng bộ/đề/câu, Draft/Ready/lỗi và kết quả xuất bản mô phỏng gần nhất. Test Editor tạo bản nháp với tên bộ/đề. Question Editor chọn Part. Part 5 dùng câu độc lập. Part 6 dùng chung một văn bản với marker và bốn câu. Part 7 dùng 1–3 văn bản theo thứ tự, có bảng, mã nhóm và địa chỉ evidence. Giữ input phương án/key/giải thích/dịch sau khi lưu câu vào draft. Ghi đè cùng số câu chỉ trong Draft. Phiên bản sản phẩm với clone/Archive, quyền Admin, media upload và audit thuộc 05R/12R.

**Import wizard.** Chọn Excel hoặc JSON → nạp mẫu hoặc tệp → xác nhận ánh xạ preset và tham chiếu ảnh → dry-run → lỗi/cảnh báo → xem trước → lưu Draft. JSON đọc bằng File API. Excel mô phỏng nạp gói đại diện khi chọn tệp; không cần trình phân tích bảng tính để duyệt UI.

Validation chặn thiếu câu/phương án/key, sai Part/ordinal, ID trùng, sai nhóm, thiếu passage/marker/bảng lỗi và ảnh bắt buộc chưa được ghi trong manifest. Thiếu dịch hoặc lời giải là cảnh báo. Bản Ready phải đúng revision mới được publish. Publish chuyển draft vào kho trên cùng thiết bị; bài mới dạng tập câu mẫu, không cấp cấu hình Full 100 vị trí hay Mini cho tệp nhập. [Admin Dashboard](../../../design/reading-screenshots/11-admin-dashboard.png) · [Import lỗi](../../../design/reading-screenshots/13-import-blocked.png).
