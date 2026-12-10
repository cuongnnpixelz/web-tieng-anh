# 01 — Product Requirements Document

**TOEIC Practice · TASK 03 · 2026-12-09 · Bản trình G3 cập nhật theo CR-02**

## Tầm nhìn

TOEIC Practice phục vụ người Việt luyện TOEIC Listening & Reading, từ người muốn thử một đề đến học viên cần luyện Part yếu và theo dõi tiến độ dài hạn. Người học cần biết đề gồm những gì, điều kiện làm bài, tiến trình đã lưu ở đâu và phần nào cần ôn tiếp. Product Owner cần đưa đề mới vào kho mà không phải nhờ sửa và triển khai lại ứng dụng.

Luồng chính là **Chọn đề → Cấu hình → Làm bài → Nộp → Chấm → Chữa → Ôn tập → Theo dõi tiến bộ**. Guest có thể bắt đầu với DEMO/đề công khai được cấp quyền. Learner có lịch sử và dữ liệu học tập cá nhân. Administrator quản lý nội dung, kiểm tra và xuất bản, theo dõi báo lỗi và quản lý tài khoản theo [Role-Permission Matrix](05_USER_ROLES_AND_PERMISSIONS.md).

Các bước vào thi của hai website tham khảo có cổng đăng nhập trong phạm vi đã quan sát. Chế độ Guest của dự án giảm bước bắt đầu. Phiên bản đề bất biến, nhập đề qua Admin và khả năng chữa khi nội dung bổ sung còn thiếu là yêu cầu riêng của sản phẩm. Hành vi bên trong phòng thi/chữa đề của hai site và hệ thống Admin riêng tư có mức bằng chứng được ghi ở [RTM](08_REQUIREMENTS_TRACEABILITY_MATRIX.md). PRD sử dụng [hồ sơ nghiên cứu hoàn tất](../../research/final/10_RESEARCH_ACCEPTANCE_REPORT.md), phạm vi [CR-01](../08_DECISION_LOG.md) và yêu cầu PO của TASK 03.

## Phạm vi

**Phase 1 phát hành TOEIC Reading.** Full Reading Test gồm 100 câu trong 75 phút, với Part 5–7 theo phân bổ 30/16/54. Practice một/nhiều Part và Mini Reading theo preset thuộc MVP. Dashboard, lịch sử, Analytics Reading và Admin/Import hoàn chỉnh thuộc Phase 1. [Phạm vi CR-02](READING_FIRST_SCOPE.md) · [Yêu cầu MVP](READING_MVP_REQUIREMENTS.md).

| Nhóm | Yêu cầu |
| --- | --- |
| Nền tảng và khám phá | FR-01 Application Shell, FR-02 Authentication, FR-03 Personal Dashboard, FR-04 Test Library |
| Làm bài | FR-05 Exam Configuration, FR-06 Test Engine, FR-07 Question Renderer, FR-08 Audio Engine (Phase 2), FR-09 Timer Engine, FR-10 Session Engine, FR-11 Submission Manager |
| Chấm và ôn tập | FR-12 Scoring Engine, FR-13 Review Engine, FR-14 Wrong Answer Notebook, FR-15 Vocabulary Bookmark |
| Theo dõi | FR-16 Test History, FR-17 Analytics |
| Quản trị | FR-18 Admin Dashboard, FR-19 Content Management, FR-20 Media Management, FR-21 Import Engine, FR-22 Data Validation, FR-23 Publishing & Versioning, FR-24 Question Reporting |

Phạm vi dài hạn giữ Listening Part 1–4 và Full TOEIC L&R. Audio, transcript Listening, bài 200 câu và điểm tổng 990 thuộc [Phase 2](LISTENING_PHASE_2_BACKLOG.md). FR mô tả hành vi sản phẩm; M00–M24 giữ mã gói triển khai CR-01. Hệ thống bao gồm web responsive tiếng Việt, đề tiếng Anh, Admin và dữ liệu kiểm thử. Khóa học tiếng Anh, Speaking & Writing, luyện giao tiếp, mạng xã hội, ứng dụng native, thanh toán MVP và sản xuất ngân hàng đề thật thuộc ngoài phạm vi TASK 03/MVP. PO bổ sung nội dung được cấp quyền qua Admin.

