# Bắt đầu dùng TOEIC Practice

## Cài lần đầu trên Windows

1. Cài Node.js 24 và npm 11, rồi chạy `setup.bat`. Script cài dependency theo lockfile, tạo bản build và tạo `.env.local` với secret CSRF nếu file chưa tồn tại.
2. Chuẩn bị PostgreSQL chỉ mở trên loopback. Có thể dùng PostgreSQL native đang chạy hoặc chạy `npm.cmd run db:start` với runtime container đã giới hạn cổng dịch vụ trên máy local. Với database Supabase đã có dữ liệu, [sao lưu](docs/user-guide/BACKUP_RESTORE_GUIDE_VI.md) trước, sau đó chạy `npm.cmd exec --yes --package=supabase@3.5.0 -- supabase migration up`. Với PostgreSQL native, áp dụng theo thứ tự các file còn thiếu trong `supabase/migrations`.
3. Điền `DATABASE_APP_URL` và `DATABASE_AUTHOR_URL` của cùng database vào `.env.local`. Chọn `READING_MEDIA_DIR` tuyệt đối ngoài repo hoặc cấu hình bucket Supabase Storage riêng. Khi cần xử lý phiên hết giờ lúc trình duyệt đã đóng, điền thêm `DATABASE_WORKER_URL`. [Thiết lập các quyền PostgreSQL](docs/user-guide/CONTENT_MANAGEMENT_GUIDE_VI.md)
4. Khi nâng cấp, giữ nguyên database và địa chỉ `APP_ORIGIN` để trình duyệt tiếp tục truy cập bản nháp IndexedDB cũ. Nếu database có nhiều hồ sơ cũ, giữ `OWNER_AUTH_USER_ID` hiện có hoặc điền UUID cũ vào `LEGACY_OWNER_AUTH_USER_ID` trước lần mở đầu tiên. Đây là chỉ dấu liên kết dữ liệu dành cho lần nâng cấp. Với database mới, để biến này trống. Dashboard tự tạo hồ sơ một lần.

## Mở website và thêm đề

1. Chạy `start.bat`. Trình duyệt mở khi website sẵn sàng tại `http://127.0.0.1:3000` theo cấu hình mặc định. Chạy `health-check.bat` để kiểm website, hồ sơ, quản lý đề và kết nối PostgreSQL.
2. Mở **Quản lý ngân hàng đề** → tạo bộ đề → tải mẫu trong **Nhập gói Reading** → tải lên tệp Excel hoặc JSON đã điền. Có thể tạo đề trực tiếp bằng trình soạn.
3. Điền đáp án, lời giải và bản dịch. Chọn câu rồi bôi đen nội dung để tạo dẫn chứng. Chọn **Kiểm tra để lưu bản nháp → Lưu bản nháp → Xác thực bản nháp → Xem trước phiên bản → Xuất bản**.
4. Mở **Kho đề Reading**, chọn Full Reading hoặc Practice và bắt đầu. Chờ **Đã lưu vào máy chủ** trước khi rời bài. Sau khi nộp, mở **Chữa câu sai** hoặc truy cập **Lịch sử** để xem kết quả.

Kho có thể khởi động trống. Các hàng DEMO trong mẫu chỉ để học cấu trúc. Dùng nội dung của bạn cho kho chính và chạy thử DEMO trên database riêng để số liệu học tập giữ đúng phạm vi.

[Part 5](templates/part5.xlsx) · [Part 6](templates/part6.xlsx) · [Part 7](templates/part7.xlsx) · [Full Reading](templates/full-reading.xlsx) · [JSON](templates/reading-import-example.json) · [JSON Schema](contracts/reading-import.schema.json)

## Sao lưu, khôi phục và dừng

- Cấu hình kết nối backup loopback và đường dẫn công cụ PostgreSQL theo hướng dẫn, sau đó chạy `backup.bat "D:\TOEIC-BACKUPS\reading-2026-12-10"`. Thư mục đích phải mới. [Sao lưu và khôi phục](docs/user-guide/BACKUP_RESTORE_GUIDE_VI.md)
- Để kiểm bản sao, chạy `npm.cmd run backup:local -- restore-test "<thư-mục-bản-sao>"` với các biến restore trong hướng dẫn. Script tạo database thử mới.
- Chạy `stop.bat` để dừng website và worker do bộ lệnh mở. Dùng `stop.bat -StopDatabase` khi muốn dừng thêm stack Supabase của dự án và giữ dữ liệu.

| Khi gặp lỗi | Cách xử lý |
| --- | --- |
| PostgreSQL chưa chạy | Mở PostgreSQL native hoặc runtime container, rồi chạy lại `start.bat`. |
| Hồ sơ chưa sẵn sàng sau nâng cấp | Kiểm tra migration và DSN. Nếu có nhiều Owner cũ, đối chiếu UUID đã dùng trong cấu hình cũ. |
| Cổng website đang bận | Kiểm tra chương trình sử dụng cổng hoặc đổi `APP_ORIGIN` sang cổng loopback khác. |
| Đã mở website rồi | Chạy `health-check.bat` hoặc dừng bằng `stop.bat`. |

[Trạng thái bàn giao và kiểm thử](docs/implementation/FINAL_HANDOVER_REPORT.md)
