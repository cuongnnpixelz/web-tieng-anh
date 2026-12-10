# Báo cáo Change Request 02

**2026-12-09 · Reading First, Listening Later.** CR-02 cập nhật hồ sơ, yêu cầu và kế hoạch. Mini Reading thuộc MVP theo lựa chọn của PO. TASK 04 cũ mới có tài nguyên DEMO Part 1, chưa có prototype bàn giao. TASK 04R có phạm vi Reading riêng và chưa bắt đầu.

## Những mâu thuẫn đã xử lý

| Trước CR-02 | Áp dụng từ CR-02 |
| --- | --- |
| Full L&R 200 câu, audio và DEMO Part 1–7 nằm ở MVP. | Full Reading 100 câu/75 phút và DEMO 30/16/54 ở MVP. Listening, audio và Full L&R giữ ở Phase 2. |
| Đường điểm tổng 990, Analytics đầy đủ dự kiến để sau. | Analytics Reading và mục tiêu/biểu đồ Reading ở MVP. Chỉ dữ liệu đủ điều kiện mới hiển thị Reading ước tính 5–495. Điểm tổng 990 thuộc Phase 2. |
| Mini Test chung chưa cụ thể theo Section. | Mini Reading ở MVP, do Admin cấu hình bằng preset, giữ nhóm và trả điểm thô. |
| Lộ trình cũ gắn TASK 04 với repo/thiết kế cũ và ADR-001 với TASK 07. | 04R thiết kế Reading, 05R kế nhiệm phạm vi kiến trúc/ADR-001. PO duyệt ADR-001 tại mốc kiến trúc. Nghiên cứu repo có thể là đầu vào có mục tiêu của 05R khi cần. |
| Admin/Import phải trước runtime, danh sách task đặt 12R sau các engine. | Kéo đường import → validate → preview → publish DEMO tối thiểu của 12R lên sau 06R; hoàn thiện Admin tại 12R. |
| Chữa đề, phiên bản, Guest và nghiên cứu Listening có nhiều yêu cầu dùng chung. | Giữ yêu cầu dùng chung và toàn bộ nghiên cứu Listening; bổ sung dịch câu/passage, giải thích từng phương án và evidence highlight cho Reading. |

## Hồ sơ bàn giao

- Mới: [phạm vi](READING_FIRST_SCOPE.md), [yêu cầu và nghiệm thu MVP](READING_MVP_REQUIREMENTS.md), [backlog Listening](LISTENING_PHASE_2_BACKLOG.md), [lộ trình](READING_IMPLEMENTATION_ROADMAP.md) và báo cáo này.
- Quản trị: [Master Plan](../03_MASTER_PLAN.md), [Feature Backlog](../02_FEATURE_BACKLOG.md), [Acceptance Criteria](../05_ACCEPTANCE_CRITERIA.md), [Project Progress](../07_PROJECT_PROGRESS.md), [Risk Register](../06_RISK_REGISTER.md), [Decision Log](../08_DECISION_LOG.md). README, Vision/Scope, Task Breakdown, ma trận công cụ và Workspace Rules dẫn về phạm vi hiện hành.
- PRD: [tổng quan](01_PRODUCT_REQUIREMENTS_DOCUMENT.md), [FR](02_FUNCTIONAL_REQUIREMENTS.md), [NFR](03_NON_FUNCTIONAL_REQUIREMENTS.md), [BR](04_BUSINESS_RULES.md), [trang](06_PAGE_INVENTORY.md), [stories](07_USER_STORIES.md), [RTM](08_REQUIREMENTS_TRACEABILITY_MATRIX.md), [MVP](09_MVP_SCOPE.md), [DEMO](10_DEMO_DATA_REQUIREMENTS.md), [roadmap](11_IMPLEMENTATION_ROADMAP.md) và [quyết định mở](12_OPEN_DECISIONS.md). Báo cáo TASK 03 giữ lịch sử và liên kết sang CR-02.

## Điều kiện bắt đầu TASK 04R

PO xác nhận G2.4, duyệt hoặc xác nhận tình trạng G3 đối với PRD đã cập nhật bằng CR-02, và cho phép bắt đầu TASK 04R. Nhóm thiết kế dùng phạm vi Reading, R-AC-01–05, NFR và quyết định mở làm đầu vào. Quyền Guest, xử lý delta đến trễ và các lựa chọn công nghệ vẫn theo hồ sơ quyết định tương ứng. Kiểm tra của CR-02 là kiểm tra hồ sơ. Nghiệm thu ứng dụng ở 13R sau khi có sản phẩm.


## Kiểm tra hồ sơ

Đã đối chiếu năm tài liệu mới, 24 mã FR/US/dòng RTM, ca R-AC-01–05, cơ cấu DEMO 30/16/54, hai phần của 12R và liên kết Markdown nội bộ trong hồ sơ sản phẩm/quản trị. Chưa có kiểm thử ứng dụng hoặc nghiệm thu phát hành. Workspace chưa có Git nên kiểm tra dựa trên các tệp hiện có.