## Hợp đồng dữ liệu bắt buộc

- Nguồn nội dung là dữ liệu do Admin soạn hoặc nhập hàng loạt. Bộ đề, câu hỏi, lựa chọn, đáp án, audio, ảnh, đoạn văn, transcript, bản dịch, lời giải và bảng quy đổi đều được lưu và quản trị như dữ liệu. Mã ứng dụng thực thi luật cấu trúc chuẩn (Part, số câu, loại lựa chọn, thời lượng và nguyên tắc chấm).
- Collection/Test dẫn đến test_version hiện hành. Một version có Section/Part/Group/Question/Option, Passage theo thứ tự, ảnh/bảng, enrichment, Evidence Reference và answer key. Mô hình có thể bổ sung Section Listening và Audio Asset ở Phase 2. Engine nhận nội dung phù hợp quyền. Khóa đáp án và dữ liệu chữa đề được giữ phía máy chủ trước khi hoàn tất nộp.
- Admin sửa Draft, nhập (Excel/JSON), kiểm tra và Publish. Mỗi publish gắn snapshot nội dung bất biến. Phiên, kết quả, chữa đề, sổ câu và báo lỗi giữ tham chiếu tới bản đã dùng; kết quả quy đổi giữ version bảng. Mọi sửa đổi nội dung đã publish tạo phiên bản mới. Asset còn tham chiếu được bảo toàn.
- Bộ DEMO tự tạo đi qua cùng quy trình nhập/kiểm/xuất bản và cùng runtime với đề mới. Mọi dữ liệu mẫu có nhãn DEMO/TEST DATA; bộ khung có thể nghiệm thu trước khi PO cung cấp đề thật. [DEMO Data Requirements](10_DEMO_DATA_REQUIREMENTS.md).

## Tiêu chí thành công

| Tiêu chí sản phẩm | Kiểm chứng khi phát hành MVP |
| --- | --- |
| Người học hoàn thành chu trình luyện cốt lõi | Tất cả ca P0/P1 trong phạm vi MVP đạt; Guest hoàn thành Full Reading DEMO không cần tài khoản, Learner hoàn thành Practice/Mini Reading, xem lịch sử/Analytics và luyện lại câu sai. |
| PO tự đưa bài mới lên kho | Một Full Reading Test mới tự tạo được import, kiểm tra, publish, làm, chấm và chữa hoàn chỉnh, không sửa code hay tái triển khai. |
| Kết quả đáng tin cậy | Vector điểm DEMO đạt 100%; một phiên chỉ có một kết quả, phiên bản mới không làm lệch lịch sử; không mất đáp án đã xác nhận lưu trong phạm vi kiểm thử NFR-02. |
| Người dùng có thể thao tác trong điều kiện dự kiến | Đạt các mục tiêu hiệu năng, bàn phím, trạng thái lỗi và responsive được PO thống nhất tại [NFR](03_NON_FUNCTIONAL_REQUIREMENTS.md). |

Các tiêu chí trên là tiêu chí phát hành, khác với kiểm tra bàn giao tài liệu tại [G3](13_PRD_ACCEPTANCE_REPORT.md). Mục tiêu sử dụng thực tế và tải sản xuất chờ PO xác nhận tại OD-08.

## Chỉ mục triển khai

- [FR](02_FUNCTIONAL_REQUIREMENTS.md), [NFR](03_NON_FUNCTIONAL_REQUIREMENTS.md), [Business Rules](04_BUSINESS_RULES.md).
- [Vai trò](05_USER_ROLES_AND_PERMISSIONS.md), [29 trang](06_PAGE_INVENTORY.md), [User Stories](07_USER_STORIES.md), [RTM](08_REQUIREMENTS_TRACEABILITY_MATRIX.md).
- [MVP và các pha](09_MVP_SCOPE.md), [DEMO](10_DEMO_DATA_REQUIREMENTS.md), [Roadmap](11_IMPLEMENTATION_ROADMAP.md), [Quyết định mở](12_OPEN_DECISIONS.md), [Báo cáo TASK 03](13_PRD_ACCEPTANCE_REPORT.md) và [báo cáo CR-02](CHANGE_REQUEST_02_REPORT.md).
