# TASK 07R — Kiểm thử và hiệu năng

**Kết quả:** Build, typecheck và lint pass. Vitest có 38 test pass. Playwright có 2 smoke test và 2 ca Reading end-to-end với Guest pass. Bộ quét kiểm 17 client asset.

## Phạm vi kiểm chứng

| Hạng mục | Cách kiểm |
| --- | --- |
| Build, typecheck, lint và bundle | Production build Next.js và bộ quét client asset với dấu hiệu của dữ liệu hạn chế. |
| Unit | Mode policy, cấu trúc manifest/cửa sổ, điều hướng, thay đổi/bỏ đáp án, cờ, tiến độ và renderer text/table/image. |
| PostgreSQL 17.7 local | Chạy đủ migration trên database riêng. Xác minh nhập và xuất bản, tìm đề, ghim version kể cả sau khi archive, deadline, từ chối lựa chọn và câu ngoài manifest, cách ly Learner/Guest và phạm vi media. |
| Chromium Guest | Mở trang chủ, lọc kho đề, cấu hình Full/Practice/Mini, chọn/bỏ đáp án, cờ, điều hướng Part, reload, và xem navigator 100 câu. Kiểm Desktop 1920×1080, laptop 1366×768, tablet 768×1024, mobile 390×844 và 360×800. |
| Nghiệm thu data-driven | Xuất bản `demo-07r-workshop` vào PostgreSQL qua service 06R.2, sau đó kiểm title xuất hiện và bắt đầu được Practice trong production build. Gói có Part 5, Part 6, Single/Double/Triple Passage và bảng có vùng cuộn. |
| Bảo mật | Browser kiểm network payload, HTML/RSC và browser storage cho các dấu hiệu nội dung hạn chế. Session ID của trình duyệt khác trả 404. Mutation thiếu CSRF trả 403. Kiểm trực tiếp ở PostgreSQL việc Learner không đọc được ngoài chủ phiên và ảnh ngoài phạm vi manifest. |

Đã chuẩn bị test đăng nhập Learner và ảnh private trong suite `test:e2e:auth`. Supabase CLI hiện dừng vì máy chưa có Docker hoặc Podman, nên suite đó chưa chạy. Phạm vi đã đo gồm đồng hồ theo deadline và chặn ghi khi hết hạn. Auto Save Engine, tự nộp, nộp bài và Scoring thuộc các task sau.

## Hiệu năng

Đo bằng Chromium 159 trên máy Windows Intel Core Ultra 5 125H, với Next.js production build và PostgreSQL local. Mẫu warm gồm 30 lần chọn đáp án và 30 lần chuyển giữa hai câu đã nạp trong cùng nhóm ở viewport 1366×768. Độ trễ tương tác đo từ sự kiện đến cập nhật trạng thái hiển thị. Budget lấy từ kiến trúc 05R.

| Hạng mục | Đo được | Budget |
| --- | ---: | ---: |
| p95 chọn đáp án đã nạp | 2,5 ms | ≤100 ms |
| p95 chuyển câu đã nạp | 20,4 ms | ≤250 ms |
| Manifest nén gzip | 3.680 byte | ≤35 KiB |
| Response cửa sổ nội dung lớn nhất, nén gzip, chưa tính ảnh | 714 byte | ≤80 KiB |
| JavaScript tải ban đầu của phòng thi, nén gzip | 147.186 byte | ≤180 KiB |

Một lượt mở câu đầu mất 657 ms khi tắt cache và giả lập tải xuống 10 Mbps, tải lên 2 Mbps, RTT 100 ms. Đây là một mẫu cold. [Số đo và điều kiện đo](../../artifacts/07R/performance.json)

## Ảnh kiểm thử

[Kho đề desktop](../../artifacts/07R/screenshots/02-library-1366.png) · [Part 5](../../artifacts/07R/screenshots/04-part5-1366.png) · [Part 6](../../artifacts/07R/screenshots/05-part6-1366.png) · [Part 7 desktop](../../artifacts/07R/screenshots/08-part7-triple-1366x768.png) · [Part 7 mobile](../../artifacts/07R/screenshots/08-part7-triple-360x800.png) · [Navigator Full Reading](../../artifacts/07R/screenshots/11-full-navigator-390.png)
