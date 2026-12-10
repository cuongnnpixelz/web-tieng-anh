# TASK 08R — Kiểm thử và hiệu năng

## Kết quả

| Phạm vi | Kết quả quan sát |
| --- | --- |
| Next.js production build, typecheck, lint | PASS |
| Vitest | 44 PASS, gồm unit timer/queue/retry/isolation và integration trên PostgreSQL 17.7 thật. |
| Playwright Chromium | 2 smoke test và 5 ca Guest PASS. Kiểm 10 câu đầu trong Full Reading, flag, chuyển Part, reload, mở lại phiên, IndexedDB offline, retry cùng key, chuyển quyền tab, giải quyết xung đột cùng trường từ hai context, khóa cục bộ bằng fake clock, hết hạn ở server và Practice không giờ. |
| Worker deadline | Chạy một đợt bằng login riêng `reading_session_worker` và khóa 2 phiên quá hạn trong database thử nghiệm. Integration kiểm tranh chấp ghi/worker/GET và đúng một bản ghi chờ nộp. |
| Bảo mật | Quét 18 client asset. Kiểm owner khác bị từ chối, cursor/option ngoài manifest, revision cũ, retry trùng, CSRF, version ghim và payload thi không có đáp án/lời giải. |
| Supabase Auth Learner và đổi tài khoản | Chưa chạy E2E. Supabase CLI local báo thiếu Docker hoặc Podman. Test logout và dọn vùng IndexedDB đã bổ sung vào suite Auth. |

## Số đo

Chromium trên Windows, trình duyệt 1366×768, production build, PostgreSQL native chạy loopback. Các phép đo warm không bóp băng thông.

| Phép đo | Giá trị quan sát | Budget hoặc diễn giải |
| --- | ---: | --- |
| Chọn đáp án trong chuỗi 10 câu Full Reading, p95 | 2,4 ms | Mục tiêu ≤100 ms |
| Đọc lại thay đổi đã commit trong IndexedDB, p95 | 36,1 ms | Đo trong chuỗi 10 câu, tính cả phép đọc xác minh |
| Batch khi trả lời liên tục 10 câu và đánh dấu hai câu | 1 | Revision PostgreSQL tăng đúng 1 lần |
| Payload batch lớn nhất trong ca trên | 383 byte | JSON trước nén |
| Retry của ca Offline → Online | 4 HTTP attempts cho 3 khóa | Một HTTP lần thất bại gửi lại cùng khóa |
| p95 chọn đáp án / chuyển câu, 30 mẫu warm | 1,7 ms / 17,7 ms | Budget 100 ms / 250 ms |
| Manifest / cửa sổ câu lớn nhất / JS khởi tạo | 3.752 / 714 / 152.104 byte gzip | Budget 35 / 80 / 180 KiB |
| JS heap trước/sau chuỗi 10 câu | 6.269.620 / 7.831.976 byte | Một mẫu Chromium, không dùng để kết luận về rò bộ nhớ |

Một lượt cold mở câu đầu mất 695 ms ở Chromium khi tắt cache, tải xuống 10 Mbps, tải lên 2 Mbps, RTT 100 ms. Bộ đếm chạy trong component riêng. Chưa đo React render bằng Profiler hoặc drift dài hạn trên thiết bị thật. Test đơn vị kiểm mốc lệch và clamp khi hết thời gian; test fake clock kiểm UI khóa khi đang offline.

## Tiêu chí còn chờ

Chạy E2E Auth Learner và đổi tài khoản với Supabase local trước khi xác nhận đủ toàn bộ tiêu chí 08R. Phiên timed qua hạn đã có dữ liệu chờ xử lý. Scoring, Review và nút nộp thủ công thuộc task sau. [Bàn giao 08R](08R_IMPLEMENTATION_REPORT.md)
