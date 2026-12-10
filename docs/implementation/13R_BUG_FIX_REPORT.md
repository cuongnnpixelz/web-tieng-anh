# Sửa lỗi và hồi quy — TASK 13R

| Mã | Mức | Nguyên nhân và thay đổi | Xác minh |
| --- | --- | --- | --- |
| R13-01 | P1 | Mỗi lần bootstrap tạo cookie CSRF mới. Token còn hạn từ thao tác hoặc tab khác bị vô hiệu khi UI lấy token mới. Bootstrap dùng lại token hợp lệ đã ký và vẫn xoay sau đăng nhập, đăng xuất hoặc hết hạn. | Tái hiện 403 khi nhập V2 sau thao tác UI. Sau sửa, hai lần bootstrap trả cùng token và luồng V2 thành công. Origin khác vẫn nhận 403. |
| R13-02 | P1 | Nếu gói JSON có ảnh đầu hợp lệ và ảnh sau lỗi, PostgreSQL rollback nhưng ảnh đã ghi nằm ngoài transaction. Thao tác tạo ảnh nay đăng ký xóa khi rollback trước COMMIT. Ảnh được giữ nếu mất kết nối trong COMMIT vì phiên bản có thể đã commit. | Gói có ảnh thứ hai hỏng trả 422. Danh sách tệp giữ nguyên. |
| R13-03 | P2 | Retry upload có thể trả lại ID đã xóa. Retry nay đối chiếu tài nguyên với cùng khóa đồng bộ mà quản lý ảnh dùng. | Cùng khóa trả cùng ID khi ảnh tồn tại. Sau khi xóa ảnh chưa dùng, cùng khóa nhận 410 để có thể gửi yêu cầu upload mới. |
| R13-04 | P2 | URL kho đề, phòng thi hoặc kết quả có thể hiện thông báo tải thất bại khi chưa đăng nhập. Các route riêng nay chuyển sang đăng nhập và giữ kiểm tra quyền phía server. Nhãn “Đề công khai” được gỡ khỏi cấu hình đề cá nhân. | Kho đề và phòng thi dẫn đến Login, API trả 401. Foundation vẫn báo rõ khi thiếu cấu hình xác thực. |
| R13-05 | P2 | Mỗi lượt đọc hồ sơ chạy hai INSERT với ON CONFLICT dù Owner/profile đã tồn tại. Chuyển sang đọc trước và chỉ tạo phần còn thiếu. | Ca kho trống tạo profile lần đầu. Các lần sau giữ nguyên actor, quyền và dữ liệu. Số câu SQL hồ sơ ở nhánh thường giảm từ ba còn một. |
| R13-06 | Hồi quy kiểm thử | Tám ca cũ đã bị bỏ qua vì phụ thuộc Guest. Chuyển sang Owner, Dashboard và mã 401. Phép đo 30 phiên chờ cửa sổ rate limit khi nhận 429. | Xem báo cáo kiểm thử cho kết quả thực chạy. |

Ca Supabase Auth và Storage thật còn chờ runtime. Không phát hiện lỗi P0 trong các luồng local đã kiểm.
