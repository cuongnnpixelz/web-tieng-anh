# Chuyển toàn bộ đoạn Reading sang văn bản

Ngày thực hiện: 12/12/2026. Phạm vi: dữ liệu local của TOEIC Practice.

## Kết quả

- Kiểm kê 27 đề đang xuất bản. Bốn đề DEMO đã dùng nội dung có cấu trúc; 23 đề ETS 2023–2025 cần chuyển đổi.
- Trong 621 đoạn của 23 đề ETS, ba đoạn đã được chuyển ở các lượt trước. Lượt này chuyển thêm 615 ảnh quét sang chữ, giữ ba ảnh có hình minh họa hoặc sơ đồ. Tổng sau chuyển đổi: 618 đoạn có văn bản và ba đoạn giữ ảnh.
- Toàn bộ 92 nhóm Part 6 dùng chữ và 368 chỗ trống nằm trong mạch đọc. Part 7 giữ ranh giới các tài liệu, tên người gửi/nhận, thời điểm, số liệu và vị trí chèn câu.
- Có 10 bảng dưới dạng khối bảng HTML. Các danh sách/bảng còn lại được biểu diễn bằng văn bản và dòng; không còn phụ thuộc ảnh để chọn chữ.
- Giữ nguyên dữ liệu câu hỏi, lựa chọn, khóa đáp án và lời giải đã có của 2.300 câu. Chuyển chữ không tự bổ sung lời giải cho những câu chưa được biên soạn.

## Ảnh được giữ

| Đề | Đoạn | Lý do |
| --- | --- | --- |
| ETS 2023 Test 02 | `p-191-1` | Minh họa mái nhà trong bài viết |
| ETS 2023 Test 04 | `p-191-1` | Sơ đồ quy trình chế biến cacao |
| ETS 2023 Test 05 | `p-151-1` | Minh họa máy chiếu |

Không giữ ảnh quét chỉ để tái hiện chữ, logo, khung điện thoại, khung trình duyệt hoặc viền trang trí.

## Xử lý và rà soát

Nguồn chuyển đổi là nội dung/PDF đã có trong kho local do chủ dự án cung cấp. Nghiên cứu các website tham khảo chỉ dùng cho cách trình bày; không lấy nội dung đề từ các website đó. OCR chạy bằng Tesseract trên máy, không gọi dịch vụ trả phí.

Đã kiểm kê và phân loại toàn bộ 618 khối ảnh còn lại; chạy OCR, kiểm tra chỗ trống, thứ tự cột, vị trí chèn câu và tách phần câu hỏi bị lẫn trong ảnh đoạn đọc. Đối chiếu các cảnh báo số liệu với ảnh cắt, sửa 118 token được đánh dấu, và nhập lại 27 đoạn/biểu mẫu/bảng cần xử lý riêng. Hai nhóm Part 6 ETS 2024 Test 06 (`135–138`, `139–142`) bị cắt thiếu trong dữ liệu ảnh trước đây đã được lấy đầy đủ từ trang nguồn. Kiểm tra ảnh chụp trình duyệt phát hiện thêm lỗi dấu câu bị OCR thành `I`; đã sửa theo kích thước ký tự và đối chiếu các trường hợp còn mơ hồ trước khi bàn giao.

Mức rà soát là kiểm kê đầy đủ, kiểm tra cấu trúc tự động và đối chiếu thủ công các nhóm/cảnh báo nêu trên. Chưa có một lượt biên tập thủ công từng ký tự của tất cả đoạn OCR. Kết quả chấm 100/100 xác minh khóa đáp án và cơ chế chấm; không phải thước đo độ chính xác từng ký tự OCR.

## Phiên bản và xác minh

Nhập, kiểm tra hợp lệ và xuất bản qua API Admin theo chế độ `supersede`. Đợt sửa dấu câu cũng tạo phiên bản kế nhiệm. Bài đang dở và lịch sử tiếp tục dùng phiên bản đã ghim; lượt bắt đầu mới dùng bản chữ mới. Không sửa nội dung các phiên bản cũ để thay đổi lịch sử.

- Đối chiếu nguyên trạng dữ liệu câu hỏi với bản trước chuyển đổi.
- Chấm đủ 23 đề trong transaction rollback: 23 × 100/100; lịch sử không đổi.
- Kiểm tra nội dung phòng thi không lộ khóa đáp án hoặc lời giải trước thời điểm được phép.
- Chromium ở 390 và 1.366 px trên database phục hồi riêng: chọn phiên bản mới, đoạn chữ, bốn chỗ trống Part 6, nhiều tài liệu, bảng, phản hồi Practice, ảnh được giữ và kiểm tra tràn ngang.
- Không thay đổi mã nguồn sản phẩm trong đợt chuyển dữ liệu này. Không đồng bộ GitHub.

## Bằng chứng và khôi phục

- [Manifest xuất bản và kiểm tra](READING_ALL_TEXT_CONVERSION_MANIFEST.json).
- Workspace local: `.local-run/text-all/` chứa kiểm kê, ảnh nguồn, OCR/TSV, bản nhập, biên nhận, báo cáo kiểm tra và ảnh chụp. Nội dung đề không được chép vào mã nguồn ứng dụng.
- Sao lưu trước đợt chuyển đổi: `D:/TOEIC-BACKUPS/before-all-passage-text-20261212`.
- Sao lưu sau lần xuất bản đầu: `D:/TOEIC-BACKUPS/after-all-passage-text-20261212`.
- Sao lưu cuối sau rà dấu câu và Unicode: `D:/TOEIC-BACKUPS/verified-all-passage-text-20261212`; đã phục hồi thành công sang database riêng để kiểm tra Chromium.

Để xem thay đổi trên chương trình đang chạy, về kho đề và bắt đầu một lượt mới. Nút tiếp tục bài đang dở sẽ mở phiên bản cũ của lượt đó.
