# CR-05 — Bàn giao redesign

Giao diện dùng nền xanh xám, bề mặt giấy ấm và hành động xanh lá. Layout giữ bố cục riêng cho Dashboard, kho, phòng thi và trang chữa. Các thành phần dùng chung được mô tả trong [Design System](reading/02_READING_DESIGN_SYSTEM.md).

- **Dashboard** hiển thị mục tiêu, điểm Reading gần nhất nếu có, hành động Part 5–7 và phiên cần tiếp tục. Các vùng lịch sử, thống kê, sổ ôn và hồ sơ vẫn truy cập từ Dashboard.
- **Kho đề** gom bộ lọc tìm kiếm, bộ đề, năm xuất bản, Part, loại và thứ tự. Mỗi thẻ có số lượt hoàn thành, accuracy gần nhất và điểm vào Full Reading/Practice tương ứng. Năm là năm bản đang xuất bản theo múi giờ Việt Nam. Lượt luyện lại câu sai không tính vào số liệu từng đề.
- **Cấu hình** mở sẵn Part khi đi từ thẻ. Practice dùng đủ câu của Part đã chọn hoặc một cấu hình Mini có sẵn. Số câu và đồng hồ theo dữ liệu đề.
- **Phòng thi** giữ timer, ghi đáp án, đánh dấu, điều hướng và phiên bản đã ghim. Đoạn Part 6 vẫn liên kết với chỗ trống. Part 7 có split view, cuộn độc lập, preset passage rộng, cỡ chữ lớn và chế độ tập trung trên desktop.
- **Chữa đề** có thanh lọc gọn, nút nhảy dẫn chứng, bản dịch, trạng thái từng đáp án, lời giải, từ vựng và lưu câu. **Kết quả** đưa điểm thô, số đúng/sai/bỏ trống, điểm quy đổi hợp lệ và các hành động chữa lên đầu.
- **Quản lý đề** nhấn thao tác tạo đề, import và kho ảnh. Luồng kiểm tra, lưu nháp, xem trước, xuất bản và khôi phục vẫn dùng quy trình hiện có.

Migration `20261210140000_reading_library.sql` bổ sung hàm chiếu dữ liệu kho đề và tiến độ theo actor. Migration chỉ thay đổi hàm đọc, giữ dữ liệu và định dạng import. Với database đang dùng, sao lưu rồi áp dụng migration theo [hướng dẫn vận hành](../../START_HERE.md).

[Ảnh trước](../../artifacts/CR05/before/) · [Ảnh sau](../../artifacts/CR05/after/) · [Nguồn tham khảo](CR05_REFERENCE_UI_ANALYSIS.md)
