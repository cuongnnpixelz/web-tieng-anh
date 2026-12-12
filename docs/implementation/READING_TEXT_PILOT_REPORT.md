# Bản thử văn bản Part 6–7

Ngày 12/12/2026. Hai phiên bản kế nhiệm đã xuất bản tại `http://127.0.0.1:3000` qua API Admin.

| Đề | Nhóm đã chuyển | Phiên bản kế nhiệm | Kết quả kiểm khóa đáp án |
| --- | --- | --- | --- |
| ETS 2025 Reading — Test 03 | Part 6, câu 131–134 | `8a36542c-b74f-49b7-a13d-767c876b78c0` | 100/100 |
| ETS 2023 Reading — Test 10 | Part 7, câu 149–150 | `54dc71d4-1cbd-4844-a173-dfabe422b3ee` | 100/100 |

## Triển khai

- Dùng OCR cục bộ, rồi đối chiếu từng đoạn với ảnh nguồn. Nội dung thử nằm trong gói nhập local, đứng riêng với mã ứng dụng. Ảnh gốc còn trong các phiên bản đã ghim và bản sao lưu.
- Khối chỗ trống hỗ trợ `inlineLabel` tùy chọn. PostgreSQL chuyển trường này qua nội dung phòng thi và Review. Trình hiển thị đặt khối đánh số ngay trong dòng chữ, giữ cách hiển thị của khối cũ và xử lý một dấu chấm dùng chung khi điền đáp án cả câu.
- Dùng sáu lời giải biên soạn, gồm một dẫn chứng cho câu 149 và hai dẫn chứng cho câu 150. Không sử dụng API AI. Các bảng vẫn hiển thị theo cấu trúc hiện có. Định vị dẫn chứng theo ô bảng nằm ngoài bản thử.

## Kiểm tra

- Chromium trên database khôi phục tại 390 px và 1.366 px. Kiểm vị trí bốn chỗ trống, lời giải sau Kiểm tra, ba điểm tô dẫn chứng Part 7 và mẫu DEMO có bảng cùng nhiều tài liệu. Trên desktop kiểm Mock ẩn lời giải trước nộp và mở Review sau nộp. Không có `pageerror` trong các lượt kiểm này.
- Đối chiếu cả 200 đáp án với khóa đã xác minh. Chấm thử 100/100 mỗi đề trên database khôi phục và database local trong transaction rollback. Phiên đang làm trước đó của cả hai đề vẫn mở theo version cũ.
- Production build, TypeScript, ESLint trên các file thay đổi, kiểm bundle và kiểm dịch vụ local đều đạt. Vitest chạy 59 ca đạt, 15 ca tích hợp theo cấu hình mặc định được bỏ qua. Đã kiểm PostgreSQL trực tiếp bằng các ca riêng của bản thử.
- Sao lưu trước và sau xuất bản tại `D:/TOEIC-BACKUPS/before-reading-text-pilot-20261212` và `D:/TOEIC-BACKUPS/after-reading-text-pilot-20261212`.
