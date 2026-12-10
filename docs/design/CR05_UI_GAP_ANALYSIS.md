# CR-05 — Khoảng cách giao diện

Các nhận xét dưới đây dựa trên bản production trước khi sửa, chạy bằng Chromium với database PostgreSQL riêng và đề DEMO. Ảnh sử dụng 1920 × 1080, 1366 × 768, 768 × 1024, 390 × 844 và 360 × 800. [Ảnh trước](../../artifacts/CR05/before/) · [Đối chiếu tham khảo](CR05_REFERENCE_UI_ANALYSIS.md)

| Khu vực | Quan sát trên bản trước | Ưu tiên |
| --- | --- | --- |
| Kho đề | Tìm kiếm, bộ đề và hành động nằm ở các vùng khác nhau. Thẻ có số câu và phiên bản. Năm xuất bản và tiến độ từng đề chưa có trên thẻ. | Gom lọc và lấy thống kê từng đề từ PostgreSQL. Mở thẳng cấu hình một Part từ thẻ. |
| Cấu hình | Chế độ, checklist và thời lượng đã hoạt động. Cần chọn lại Part khi đi từ kho đến cấu hình. | Chuyển sẵn chế độ và Part qua URL, giữ nút bắt đầu và bản tóm tắt số câu. |
| Phòng thi | Bản trước có split view, cuộn riêng desktop, cờ và điều hướng. Ở laptop, cột danh sách câu chiếm gần 283 px trên một màn hình 1366 px. Đoạn văn và câu hỏi cạnh tranh về chiều rộng. | Cho người học mở rộng passage hoặc thu danh sách câu. Giữ đồng hồ, xác nhận lưu và nút nộp luôn dễ nhận biết. |
| Chữa đề | Ở 1366 × 768, đầu hai khung đọc bắt đầu khoảng y = 506 px. Tiêu đề lớn, khối lọc cao và các điều khiển dọc làm câu hỏi rơi xuống thấp. | Thu tiêu đề và bộ lọc, đặt nút dẫn chứng sát vùng đối chiếu, phân biệt rõ đáp án đúng và lựa chọn cá nhân. |
| Dashboard | Tiêu đề lớn và nhiều nút ngang. Mỗi lượt đang làm xếp thông tin thành nhiều hàng. Mục tiêu và thống kê nằm sâu hơn trong trang. | Đưa mục tiêu và điểm gần nhất lên đầu, cụm Part riêng, nén hàng tiếp tục. |
| Quản lý đề | Luồng import, xem trước, xuất bản và ảnh đã có. Lối tắt import và kho ảnh dễ bị chìm trong các phần khác. | Làm nổi thanh thao tác và vùng upload. Giữ bước xác nhận trước xuất bản. |
