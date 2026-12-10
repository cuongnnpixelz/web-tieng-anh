# 03 — Master Plan

**CR-02 · Reading First, Listening Later.** CR-01 tiếp tục áp dụng cho Framework First – Content Later, versioning và quản trị nội dung. [Lộ trình 04R–15R](product/READING_IMPLEMENTATION_ROADMAP.md) là nguồn chi tiết cho thứ tự, output và phụ thuộc task.

| Mốc | Phạm vi | Trạng thái |
| --- | --- | --- |
| PRE-00, TASK 00–01 | Nền tảng quản trị dự án và kiểm chứng công cụ | Hồ sơ hoàn tất |
| TASK 02.1–02.4 | Nghiên cứu hai website hợp nhất | Hồ sơ hoàn tất, G2.4 chờ PO xác nhận |
| TASK 03 | PRD và bàn giao G3 | Hồ sơ hoàn tất, G3 chờ xác nhận/phê duyệt |
| CR-02 | Phạm vi, yêu cầu, backlog và kế hoạch Reading | Cập nhật hồ sơ theo chỉ thị PO |
| 04R–05R | UI/UX, kiến trúc, dữ liệu/API và ADR-001 | Hồ sơ đã bàn giao; chờ PO duyệt thiết kế/kiến trúc |
| 06R–12R | Foundation, runtime, session, scoring, review, lịch sử/Analytics và Admin | Kế hoạch |
| 13R–15R | Kiểm thử/optimization, nội dung Reading, triển khai | Kế hoạch |
| Phase 2 | Listening Integration | [Backlog riêng](product/LISTENING_PHASE_2_BACKLOG.md) |

12R có hai phần: lát cắt import/validate/preview/publish DEMO sau 06R và trước 07R, sau đó hoàn thiện Admin và import đầy đủ trước 13R. Đường găng này giúp hệ thống đi từ đề Published tới nộp/chữa ở 10R bằng nội dung tách khỏi mã. Mốc 05R kế nhiệm công việc kiến trúc và phê duyệt ADR-001 của TASK 07 cũ. Việc khảo sát OSS nếu cần là đầu vào của 05R, theo phạm vi được PO mở.

MVP là Full Reading 100 câu/75 phút, Mini Reading, Practice, ôn tập, lịch sử/Analytics và quản trị đủ để onboarding đề mới. [Tiêu chí 13R](05_ACCEPTANCE_CRITERIA.md) và [phạm vi MVP](product/09_MVP_SCOPE.md).

[Thiết kế kiến trúc 05R](architecture/23_ARCHITECTURE_ACCEPTANCE_REPORT.md) ghi chi tiết SQL/API và điều kiện 06R. 06R seed DEMO qua cùng domain contract, lát cắt 12R nhập/xuất bản trước 07R, kiểm vertical slice sau Review 10R.
