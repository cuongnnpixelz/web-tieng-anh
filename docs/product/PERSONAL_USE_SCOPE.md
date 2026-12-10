# TOEIC Reading cá nhân

CR-04 phê duyệt truy cập trực tiếp cho một người dùng trên một máy. Trang chủ mở Dashboard cá nhân. Người dùng làm bài, chữa đề và quản lý ngân hàng đề trong cùng hồ sơ.

- Phạm vi gồm Reading Part 5–7, Full Reading 100 câu/75 phút, Practice, Mini, lịch sử, thống kê và sổ ôn. Nội dung và media được nhập qua trình soạn, Excel hoặc JSON. Phiên thi giữ nguyên phiên bản đã ghim.
- Máy chủ lấy một Actor ID ổn định từ schema Reading. Khi nâng cấp, hồ sơ cũ được giữ nguyên Actor ID. Mục tiêu, phiên làm dở, kết quả, đề đã xuất bản và sổ ôn tiếp tục dùng các quan hệ hiện có.
- Website và các dịch vụ chạy local. Website bind loopback, kiểm tra Host, Origin và CSRF. PostgreSQL dùng các role riêng cho phòng thi, quản lý đề và worker. Ảnh nằm trong thư mục local riêng hoặc bucket Supabase Storage riêng.
- CR-04 thay yêu cầu tài khoản Owner của CR-03. Listening và triển khai ra Internet nằm ngoài phạm vi. [Hướng dẫn vận hành](../../START_HERE.md) · [Quản lý đề](../user-guide/CONTENT_MANAGEMENT_GUIDE_VI.md).
