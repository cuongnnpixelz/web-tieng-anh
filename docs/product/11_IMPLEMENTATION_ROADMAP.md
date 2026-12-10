# 11 — Implementation Roadmap

[Lộ trình Reading 04R–15R](READING_IMPLEMENTATION_ROADMAP.md) là kế hoạch hiện hành. Mã triển khai M00–M24 của CR-01 giữ trong FR và RTM. Phần Listening, audio và Full L&R chuyển sang [Phase 2](LISTENING_PHASE_2_BACKLOG.md).

**TC-E2E-01 — Zero-Code Reading Onboarding (13R).** Admin import một Full Reading DEMO mới, thử riêng Excel và JSON, xem lỗi gói sai, kiểm tra và preview đến khi Ready rồi publish. Guest làm Full Reading được cấp quyền, Learner làm Practice/Mini, khôi phục phiên, nộp đúng một kết quả và chữa đề. Chạy thêm timeout, lỗi mạng, bảng quy đổi thiếu, enrichment thiếu và publish v2 khi phiên v1 còn dở. Đối chiếu lịch sử, sổ sai, thống kê theo mode và môi trường trước/sau import để xác nhận đề mới hoạt động không cần thay đổi hoặc triển khai lại mã.

Thứ tự đường găng: 06R → lát cắt import/publish 12R → 07R → 08R → 09R → 10R. Sau đó hoàn thiện 11R và phần quản trị còn lại trước 13R. Điều kiện bắt đầu 04R ở [báo cáo CR-02](CHANGE_REQUEST_02_REPORT.md).
