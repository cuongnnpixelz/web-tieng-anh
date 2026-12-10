# 01 — Project Scope

> Trạng thái: **v0.2 (CR-01 — Framework First, Content Later)**.
> Cập nhật theo Change Request 01: chốt kiến trúc tách rời dữ liệu và danh mục 24 module triển khai; tech stack vẫn giữ nguyên tắc chọn ở **TASK 05R (`ADR-001`)**.

## 1. Định nghĩa sản phẩm

Website (responsive web app) **chuyên luyện đề TOEIC Listening & Reading**, xây dựng theo nguyên tắc **Framework First – Content Later** và **Data-Driven Architecture**: toàn bộ mã nguồn ứng dụng độc lập hoàn toàn với nội dung đề thi.

## 2. Trong phạm vi (In-scope) — 24 Module Chuẩn (`CR-01`)

| Nhóm | Module thuộc phạm vi (`M01`–`M24`) | Tóm tắt trách nhiệm |
| :--- | :--- | :--- |
| **Nền tảng & Bảo mật** | `M01` Application Shell · `M02` Design System · `M03` Authentication · `M24` Security & Permissions | Khung ứng dụng, hệ thống thiết kế responsive, đăng nhập/phiên, phân quyền RBAC & bảo mật đáp án. |
| **Kho đề & Cấu hình thi** | `M05` Test Library · `M06` Exam Configuration | Danh sách bộ đề/bài thi, tìm kiếm/lọc, trạng thái bài làm; cấu hình Full Test, Mini Test, Practice 1/nhiều Part. |
| **Thực thi bài thi** | `M07` Test Engine · `M08` Audio Engine · `M09` Timer Engine · `M10` Session Persistence | Hiển thị Part 1–7 (câu đơn & nhóm câu), điều hướng/flag, phát audio, đồng hồ server-authoritative, tự lưu & khôi phục bài dở. |
| **Chấm, Chữa & Ghi nhớ** | `M11` Scoring Engine · `M12` Review Engine · `M13` Wrong Answer Notebook · `M14` Vocabulary Bookmark · `M23` Reporting System | Chấm tự động theo `test_version`, quy đổi điểm ước tính, chữa đề (đáp án, giải thích, transcript, bản dịch, nghe lại), sổ câu sai, sổ từ vựng gắn đề, báo lỗi nội dung. |
| **Theo dõi Tiến độ** | `M04` Dashboard · `M15` Test History · `M16` Analytics Dashboard | Tổng quan học viên, lịch sử làm bài, biểu đồ điểm, phân tích theo Part và thời gian. |
| **Quản trị & Dữ liệu** | `M17` Admin Dashboard · `M18` Test Management · `M19` Question Management · `M20` Media Management · `M21` Import Engine · `M22` Data Validation Engine | CRUD bộ đề/câu hỏi/nhóm câu/media, **quản lý phiên bản đề**, import hàng loạt, kiểm tra tính hợp lệ trước xuất bản, xử lý báo lỗi. |

### 2.1. Phân kỳ CR-02 và dữ liệu phát triển

Phase 1 là [Reading MVP](product/READING_FIRST_SCOPE.md). Dùng DEMO Full Reading 100 câu/75 phút, Mini Reading và Practice trước khi có nội dung thật. Chuyển M08 và các khả năng Listening, Full L&R và điểm tổng sang [Phase 2](product/LISTENING_PHASE_2_BACKLOG.md). Các nhóm module ở trên là danh mục toàn sản phẩm.

## 3. Ngoài phạm vi (Out-of-scope)

- Khóa học tiếng Anh, bài giảng video.
- TOEIC Speaking & Writing.
- Luyện giao tiếp, AI chat hội thoại.
- Mạng xã hội, diễn đàn, bình luận cộng đồng.
- Ứng dụng mobile native (iOS/Android) — chỉ web responsive.
- Thu thập hoặc biên soạn kho đề thi thực tế hàng loạt trong giai đoạn xây dựng khung (PO bổ sung sau qua Admin).
- Tích hợp API từ điển/AI thương mại trả phí (trừ khi PO phê duyệt riêng).

## 4. Ràng buộc Kiến trúc & Quy trình

| Loại | Ràng buộc bắt buộc |
| :--- | :--- |
| **Zero Hardcoding** | Tuyệt đối không hardcode câu hỏi, đáp án, danh sách bộ đề, đường dẫn audio/ảnh hoặc lời giải trong mã nguồn. |
| **Exam Versioning** | Mọi thay đổi nội dung đề đã xuất bản phải tạo phiên bản đề mới (`test_version`) hoặc khóa bất biến bản cũ cho các lượt thi đã tồn tại, đảm bảo lịch sử & điểm cũ không bị sai lệch. |
| **Pháp lý & Đạo đức** | Không sao chép đề, audio, ảnh, mã nguồn của `dauenglish.com`, `byetoeic.com` hoặc ETS. Chỉ nghiên cứu UI/UX, luồng nghiệp vụ và kiến trúc các Engine. |
| **Công nghệ** | Chưa chốt stack ở giai đoạn này — quyết định ở **TASK 05R (`ADR-001`)**. |
| **Quy trình** | Không tự chuyển sang task tiếp theo khi chưa được PO phê duyệt Gate. |


## Phạm vi vận hành Reading

[PRD](product/01_PRODUCT_REQUIREMENTS_DOCUMENT.md) và [yêu cầu MVP](product/READING_MVP_REQUIREMENTS.md) xác lập Dashboard/Analytics Reading, lịch sử, ôn tập và Admin. [Quyết định mở](product/12_OPEN_DECISIONS.md).
