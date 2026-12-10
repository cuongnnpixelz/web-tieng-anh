# Sử dụng TOEIC Practice trên Windows

Dùng [START_HERE.md](../../START_HERE.md) để chạy bộ lệnh Windows. Phần dưới ghi các lệnh trực tiếp và bước cấu hình chi tiết.

## Khởi động local

1. Chuẩn bị Node.js 24, npm 11 và PostgreSQL local. Thực hiện các bước một lần trong [START_HERE.md](../../START_HERE.md) để build, áp dụng migration, cấu hình role PostgreSQL và chọn thư mục ảnh.
2. Chạy `start.bat`. Dashboard mở ở địa chỉ `APP_ORIGIN` sau khi kiểm tra kết nối. Lần đầu, máy chủ tìm hồ sơ cũ phù hợp hoặc tạo hồ sơ cho kho mới. Khi muốn dừng website và worker, chạy `stop.bat`.
3. Với PostgreSQL native do bạn quản lý, bật service PostgreSQL trước. Có thể dùng `start.bat -UseRunningServices` để chỉ dùng các dịch vụ đã chạy.
4. Khi đã đặt `DATABASE_WORKER_URL`, launcher chạy worker cùng website để xử lý lượt hết giờ khi trình duyệt đã đóng. Để phát triển, dùng `npm.cmd run dev` tại `http://127.0.0.1:3000` với PostgreSQL đã chạy.

## Tự bổ sung đề

1. Mở **Quản lý ngân hàng đề**. Tạo bộ đề, soạn đề mới hoặc tải mẫu Excel Part 5, Part 6, Part 7 hay Full Reading. Kho có thể khởi động trống.
2. Chọn tệp Excel hoặc JSON trong **Nhập gói Reading**. Đọc báo cáo lỗi và mở trình soạn để sửa. Dùng **Lưu ảnh** để tải ảnh lên, sau đó chọn ảnh trong đoạn văn và nhập mô tả.
3. Chọn phương án đúng và bổ sung lời giải, bản dịch hoặc từ vựng nếu có. Để tạo dẫn chứng, chọn câu, bôi đen văn bản và bấm **Dùng phần bôi đen làm dẫn chứng**.
4. Chọn **Kiểm tra để lưu bản nháp → Lưu bản nháp → Xác thực bản nháp → Xem trước phiên bản → Xuất bản**. Đề xuất hiện trong kho từ bản build đang chạy. [Hướng dẫn theo từng Part](CONTENT_MANAGEMENT_GUIDE_VI.md)

## Làm và chữa bài

- Trong **Kho đề Reading**, chọn đề và chế độ. Full Reading gồm 100 câu trong 75 phút. Practice có thể chọn từng Part và thời lượng phù hợp. Mini dùng cấu hình đã công bố của đề.
- Chờ trạng thái **Đã lưu vào máy chủ** trước khi đóng trang nếu muốn chắc rằng máy chủ đã nhận đáp án. Chọn **Tiếp tục làm bài** từ Tổng quan để mở lại phiên. Timer bám thời hạn đã cấp cho phiên.
- Sau khi nộp, mở trang kết quả hoặc **Lịch sử** để chữa bài. Bản dịch, lời giải, dẫn chứng và từ vựng hiển thị khi đề có dữ liệu. Chọn **Luyện lại câu sai** từ kết quả hoặc sổ ôn để mở lượt luyện riêng. Xem mục tiêu và tiến độ từng Part trong **Tổng quan** và **Thống kê**.

## Sao lưu

Xuất JSON kèm ảnh để chuyển nội dung một đề. Dùng `npm.cmd run backup:local -- backup "<thư-mục-mới>"` để giữ cả schema Reading và ảnh. Thử khôi phục bằng lệnh `restore-test` vào database mới trước khi dùng bản sao để phục hồi. [Quy trình và cách xác minh](BACKUP_RESTORE_GUIDE_VI.md)
