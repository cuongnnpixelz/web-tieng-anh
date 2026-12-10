# TOEIC Practice cá nhân

TOEIC Practice là ứng dụng Reading Part 5–7 cho một người dùng trên máy cá nhân. Trang chủ mở thẳng Dashboard. Full Reading gồm 100 câu trong 75 phút. Practice và Mini Reading dùng nội dung từ ngân hàng đề có phiên bản. [Phạm vi cá nhân](docs/product/PERSONAL_USE_SCOPE.md) · [Tiến độ](docs/07_PROJECT_PROGRESS.md) · [Nhật ký quyết định](docs/08_DECISION_LOG.md)

## Chạy local trên Windows

Dùng Node.js 24, npm 11 và PostgreSQL local. Chạy `setup.bat` để cài dependency và tạo bản build. Cấu hình PostgreSQL và thư mục ảnh một lần theo [START_HERE.md](START_HERE.md). Sau đó chạy `start.bat` để mở Dashboard. Có thể dùng PostgreSQL native hoặc Supabase local. Supabase Storage là tùy chọn khi dùng bucket riêng.

Ứng dụng bind vào loopback. Dùng địa chỉ chính xác của `APP_ORIGIN` trong trình duyệt. Trong môi trường phát triển, `npm.cmd run dev` bind `127.0.0.1` theo mặc định. Launcher quản lý website và worker đã cấu hình. `health-check.bat` kiểm tra sẵn sàng và `stop.bat` dừng các process đó.

## Nhập đề và sao lưu

- Mở **Quản lý ngân hàng đề** để soạn, nhập, validate, xem trước và publish. [Hướng dẫn tiếng Việt](docs/user-guide/CONTENT_MANAGEMENT_GUIDE_VI.md)
- Mẫu tải từ giao diện hoặc từ thư mục `templates`. [Part 5](templates/part5.xlsx) · [Part 6](templates/part6.xlsx) · [Part 7](templates/part7.xlsx) · [Full Reading](templates/full-reading.xlsx) · [JSON DEMO](templates/reading-import-example.json)
- Xuất JSON theo phiên bản. Dùng sao lưu hệ thống khi cần bảo toàn lịch sử, điểm, sổ ôn và thư mục ảnh. [Sao lưu và restore thử](docs/user-guide/BACKUP_RESTORE_GUIDE_VI.md)

## Kiểm thử

- Chạy `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd run test:bundle` và `npm.cmd run test:e2e`.
- Với PostgreSQL native, đặt `E2E_CONTENT_PG_OWNER_URL` cho instance thử riêng. Đặt thêm `E2E_12R_BENCHMARK=1` để chạy benchmark 100–10.000 câu.
- Với Chromium và PostgreSQL loopback, đặt `E2E_LEARNING_NATIVE=1`, các biến `READING_07R_OWNER_URL`, `READING_07R_DATABASE_APP_URL`, `READING_07R_CSRF`, `DATABASE_AUTHOR_URL` và một thư mục ảnh thử riêng `E2E_OWNER_MEDIA_DIR`. Các URL phải trỏ đến cùng một database thử đã áp dụng migration. Chạy `npm.cmd run test:e2e:owner` sau khi build. Dùng `DATABASE_WORKER_URL` với login riêng để kiểm cả worker.
- `npm.cmd run test:e2e:reading` chạy các ca học tập, quản lý ngân hàng đề và hồi quy Reading. Với kịch bản kho trống 13R, tạo database thử mới từ migration, đặt `E2E_13R_EMPTY=1` cùng các biến loopback rồi chạy `npm.cmd run test:e2e:audit`. Kịch bản yêu cầu tên database dạng `reading_13r_<chuỗi hex>` để tránh ghi vào kho đang sử dụng. [Báo cáo kiểm thử 13R](docs/implementation/13R_FINAL_TEST_REPORT.md)

[Kiến trúc 05R](docs/architecture/23_ARCHITECTURE_ACCEPTANCE_REPORT.md) · [Lộ trình Reading](docs/product/READING_IMPLEMENTATION_ROADMAP.md) · [Bàn giao 12R](docs/implementation/12R_IMPLEMENTATION_REPORT.md) · [Kiểm thử 12R](docs/implementation/12R_TEST_REPORT.md)
