# Bàn giao CR-03 và TASK 12R

## Phạm vi đã triển khai

- Một tài khoản Owner dùng chung cho học tập và soạn đề. Server đối chiếu UUID do Supabase Auth xác minh với `OWNER_AUTH_USER_ID` trước khi cấp quyền. Tài khoản hiện tại có thể dùng lại với cùng UUID và actor. Cấu hình Supabase local tắt đăng ký và API đăng ký của ứng dụng trả 403.
- Trang gốc chuyển Owner đã đăng nhập vào Tổng quan. Tổng quan hiển thị dữ liệu học tập và các liên kết đến luyện tập, lịch sử, sổ ôn và Quản lý ngân hàng đề.
- Trình soạn đề hỗ trợ câu Part 5–7, nhóm, đoạn đơn/kép/ba, văn bản, bảng, ảnh, chỗ trống, bản dịch, lời giải, giải thích phương án và từ vựng. Có thể bôi đen văn bản để tạo dẫn chứng theo Unicode NFC. Nếu sửa khối văn bản, hệ thống yêu cầu chọn lại dẫn chứng liên quan.
- Excel và JSON dùng chung pipeline kiểm tra, bản nháp và phiên bản của TASK 06R.2. Bốn mẫu XLSX và mẫu JSON DEMO có thể tải từ ứng dụng. Phiên bản hỗ trợ xem trước, xuất bản, tạo bản nháp mới, nhân bản, lưu trữ và xuất JSON kèm ảnh.
- Owner có thể nhập bảng quy đổi Reading và ghi chú câu cần sửa từ Review. Bảng quy đổi và nội dung đã ghim tiếp tục phục vụ bài thi tương ứng. Score hiển thị kết quả thô khi thiếu bảng hợp lệ.
- Ảnh dùng bucket riêng hoặc thư mục cục bộ ngoài workspace. Ảnh đã tham chiếu được bảo vệ. Quy trình sao lưu dùng snapshot PostgreSQL và SHA-256 cho database Reading cùng ảnh. Restore thử tạo database riêng.

## Vận hành

Next.js, TypeScript, PostgreSQL, Supabase và modular monolith tiếp tục được sử dụng. Bộ xử lý hết giờ hiện tại giữ nguyên vai trò. Trình soạn dùng các trường nhập và renderer hiện có. Hai thư viện nhỏ đọc XLSX và tiền kiểm ZIP. Migration 12R bổ sung quyền và thao tác quản lý cá nhân. Migration được chạy trên database thử, database đang sử dụng được giữ nguyên.

- [Thiết lập local và mẫu đề](../../README.md)
- [Phạm vi Personal Use Only](../product/PERSONAL_USE_SCOPE.md)
- [Hướng dẫn quản lý ngân hàng đề](../user-guide/CONTENT_MANAGEMENT_GUIDE_VI.md)
- [Hướng dẫn sao lưu và restore](../user-guide/BACKUP_RESTORE_GUIDE_VI.md)
- [Báo cáo kiểm thử 12R](12R_TEST_REPORT.md)

## Nghiệm thu

Zero-code onboarding đã chạy bằng một gói Excel DEMO trên Chromium, PostgreSQL native, ảnh local và dịch vụ Auth thử nghiệm. Cần runtime Docker hoặc Podman cho lượt xác minh riêng với Supabase Auth và Storage thật. TASK 13R chờ chỉ thị của Product Owner.
