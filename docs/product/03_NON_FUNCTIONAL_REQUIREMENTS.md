# 03 — Non-Functional Requirements

Các chỉ tiêu số là **đề xuất OD-08**. Bảo toàn phiên bản, quyền truy cập, tách dữ liệu và không rò rỉ đáp án là yêu cầu bắt buộc. Dữ liệu và kết quả của lần kiểm thử được lưu ở TASK 13R.

**Điều kiện đo đề xuất.** Bản staging tương đương cấu hình phát hành, Full Reading DEMO có đủ media. Điện thoại tầm trung 360×800 và desktop 1280×800, Chromium hiện hành, bổ sung Safari/iOS để kiểm tra cách đọc passage dài. Mạng giới hạn 10 Mbps xuống / 2 Mbps lên, RTT 100 ms. Chạy tối thiểu 30 mẫu mỗi luồng cho phép đo p95, ghi cold/warm cache riêng, LCP/INP ở p75. Đo submit trực tuyến từ xác nhận gửi đến máy chủ báo đã chấm; đo hiển thị kết quả từ tín hiệu đã chấm tới kết quả nhìn thấy đầy đủ.

| ID | Nhóm / mục tiêu | Điều kiện kiểm thử và tiêu chí đạt | Chủ sở hữu / Test |
| --- | --- | --- | --- |
| NFR-01 | Performance | Kho đề/chi tiết LCP ≤ 2,5 s và INP ≤ 200 ms ở p75. p95 chuyển câu đã nạp ≤ 250 ms, phản hồi chọn đáp án ≤ 100 ms, nộp/chấm Full Reading ≤ 3 s, hiển thị kết quả sau chấm ≤ 1 s. Đo theo hồ sơ trên, tách mất mạng khỏi phép đo online. | M02, M05, M07, M09–M12 · TC-NFR-01 |
| NFR-02 | Reliability | 0 mất đáp án đã xác nhận lưu trên tầng tương ứng khi reload, kill tab, rớt mạng 60 s, retry, tab trùng và xuất bản bản mới. Bộ thử gồm lưu local, sync server, phiên hết hạn offline và ACK bị mất. Chạy ít nhất 30 lần mỗi tình huống trọng yếu, 1 kết quả mỗi phiên và 0 bản ghi lịch sử sai version. Giới hạn xóa dữ liệu thiết bị của Guest theo OD-01. | M10, M11, M15, M18 · TC-NFR-02 |
| NFR-03 | Security | 0 trường đáp án/chữa đề bí mật trong payload, bộ đệm và media metadata của phòng thi trước nộp. Các kiểm thử chức năng có xác thực sai/hết hạn, đọc/sửa phiên người khác, truy cập Admin trực tiếp, gửi giá trị ngoài phạm vi và upload file sai kiểu/quá cỡ/tham chiếu bất hợp lệ đều bị từ chối. Kiểm thu hồi phiên khi đăng xuất và thay đổi trạng thái tài khoản, giới hạn gửi theo chính sách và dấu vết Admin. | M03, M20–M22, M24 · TC-NFR-03 |
| NFR-04 | Usability | Văn bản UI tiếng Việt, nội dung đề tiếng Anh và khai báo ngôn ngữ phù hợp; màn 360/768/1280 px không cuộn ngang toàn trang ở luồng cốt lõi. Kiểm thủ công toàn bộ chọn đề → chữa đề bằng bàn phím, focus rõ, phản hồi khi lỗi/loading, không dùng màu làm dấu hiệu duy nhất và xác nhận bằng trình đọc màn hình. Mục tiêu WCAG 2.2 AA cho luồng cốt lõi, kết hợp kiểm tự động và thủ công. | M01, M02, M05–M07, M12 · TC-NFR-04 |
| NFR-05 | Maintainability | Import/validate/publish thêm một Full Reading Test tự tạo và hoàn tất vòng thi mà không sửa hoặc deploy lại mã ứng dụng. Kiểm mã nguồn và dữ liệu đóng gói để xác nhận không hardcode đề, media hay bảng quy đổi. Renderer dùng chung thi/chữa, các engine có hợp đồng và tài liệu, cùng kiểm thử unit/contract/E2E cho Part 5–7 và lifecycle phiên/version. | M00, M07, M09–M12, M18–M22 · TC-NFR-05 |
| NFR-06 | Scalability | Hồ sơ tải đề xuất: 50 bộ đề, 500 bài, 100.000 câu, 20 GB media, 1.000 hồ sơ, 50.000 kết quả và 100 phiên đồng thời trong 30 phút, mỗi phiên ghi 1 đợt/10 s và 25 phiên nộp trong cùng 10 s. Tỷ lệ lỗi máy chủ < 1%, không mất ACK, không trùng kết quả, p95 nộp/chấm ≤ 5 s trong đợt tải. Đo truy vấn kho và analytics có phân trang/lọc; rà dung lượng và egress tại ADR-001. | M05, M10, M11, M15, M16, M20 · TC-NFR-06 |

Môi trường kiểm thử sử dụng dữ liệu tự tạo. Kết quả mô phỏng không đại diện mặc định cho lưu lượng production.


Chỉ tiêu khởi động audio, buffering và tải bài L&R 200 câu được xét ở [Phase 2](LISTENING_PHASE_2_BACKLOG.md).
