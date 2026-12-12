# ETS 2024 Reading — Nhập 10 đề và đáp án RC

Ngày bàn giao: 2026-12-11. Chỉ thị PO: nhập 10 đề Reading 2024 và đáp án RC từ Drive, bổ sung mục đề theo năm. Công việc này mở phạm vi nội dung Reading của 14R; không mở Listening hoặc hosting.

## Kết quả

- [Kho đề năm 2024](http://127.0.0.1:3000/reading?year=2024): bộ **ETS 2024 Reading**, Test 01–10 đã Published; tổng **1.000 câu / 1.000 đáp án**.
- Mỗi đề 100 câu / 75 phút, Part 5/6/7 có 30/16/54 câu. Part 7 giữ 29 câu Single và 25 câu Multiple. Mỗi đề có 19 nhóm, 27 đoạn đọc/ảnh; toàn bộ đề có 270 ảnh.
- Metadata `test.examYear` tách năm đề khỏi ngày xuất bản. Admin, JSON và Excel (`NamDeThi` trong `ThongTin`) hỗ trợ năm tùy chọn 1900–9999. Đề cũ chưa rõ năm không bị gán năm nhập; lịch sử và phiên bản cũ được giữ.
- Import, validation, revision và publish dùng pipeline Admin hiện có. Nội dung đề/đáp án không được ghi vào mã sản phẩm hoặc commit Git.

## Nguồn và xử lý

- [Thư mục nguồn](https://drive.google.com/drive/folders/1hyFi9tty9d5gq-AZPY6A9RjemPyoOawo) có thư mục RC, LC, đáp án, transcript, audio và ebook. Chỉ tải 10 PDF trong [ĐỀ RC](https://drive.google.com/drive/folders/152bvAQxQPnG_UJAMCZv1nO9gyUSc3yjI) và [PDF đáp án RC](https://drive.google.com/file/d/1uSom7F2m0EpZvEFhziBVSPl0PkuaB1zI/view).
- Đề là bản scan, mỗi PDF 29 trang. Tesseract local đọc câu hỏi/lựa chọn, sau đó OCR lại từng cột và rà các bất thường số câu, lựa chọn, chỗ trống và lẫn cột.
- Đáp án trích theo vùng trang và tiêu đề Test 1–10, kiểm đủ câu 101–200. Không ghép Test 6–8 theo thứ tự khối văn bản phẳng vì thứ tự trích xuất không trùng bố cục PDF.
- Đoạn đọc giữ ảnh cắt từ bản gốc để bảo toàn bảng và bố cục. Đã xem ranh giới 50 cặp tài liệu Multiple và sửa bốn ranh giới bị nhầm với khoảng cách đoạn văn. JPEG grayscale rộng tối đa 1.600 px; ảnh thô trong mỗi gói dưới 6 MiB.
- Part 6 giữ chỗ trống trong ảnh gốc và thêm bốn marker có nhãn số câu bên dưới để dùng luồng chọn/kiểm tra hiện có. Ảnh không hỗ trợ chọn chữ hoặc highlight dẫn chứng như text block.
- Số thứ tự engine 1–100 ánh xạ số câu nguồn 101–200 bằng `ordinal + 100`; ID nguồn trong gói là `q-101`…`q-200`. Ba trường hợp OCR `[3]` thành `[8]` đã được sửa trước khi xuất bản.
- Không tự tạo lời giải, bản dịch hoặc bảng quy đổi điểm. Đã kiểm cấu trúc và rà bất thường OCR; chưa đối soát thủ công từng ký tự của toàn bộ 1.000 câu.

## Kiểm chứng

| Kiểm tra | Kết quả |
| --- | --- |
| Đáp án PostgreSQL đối chiếu PDF RC theo test/câu | 1.000/1.000 khớp |
| Start → writer → sync → submit → claim → score → result → Review | 10 đề đều 100/100; timer 75 phút |
| Content window khi đang thi | Không có đáp án/lời giải ở các cửa sổ Part 5/6/7 và Multiple |
| Checksum ảnh đang tham chiếu | 270/270 khớp tệp đã lưu |
| Lượt chấm thử trên database thật | Rollback; số phiên trước/sau không đổi |
| Chromium trên database sao chép riêng | Đủ 10 thẻ, năm 2024, Practice kiểm tra đúng, ảnh Part 6/7, bốn marker Part 6, Mock ẩn Kiểm tra, nộp/chấm đạt |
| Mobile 390 px | Đủ 10 đề, không tràn ngang |
| Lỗi JavaScript trong lượt UI cuối | 0 pageerror |
| Nhập/publish lại Test 10 cùng fingerprint | Giữ nguyên job, test và version |
| PostgreSQL integration | 13 ca đạt, 2 ca bỏ qua; kiểm năm gốc, năm chưa rõ và quyền đọc payload chứa đáp án |
| Vitest lượt cuối | 57 ca đạt, 15 ca phụ thuộc môi trường được bỏ qua; native PostgreSQL chạy riêng như dòng trên |
| TypeScript, ESLint, production build, client bundle | Đạt; 22 client assets qua kiểm tra |

[Manifest nguồn và kết quả kiểm tra](ETS2024_READING_IMPORT_MANIFEST.json) lưu SHA-256 của 11 PDF, ID các bản Published và bằng chứng kiểm máy. Ảnh/chứng cứ có nội dung đề giữ tại `.local-run/import-2024/` (Git ignored): `verification.json`, `ui-verification.json`, catalog desktop/mobile và Practice Part 6/7. Database UI tạm đã được dừng và xóa sau kiểm tra.

## Sao lưu và vận hành

- Trước nhập: `D:/TOEIC-BACKUPS/before-ets2024-20261211/`.
- Sau xuất bản: `D:/TOEIC-BACKUPS/ets2024-reading-ready-20261211/`, gồm schema Reading và ảnh cùng checksum.
- Migration `20261211110000_reading_exam_year.sql` chỉ đổi projection catalog/năm, không sửa lịch sử hoặc ngày xuất bản cũ.
- Công cụ dùng lại: `node scripts/import-reading-bundles.mjs <files...>` để nhập/xác thực; thêm `--publish` để xuất bản. Chỉ dùng website loopback và tôn trọng rate limit. Gói sửa bản nháp phải chỉ đúng revision; yêu cầu cũ sau sửa bị từ chối `VERSION_CHANGED`.
- Đã kiểm website cổng 3000 có mục Năm 2024 và đủ Test 01–10. Không commit/push hoặc triển khai hosting.
