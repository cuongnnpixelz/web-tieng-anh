# CR-07 — Persistent Explanation Cache

Khóa SHA-256 bao gồm định danh câu và phiên bản, đáp án gốc, nội dung câu và lựa chọn, đoạn văn cùng block đã ghim, tiếng Việt và phiên bản schema/prompt. Phiên bản mới hoặc thay đổi nội dung tạo khóa mới. Cấu hình provider/model và các mục bổ sung của Studio dùng chung bản ghi lời giải cho cùng khóa nội dung.

Trước mỗi lần tạo, hệ thống ưu tiên lời giải biên soạn, bản đã duyệt, tác vụ đang chạy và bản nháp đang chờ duyệt. Lượt xem lại chỉ đọc cache. Bản AI được lưu ở bảng bổ sung. Quá trình tạo lại giữ bản đã duyệt cho người học trong lúc Studio kiểm tra bản nháp mới.

Claim dùng khóa giao dịch PostgreSQL, unique constraint và mã claim. Lời gọi mạng chạy sau khi giao dịch claim đã commit. Ghi kết quả yêu cầu đúng mã claim. Tác vụ quá hai phút được coi là gián đoạn và cần thử lại rõ ràng. Hệ thống giữ mức dự phòng chi phí khi chưa xác định được nhà cung cấp đã xử lý yêu cầu đến đâu.

AJV kiểm tra schema. Kiểm tra tiếp đối chiếu đáp án, bốn phương án và dẫn chứng. Dẫn chứng phải khớp duy nhất trong block văn bản gốc. Offset do mã tính trên NFC theo Unicode code point. Mâu thuẫn và dẫn chứng sai tạo trạng thái cần rà soát. Người duyệt phải sửa để vượt qua kiểm tra tự động trước khi xuất bản lời giải bổ sung.

Dữ liệu Practice trước Kiểm tra và phiên Mock đang làm giữ các điều kiện mở nội dung của Reading Engine. Database role của phòng thi không có quyền đọc bảng AI trực tiếp. Studio dùng role tác giả trong mô hình localhost một người dùng.
