# 13 — PRD Acceptance Report

**Hồ sơ bàn giao TASK 03 · 2026-12-09 · Chờ Product Owner duyệt G3.**

Phạm vi và số liệu ở báo cáo này ghi tại thời điểm bàn giao TASK 03. Xem [CR-02](CHANGE_REQUEST_02_REPORT.md) để lấy yêu cầu Reading và điều kiện bắt đầu 04R hiện hành.

PRD xác lập nền tảng chuyên luyện TOEIC Listening & Reading với 24 nhóm FR, 29 trang, ba nhóm người dùng và vòng đời phiên/bài thi có version. MVP ưu tiên vòng luyện/chữa và đường nhập đề qua Admin. Sổ câu sai, từ vựng, báo lỗi, lịch sử và dashboard cơ bản hoàn thiện MVP; Analytics, gợi ý cá nhân đầy đủ và các tối ưu ôn tập nằm ở các pha sau.

| Mã | Tiêu chí bàn giao | Kết quả rà soát tài liệu |
| --- | --- | --- |
| AC-T03-01 | PRD thống nhất, Vision, phạm vi, nhóm người dùng và đặc tả module | Đủ. [01 PRD](01_PRODUCT_REQUIREMENTS_DOCUMENT.md), [02 Functional Requirements](02_FUNCTIONAL_REQUIREMENTS.md) |
| AC-T03-02 | NFR đo được và có điều kiện kiểm thử | Đủ sáu nhóm. Các giá trị đề xuất xuất hiện trong [03 NFR](03_NON_FUNCTIONAL_REQUIREMENTS.md). |
| AC-T03-03 | Quy tắc, phân quyền và trang | Đủ 21 BR, 3 nhóm và 29 trang. [04 Business Rules](04_BUSINESS_RULES.md), [05 Roles](05_USER_ROLES_AND_PERMISSIONS.md), [06 Page Inventory](06_PAGE_INVENTORY.md) |
| AC-T03-04 | Stories, acceptance criteria, RTM và nguồn chứng cứ | Đủ 24 US/AC/TC theo FR, có mã rule, nguồn và task. [07 User Stories](07_USER_STORIES.md), [08 RTM](08_REQUIREMENTS_TRACEABILITY_MATRIX.md) |
| AC-T03-05 | Ưu tiên, MVP, khả năng mở rộng và DEMO | Đủ P0–P3 và ba pha. Đặc tả Full 200, Mini, Practice, dữ liệu đúng/sai. [09 MVP](09_MVP_SCOPE.md), [10 DEMO](10_DEMO_DATA_REQUIREMENTS.md) |
| AC-T03-06 | Lộ trình, phụ thuộc, quyết định/mâu thuẫn | Đủ 5 Waves, lát cắt DEMO, 10 mục OD. [11 Roadmap](11_IMPLEMENTATION_ROADMAP.md), [12 Open Decisions](12_OPEN_DECISIONS.md) |
| AC-T03-07 | Framework First, đồng bộ quản trị và tôn trọng gate | Tài liệu tách nội dung khỏi mã, giữ ADR-001 ở TASK 07 và đồng bộ README/docs 00–08. [Master Plan](../03_MASTER_PLAN.md), [Progress](../07_PROJECT_PROGRESS.md), [Decision Log](../08_DECISION_LOG.md) |

**Quy tắc cần PO xem ở G3.** Ghép quyền phiên ẩn danh với chấm phía máy chủ, thời gian Full/Practice/Mini, dữ liệu offline lúc hết hạn, quy tắc chữa sau nộp, phân kỳ MVP/Phase 2 và quy trình nhập/xuất bản. Các quan sát mâu thuẫn hoặc chưa xác minh nằm trong [Open Decisions](12_OPEN_DECISIONS.md); các ca thực thi mang mã dự kiến và được chạy sau khi có sản phẩm.

**Điều kiện chuyển TASK 04.** PO rà 13 tài liệu, duyệt G3 theo AC-T03-01–07, xác nhận trạng thái G2.4 còn chờ và cho phép bắt đầu TASK 04. Việc nghiên cứu repo, UI chi tiết, khởi tạo framework/DB và hiện thực sản phẩm thuộc các giai đoạn sau.
