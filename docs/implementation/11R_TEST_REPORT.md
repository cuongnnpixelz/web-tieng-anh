# TASK 11R — Kiểm thử và nghiệm thu

## Kết quả

- **54 ca Vitest đạt** trên Windows và PostgreSQL 17.7 native, gồm migration, kiểm thử HTTP và các ca quyền sở hữu.
- Fixture chấm thật Full Reading 100 câu và Practice 20 câu cho 2 lượt, 120 câu, 113 đã trả lời, 93 đúng, 20 sai và 7 bỏ trống. Độ chính xác có trọng số là **77,5%**. Trung bình theo lượt là **76,5%**. Ca riêng xác minh Practice đạt 75% và chỉ có Part 5. Người dùng chưa thi nhận accuracy rỗng.
- Kiểm lịch sử theo mode/Part, phân tách wrong retry, lấy mốc ngày theo Asia/Ho_Chi_Minh, tránh đếm đôi bookmark, quyền sửa note và trạng thái học, số lần sai, luồng ôn lại có manifest riêng và điểm gốc giữ nguyên.
- Bộ test Chromium dùng dịch vụ Auth thử nghiệm trên loopback và PostgreSQL thật. Gói DEMO đi qua use case import, validate, publish và qua kho đề, làm/nộp/chấm, Review, Dashboard, History, Analytics và Wrong Answer Practice. Kiểm mục tiêu hồ sơ, hai tài khoản, lưu/bỏ lưu câu, từ vựng, ghi chú và viewport 360 px.
- Hồi quy Chromium kiểm 8 ca Guest cho kho đề, phiên làm, khôi phục, nộp, chấm và Review, cùng 2 ca smoke. Ca lấy một đề đã xuất bản từ kho chạy lại với nhiều fixture cùng tồn tại.
- App role bị từ chối SELECT trực tiếp các bảng bookmark và sổ sai. Truy vấn trái actor trả rỗng hoặc 404 theo loại operation. Kiểm manifest phiên luyện lại không có đáp án, trường giải thích hay từ vựng. Ghi chú được xử lý như văn bản, renderer tránh HTML tùy ý.
- Next.js production build, typecheck và lint đạt. Đã quét 21 client asset cho dấu nhận diện dữ liệu chỉ dùng phía máy chủ.

## Đo hiệu năng

PostgreSQL 17.7 trên loopback, 30 lần gọi mỗi projection dưới runtime role. Dữ liệu benchmark là các hàng kết quả thử nghiệm trong database riêng, có Part Result và ngày phân bố trong 90 ngày. Mẫu đo không có sổ câu sai lớn. Ca 1.000 lượt giữ trang lịch sử tối đa 20 bản ghi, truy vấn lấy thêm một dòng để xác định trang kế tiếp.

| Lượt của tài khoản | Analytics p95 | Lịch sử p95 |
| ---: | ---: | ---: |
| 0 | 6,75 ms | 4,56 ms |
| 10 | 7,28 ms | 5,40 ms |
| 100 | 8,93 ms | 6,25 ms |
| 1.000 | 21,50 ms | 11,50 ms |

`EXPLAIN (ANALYZE, BUFFERS)` cho truy vấn 20 kết quả theo actor và thời điểm hoàn thành dùng Index Only Scan trên `result_history`, thực thi 0,085 ms. Số đo trên là độ trễ local cho tải tuần tự. Ca tải đồng thời và mạng thiết bị thật thuộc vòng kiểm hạ tầng.

## Ảnh Chromium

- [Dashboard](../../artifacts/11R/screenshots/01-dashboard.png) · [Lịch sử](../../artifacts/11R/screenshots/02-history.png) · [Thống kê](../../artifacts/11R/screenshots/03-analytics.png)
- [Sổ từ vựng](../../artifacts/11R/screenshots/04-vocabulary.png) · [Sổ câu sai trên mobile](../../artifacts/11R/screenshots/05-wrong-answers-mobile.png)
- [Biểu đồ độ chính xác theo ngày](../../artifacts/11R/screenshots/06-accuracy-trend.png)

## Nghiệm thu còn chờ

Supabase CLI báo máy chưa có Docker hoặc Podman trên PATH. Bộ E2E với Supabase Auth/Storage thật chưa chạy. Ca thử nghiệm loopback xác minh luồng ứng dụng và PostgreSQL. Khi có môi trường Supabase local đầy đủ, chạy suite `test:e2e:auth` để nghiệm thu đăng nhập, ảnh private, lịch sử và quyền tài khoản. TASK 12R chờ chỉ thị PO.
