# Backlog cập nhật TASK 07R–13R

Giữ các module và thứ tự stage gate của [lộ trình Reading](../../docs/product/READING_IMPLEMENTATION_ROADMAP.md). Các ID A-00–A-10 liên kết tới tiêu chí nghiệm thu trong [phân tích khoảng thiếu](04_PROJECT_GAP_ANALYSIS.md). Backlog này đề xuất điều chỉnh phạm vi từng task để kết thúc vòng luyện Reading, chờ PO mở task tương ứng.

| Thứ tự | Task | Backlog đề xuất | Phụ thuộc và cổng kiểm |
| --- | --- | --- | --- |
| 1 | 07R · nghiệm thu | **A-00 P0.** Chạy E2E Supabase local với Learner đăng nhập, Admin import ảnh và Guest. **A-08 P1.** Sửa phím ký tự đơn và kiểm ngôn ngữ, focus. | Cần Docker/Podman cho Auth/Storage local. Giữ regression Guest, 5 viewport và quyền owner/media. A-08 có thể kiểm độc lập bằng fixture. |
| 2 | 08R · Session và Timer | **A-01/A-02/A-03 P0.** Tiếp tục theo owner/version, làm lại riêng, local draft, batch ACK, phục hồi, thoát an toàn, reconcile timer và chặn ghi sau hạn. | Dùng manifest và phiên 07R. Chốt mốc cảnh báo Practice theo OD-02. Ca tối thiểu gồm tab cạnh tranh, gói lặp, reload/mất mạng và deadline đã qua. |
| 3 | 09R · Nộp và điểm | **A-04 P0.** Submit idempotent, snapshot deadline, score theo version và breakdown Part. **P1.** Chỉ bật quy đổi khi nguồn và bảng đã duyệt. | Cần tín hiệu khóa phiên từ 08R, key do import quản trị, đường xem trạng thái nộp và kiểm owner. |
| 4 | 10R · Review | **A-05 P0.** Review theo kết quả, filter, lời giải từng mục, bản dịch và evidence. Chuẩn bị nút lưu câu/từ cho **A-07 P1**. | Cần kết quả Completed từ 09R và renderer 07R. Nghiệm thu lát cắt import → publish → thi → nộp → chấm → chữa. |
| 5 | 11R · Việc học cá nhân | **A-06/A-07 P1.** History, dashboard, Analytics từng mode, mục tiêu, sổ sai/từ và lượt retry riêng. | Cần dữ liệu 09R–10R. Tách thống kê test gốc và retry. Chốt retention theo OD-07 trước tác vụ ẩn/xóa. |
| 6 | 12R · Admin | **A-10 P2.** Báo lỗi gắn câu/version, theo dõi và triage. **A-09 P2.** Độ khó khi PO chốt metadata. Tiếp tục mapping Excel/JSON, validation và quản lý media theo phạm vi đã duyệt. | Dùng pipeline 06R.2 và dữ liệu tách mã nguồn. Thử vòng nhập sửa phiên bản và giữ nguyên phiên/kết quả cũ. |
| 7 | 13R · Tích hợp và tối ưu | Kiểm hồi quy A-00–A-08 trên môi trường tích hợp. Đo A-09 với passage dài và mobile, rồi quyết định mức ưu tiên cho giữ vị trí nhóm hoặc resize. | Zero-Code Reading Onboarding với đề DEMO mới, browser có Auth Learner và Guest, bảo vệ đáp án, ảnh private, thiết bị thật và performance budget. |

**Phụ thuộc cần xử lý sớm.** Cấp runtime Supabase local để nghiệm thu 07R, đồng thời chuẩn bị fixture Reading do dự án tự tạo có passage dài, bảng rộng, ảnh và enrichment đầy đủ. Evidence sau đăng nhập của hai website là đầu vào bổ sung cho quyết định UX khi chủ tài khoản có ghi chú được phép chia sẻ. Tiêu chí P0 dựa trên PRD và hành vi dự án đã xác minh.
