# CR-04 — Truy cập trực tiếp

Trang `/` hiển thị Dashboard cá nhân. Kho đề, phòng thi, chữa đề, sổ ôn, mục tiêu và quản lý ngân hàng đề truy cập trực tiếp. Cài đặt cá nhân vẫn lưu trên server.

## Mã nguồn và dữ liệu

- Đã bỏ trang đăng nhập, đăng ký, đăng xuất, callback, API xác thực, điều hướng Auth, refresh phiên và `@supabase/ssr`. Giữ Supabase client phía server để dùng Storage riêng khi cấu hình. Trình duyệt chỉ giữ cookie CSRF đã ký và bản nháp IndexedDB cho phòng thi.
- API học tập, hồ sơ, quản lý đề và cơ chế khôi phục phiên dùng chung một Actor ID. PostgreSQL lưu liên kết này ở `reading.personal_workspace`. Lần đầu, migration cho phép máy chủ liên kết UUID Owner cũ đã cấu hình, chọn hồ sơ cũ phù hợp nếu xác định được duy nhất, hoặc khởi tạo hồ sơ cho database mới. Khi có nhiều ứng viên, hệ thống yêu cầu chỉ dấu từ cấu hình cũ trước khi liên kết. Khóa giao dịch và ràng buộc singleton chặn khởi tạo trùng.
- Migration `20261210130000_direct_personal_access.sql` bổ sung liên kết, cập nhật cách chọn actor và thêm policy cho hồ sơ. Giữ khóa ngoại, ID actor, các phiên bản, dữ liệu học tập và migration lịch sử. Các API giữ quyền PostgreSQL riêng cho phòng thi, biên soạn và worker. Payload làm bài đi qua các hàm SQL chiếu dữ liệu an toàn hiện có.
- Launcher kiểm tra kết nối local, role, migration, hồ sơ và dashboard. Website kiểm tra Host, Origin và token CSRF. Windows health check kiểm tra cổng dịch vụ đang lắng nghe trên loopback. Với Supabase Storage, health check yêu cầu bucket riêng.

## Kiểm thử thực hiện trực tiếp

| Phạm vi | Kết quả |
| --- | --- |
| Build, typecheck, lint và kiểm tra bundle | Pass. Bundle được quét dấu hiệu cấu hình, SQL server và nội dung đáp án. |
| Unit và integration PostgreSQL | 61 pass. Bỏ qua benchmark 100–10.000 câu ngoài hồi quy chức năng. Ca nâng cấp áp migration lên database có nội dung, phiên, lịch sử và hồ sơ. Mã băm 10 bảng khớp trước và sau. Cùng Actor ID truy cập lại phiên đang làm và lịch sử. |
| Chromium Desktop và mobile | Pass 2 ca. Kiểm tra Dashboard mở trực tiếp, các route Auth trả 404 và Host, Origin ngoài cấu hình bị từ chối. |
| Chromium từ kho trống | Pass. Dashboard mở trực tiếp. Ca luồng đầy đủ tải mẫu XLSX, nhập nội dung DEMO, kiểm tra ảnh, xuất bản, tự lưu, reload, nộp và chữa Full Reading. JSON kèm ảnh nhập lại thành V2. Kết quả cũ vẫn ghim V1. |
| Chromium học tập và quản lý | Pass 4 ca. Có lưu từ vựng, ôn câu sai, lịch sử, thống kê, lưu mục tiêu, soạn đề trên mobile và xử lý phiên Full Reading hết giờ. |
| Chromium Reading Engine | Đã xác minh 8/8 ca qua lượt chính và lần chạy lại ca năm viewport sau khi sửa kiểm thử cho tiêu đề Dashboard mới. Có tự lưu và xung đột tab, khôi phục, Practice có giờ và không giờ, Mini, Full Reading, chống lộ đáp án, nộp lặp, chữa Part 5–7 và worker chấm phiên hết hạn. |
| Windows launcher | Pass với PostgreSQL native. `start.bat -NoBrowser`, `health-check.bat` và `stop.bat` chạy thành công. Website và PostgreSQL đều bind `127.0.0.1`. Kho rỗng và Actor ID giữ nguyên qua khởi động lại. Trên database có đề, đáp án đã xác nhận, revision và phiên bản của một bài đang làm đều khôi phục sau restart toàn bộ website. |
| Backup và restore | Pass. Khôi phục vào database thử mới. Mã băm 12 bảng khớp, gồm hồ sơ cá nhân, phiên, kết quả và media. Ảnh được kiểm SHA-256. |

## Điều kiện vận hành

Database đang sử dụng cần sao lưu và áp migration trước lần khởi động CR-04. Máy thử chưa có cấu hình PostgreSQL vận hành trong `.env.local`. Hồi quy sử dụng database và thư mục ảnh riêng, với dữ liệu DEMO chỉ trong môi trường thử. Luồng Docker/Podman và bucket Supabase Storage thật chưa được chạy trên máy này. [Bắt đầu sử dụng](../../START_HERE.md)
