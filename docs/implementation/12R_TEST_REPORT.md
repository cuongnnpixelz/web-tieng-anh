# Kiểm thử CR-03 và TASK 12R

Ngày 10/12/2026. Kiểm thử sử dụng dữ liệu DEMO, PostgreSQL 17 native và Chromium. Luồng có đăng nhập dùng dịch vụ Auth thử nghiệm trên loopback. Migration 12R được áp dụng trên bản sao local dành riêng cho kiểm thử.

| Hạng mục | Kết quả thực tế |
| --- | --- |
| Build, Typecheck, Lint | Thành công. Quét 22 tài nguyên tĩnh phía client để kiểm các dấu hiệu mã dành cho server. |
| Unit và Integration | 61/61 ca qua. Gồm nạp lại bốn mẫu XLSX rồi kiểm tra canonical JSON, phân quyền PostgreSQL, phiên bản, xuất bản, lưu trữ, quy đổi điểm và các hồi quy Reading. |
| Chromium Foundation | 2/2 ca qua. Kiểm giao diện desktop/mobile, đường dẫn đăng nhập, cấu hình thiếu và giới hạn truy cập. |
| Chromium Owner | 4/4 ca qua. Kiểm tài khoản khác bị từ chối, 403 đăng ký công khai, 401 khi khách gọi tài nguyên riêng, tạo và xác thực bản nháp Part 5 ở chiều rộng 390 px, Full Reading 100 câu/75 phút, khôi phục đáp án và cờ, kết quả sau timeout, lịch sử, thống kê và sổ ôn. |
| Zero-code onboarding | Đề DEMO Part 7 tải từ mẫu Excel → chỉnh lời giải, thêm ảnh và dẫn chứng bằng vùng chọn → kiểm tra → lưu nháp → xem trước → xuất bản → vào kho đề → ghi nhận autosave → nộp và chấm → chữa bài → thống kê → luyện lại câu sai. Gói JSON kèm ảnh được nhập lại qua API Owner. Toàn bộ luồng dùng cùng một bản build. |
| Sao lưu và restore thử | Sao lưu schema Reading và ảnh, phục hồi vào database PostgreSQL mới. Số bản ghi gốc và bản phục hồi khớp, gồm 12 phiên bản, 103 đoạn văn, 193 câu, 1.283 phiên, 1.243 kết quả, 1 ghi chú sửa và 17 mục từ vựng. Hai ảnh khớp SHA-256. |
| Supabase Auth/Storage thật | Chưa chạy. Máy thử chưa có runtime Docker hoặc Podman. Ca Chromium dùng Auth thử nghiệm và thư mục ảnh local. |

## Đo ngân hàng đề synthetic

Tạo đề Full Reading DEMO 100 câu bằng pipeline staging, kiểm tra và xuất bản. Thời gian xuất bản là tổng thời gian cho số đề thêm ở mỗi mốc. P95 catalog lấy từ 30 truy vấn tuần tự trên kết nối PostgreSQL thử, lấy tối đa 12 mục mỗi trang.

| Tổng số câu đã xuất bản | Thêm ở mốc này | Thời gian thêm | P95 catalog |
| ---: | ---: | ---: | ---: |
| 100 | 1 đề | 0,56 giây | 2,08 ms |
| 1.000 | 9 đề | 5,09 giây | 2,66 ms |
| 10.000 | 90 đề | 46,13 giây | 3,18 ms |

Các số đo áp dụng cho truy vấn catalog local tuần tự trên tập synthetic. Luồng Chromium kiểm riêng ảnh, dữ liệu ghim và các trang người dùng.
