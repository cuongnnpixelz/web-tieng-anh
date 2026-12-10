# Sao lưu và khôi phục local

**Xuất JSON kèm ảnh** dùng để chuyển một đề và nội dung tương ứng. **Sao lưu hệ thống** dùng để giữ cả database, phiên làm bài, kết quả, sổ ôn, hồ sơ và ảnh.

## Sao lưu

1. Dùng `pg_dump` và `pg_restore` phù hợp với phiên bản PostgreSQL. Cấu hình `READING_POSTGRES_BIN` nếu các chương trình chưa nằm trên PATH.
2. Đặt `READING_BACKUP_DATABASE_URL` cho kết nối quản trị PostgreSQL **loopback**. Nếu dùng filesystem, đặt `READING_MEDIA_DIR` là thư mục ảnh thật bên ngoài repo. Nếu dùng Supabase Storage, trước tiên sao chép đầy đủ object của bucket riêng sang thư mục mirror với tên object gốc.
3. Chọn một thư mục đích mới ngoài workspace. Chạy `npm.cmd run backup:local -- backup "<thư-mục-mới>"`. Script chụp snapshot schema `reading`, xuất archive và xác minh ảnh qua SHA-256. Manifest là dấu hiệu bản sao lưu đã ghi đầy đủ.
4. Cất bản sao trong vùng lưu trữ riêng có quyền truy cập hạn chế. Giữ riêng cấu hình môi trường và thông tin kết nối PostgreSQL. Schema Reading chứa hồ sơ cá nhân và liên kết Actor ID. Bản sao chứa đáp án và dữ liệu học tập.

Trên Windows, có thể gọi `backup.bat "D:\TOEIC-BACKUPS\reading-2026-12-10"`. Lệnh đọc biến tiến trình và `.env.local` nếu có. Đặt `READING_BACKUP_DATABASE_URL` bằng login quản trị local riêng cho sao lưu. Khi chạy restore trực tiếp bằng npm, đặt các biến backup và restore ngay trong cửa sổ PowerShell.

Để sao lưu định kỳ, dùng thư mục mới có ngày trong tên, ví dụ `D:\TOEIC-BACKUPS\reading-2026-12-10`. Chạy lại sau những lần nhập hoặc sửa đề quan trọng. Với vault ảnh local, tạm dừng thao tác sửa hoặc xóa ảnh trong lúc sao lưu để file vật lý sẵn sàng cho snapshot. Thỉnh thoảng thực hiện đủ bước restore thử để xác nhận bản sao gần nhất dùng được.

## Thử khôi phục

1. Giữ kết nối tới cùng PostgreSQL local hoặc một instance thử có các role runtime tương ứng. Đặt `READING_RESTORE_MEDIA_DIR` thành thư mục mới nếu bản sao chứa ảnh.
2. Chạy `npm.cmd run backup:local -- restore-test "<thư-mục-bản-sao>"`. Script xác minh toàn bộ checksum, tạo database `reading_restore_…` mới rồi gọi `pg_restore` với chế độ dừng khi lỗi. Nó không nhận database đích do người dùng truyền vào.
3. Đối chiếu số đề, phiên bản, kết quả, sổ câu sai, mục từ vựng và ảnh. Nếu chạy thử ứng dụng trên bản sao, dùng môi trường riêng với DSN runtime trỏ đúng database thử. Đối chiếu cả Actor ID và mục tiêu Reading. Nếu dùng Supabase Storage, gắn bucket riêng của môi trường thử.
4. Khi kết thúc, giữ nguyên database đang sử dụng. Chuyển môi trường đang chạy sang một bản khôi phục là thao tác quản trị riêng.
