# Bàn giao vận hành Windows

CR-04 chuyển TOEIC Practice sang truy cập trực tiếp trên loopback. `start.bat` mở Dashboard cá nhân sau khi kiểm tra PostgreSQL, hồ sơ, kho đề và API. `health-check.bat` kiểm lại khi đang chạy. `stop.bat` dừng website và worker. Launcher khởi động Supabase local khi cần với cấu hình cổng mặc định, hoặc dùng PostgreSQL native đã chạy.

Dùng `setup.bat` để tạo bản build mới. Khi nâng cấp database đang dùng, sao lưu trước khi áp migration và giữ `APP_ORIGIN` cũ để trình duyệt mở lại bản nháp IndexedDB theo đúng origin. Hồ sơ cũ giữ cùng Actor ID và database. Kho mới khởi động trống.

Đã kiểm bằng PostgreSQL native 17 và Chromium trên Windows. Đã chạy launcher với database trống, kiểm tra loopback, dừng và mở lại. Đã sao lưu database kiểm thử có đề và ảnh, khôi phục vào database mới và so sánh dữ liệu.

- [Các bước khởi động](../../START_HERE.md)
- [Quản lý đề](../user-guide/CONTENT_MANAGEMENT_GUIDE_VI.md)
- [Sao lưu và khôi phục](../user-guide/BACKUP_RESTORE_GUIDE_VI.md)
- [Báo cáo CR-04 và kết quả kiểm thử](CR04_REMOVE_AUTHENTICATION_REPORT.md)
