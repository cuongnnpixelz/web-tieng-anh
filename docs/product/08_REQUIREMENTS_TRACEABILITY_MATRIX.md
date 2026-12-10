# 08 — Requirements Traceability Matrix

**Nguồn:** Mọi FR-01–24 đều do PO yêu cầu tại TASK 03 §VI. CR-01 xác lập phạm vi framework, kho dữ liệu tách rời và versioning. `ĐC` là đối chiếu quan sát/mô tả công khai; `KC` là chức năng runtime bị cổng đăng nhập nên chưa xác minh; `NC` là đầu vào thiết kế từ nghiên cứu; `RI` là khu vực riêng tư, không có bằng chứng trực tiếp. Các số liệu NFR và phương án còn mở là đề xuất của nhóm. Nhãn bằng chứng chỉ áp dụng trong phạm vi ghi ở nguồn.

- CMP-01–10 tại [Feature Comparison](../../research/final/02_FEATURE_COMPARISON_MATRIX.md).
- EV-01–04 tại [Evidence Index 02.1](../../research/02.1-test-library-and-exam-engine/09_EVIDENCE_INDEX.md), EV-2.2-01/02 tại [Evidence Index 02.2](../../research/02.2-audio-timer-session/11_EVIDENCE_INDEX.md), EV-2.3-01 tại [Evidence Index 02.3](../../research/02.3-scoring-and-review/13_EVIDENCE_INDEX.md).
- `AC-nn` nằm trong `US-nn` ở [User Stories](07_USER_STORIES.md). Mã `TC` là ca dự kiến, trạng thái `Đặc tả` nghĩa là đã có yêu cầu và chưa chạy ca thử. Thiết kế ở 04R, kiến trúc ở 05R, triển khai theo bảng và kiểm chứng tích hợp ở 13R. CR-02 xác lập phạm vi Reading; [Phase 2](LISTENING_PHASE_2_BACKLOG.md) giữ các phần Listening của FR dùng chung.

| Requirement ID | Module | Story | Business Rule ID | Nguồn PO / Research Evidence ID | Ưu tiên | Acceptance Criteria | Test Case ID | Implementation Task | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| FR-01 | Application Shell | US-01 | BR-01 | PO §VI · ĐC CMP-02 | P0 | AC-01 | TC-FR-01 | 06R · M01,M02 | Đặc tả |
| FR-02 | Authentication | US-02 | BR-02 | PO §VI · ĐC EV-02, EV-04 | P0 | AC-02 | TC-FR-02 | 06R · M03,M24 | Đặc tả |
| FR-03 | Personal Dashboard | US-03 | BR-19, BR-20 | PO §VI · NC CMP-09 | P1 | AC-03 | TC-FR-03 | 11R · M04 | Đặc tả |
| FR-04 | Test Library | US-04 | BR-01, BR-02, BR-17 | PO §VI · ĐC CMP-01, CMP-02, CMP-03 | P0 | AC-04 | TC-FR-04 | 07R · M05 | Đặc tả |
| FR-05 | Exam Configuration | US-05 | BR-02, BR-03, BR-04, BR-05, BR-09 | PO §VI · ĐC EV-01, EV-03, EV-04 | P0 | AC-05 | TC-FR-05 | 07R · M06 | Đặc tả |
| FR-06 | Test Engine | US-06 | BR-05, BR-08, BR-09, BR-10 | PO §VI · KC CMP-06 | P0 | AC-06 | TC-FR-06 | 07R · M07 | Đặc tả |
| FR-07 | Question Renderer | US-07 | BR-06, BR-13 | PO §VI · KC CMP-06 | P0 | AC-07 | TC-FR-07 | 07R/10R · M07,M12 | Đặc tả |
| FR-08 | Audio Engine | US-08 | BR-07, BR-08, BR-09 | PO §VI · ĐC EV-03 (hướng dẫn công khai) | Phase 2 | AC-08 | TC-FR-08 | Phase 2 · L2-02 · M08 | Hoãn tới Listening |
| FR-09 | Timer Engine | US-09 | BR-03, BR-04, BR-08, BR-09, BR-10 | PO §VI · ĐC EV-01, EV-03, EV-04 (cấu hình) | P0 | AC-09 | TC-FR-09 | 08R · M09 | Đặc tả |
| FR-10 | Session Engine | US-10 | BR-02, BR-08, BR-09, BR-10, BR-17 | PO §VI · NC EV-2.2-01, EV-2.2-02 (chỉ trạng thái công khai) | P0 | AC-10 | TC-FR-10 | 08R · M10 | Đặc tả |
| FR-11 | Submission Manager | US-11 | BR-08, BR-09, BR-10 | PO §VI · KC CMP-07 | P0 | AC-11 | TC-FR-11 | 09R · M11 | Đặc tả |
| FR-12 | Scoring Engine | US-12 | BR-11, BR-12, BR-18 | PO §VI · ĐC CMP-07, EV-2.3-01 (thang điểm) | P0 | AC-12 | TC-FR-12 | 09R · M11 | Đặc tả |
| FR-13 | Review Engine | US-13 | BR-02, BR-06, BR-13 | PO §VI · ĐC CMP-08 (mô tả công khai) | P0 | AC-13 | TC-FR-13 | 10R · M12 | Đặc tả |
| FR-14 | Wrong Answer Notebook | US-14 | BR-14, BR-19 | PO §VI · ĐC EV-01 (lối tắt công khai) | P1 | AC-14 | TC-FR-14 | 11R · M13 | Đặc tả |
| FR-15 | Vocabulary Bookmark | US-15 | BR-13, BR-19 | PO §VI · ĐC EV-01 (lối tắt công khai) | P1 | AC-15 | TC-FR-15 | 11R · M14 | Đặc tả |
| FR-16 | Test History | US-16 | BR-09, BR-10, BR-17, BR-19 | PO §VI · ĐC EV-01 (lối tắt công khai) | P1 | AC-16 | TC-FR-16 | 11R · M15 | Đặc tả |
| FR-17 | Analytics | US-17 | BR-11, BR-12, BR-20 | PO §VI · NC CMP-09 | P1 | AC-17 | TC-FR-17 | 11R · M16 | Đặc tả |
| FR-18 | Admin Dashboard | US-18 | BR-02, BR-17, BR-21 | PO §VI · RI CMP-10 (hệ thống riêng tư) | P1 | AC-18 | TC-FR-18 | 12R · M17,M24 | Đặc tả |
| FR-19 | Content Management | US-19 | BR-06, BR-16, BR-17 | PO §VI · RI CMP-10 (hệ thống riêng tư) | P0 | AC-19 | TC-FR-19 | 12R · M18,M19 | Đặc tả |
| FR-20 | Media Management | US-20 | BR-06, BR-15, BR-17 | PO §VI · RI CMP-10 (hệ thống riêng tư) | P0 | AC-20 | TC-FR-20 | 12R · M20 | Đặc tả |
| FR-21 | Import Engine | US-21 | BR-15, BR-16 | PO §VI · RI CMP-10 (hệ thống riêng tư) | P0 | AC-21 | TC-FR-21 | 12R · M21 | Đặc tả |
| FR-22 | Data Validation | US-22 | BR-06, BR-15, BR-16, BR-18 | PO §VI · RI CMP-10 (hệ thống riêng tư) | P0 | AC-22 | TC-FR-22 | 12R · M22 | Đặc tả |
| FR-23 | Publishing & Versioning | US-23 | BR-16, BR-17, BR-18 | PO §VI · RI CMP-10 (hệ thống riêng tư) | P0 | AC-23 | TC-FR-23 | 12R · M18,M22,M24 | Đặc tả |
| FR-24 | Question Reporting | US-24 | BR-02, BR-17, BR-21 | PO §VI · RI CMP-10 (hàng đợi riêng tư) | P1 | AC-24 | TC-FR-24 | 12R · M23 | Đặc tả |

## Yêu cầu xuyên module

| Phạm vi | Nguồn | Thiết kế / triển khai | Ca kiểm chứng | Trạng thái |
| --- | --- | --- | --- | --- |
| NFR-01–06 | PO §VIII, CR-01, [PRD Input](../../research/final/09_PRD_INPUT.md) | 04R–12R theo chủ sở hữu tại [NFR](03_NON_FUNCTIONAL_REQUIREMENTS.md) | TC-NFR-01–06 · 13R | Mục tiêu đề xuất |
| Dữ liệu tách rời, phiên bản bất biến | PO §X, CR-01 | 05R · hợp đồng dữ liệu; 06R/12R · M00, M18–M22, M24 | TC-E2E-01, TC-FR-23 | Đặc tả |
| Full Reading Test và bộ DEMO | PO §XI, CR-01 | 05R · hợp đồng; 06R/12R · M00 | TC-DEMO-01–06 theo [DEMO](10_DEMO_DATA_REQUIREMENTS.md) | Đặc tả |
| Phân quyền và trang | PO §V, §IX | 04R · sitemap/flows; 06R–12R · module trong inventory | TC-FR-01/02/04/18 và AC từng trang ở [Inventory](06_PAGE_INVENTORY.md) | Đặc tả |
| Nhập đề mới và luyện xuyên suốt | PO §X, CR-01 | 06R–13R · các module Reading, trừ M08 | TC-E2E-01 · [Roadmap](11_IMPLEMENTATION_ROADMAP.md) | Đặc tả |

Ca nghiệm thu Reading liên chức năng: [R-AC-01–05](READING_MVP_REQUIREMENTS.md#nghiệm-thu-phase-1).

## Bằng chứng thiết kế TASK 04R

Các dòng sau là bằng chứng prototype, tách với trạng thái triển khai và kiểm thử sản phẩm trong RTM ở trên.

| Phạm vi | FR/NFR | Ca 04R | Bằng chứng |
| --- | --- | --- | --- |
| Shell và kho, detail, chọn Full/Practice/Mini | FR-01/04/05 | V-01 | [Sitemap và user flow](../design/reading/04_READING_SITEMAP_AND_USER_FLOW.md) |
| Câu Part 5–7, cờ, điều hướng, timer, lưu cục bộ | FR-06/07/09/10 | V-02/03 | [Báo cáo và ảnh phòng thi](../design/reading/12_VERIFICATION_REPORT.md) |
| Nộp, chấm và chữa, lịch sử/Analytics và sổ | FR-03/11–17/24 | V-04 | [Kết quả và Review](../design/reading/08_RESULT_AND_REVIEW_SPEC.md) |
| Editor, import, validation, preview, publish | FR-18–23 | V-05 | [Admin](../design/reading/09_ADMIN_INTERFACE_SPEC.md) |
| Bàn phím, viewport, tương phản token | NFR-04 | V-06 | [Báo cáo 04R](../design/reading/12_VERIFICATION_REPORT.md) |

Auth và quyền thật (FR-02) chưa được kiểm ở 04R. FR-08 vẫn ở Listening Phase 2.

## Bằng chứng thiết kế kỹ thuật TASK 05R

| Phạm vi | ID | Đặc tả | Kiểm chứng tương lai |
| --- | --- | --- | --- |
| Auth, kho, config, renderer và dữ liệu pin | FR-02/04–07 | [API](../architecture/10_API_SPECIFICATION.md), [Engine](../architecture/11_TEST_ENGINE_DESIGN.md), [DB](../architecture/06_DATABASE_SCHEMA.md) | 06R/07R, C01 |
| Deadline, revision, khóa nộp, điểm và Review | FR-09–13 | [Timer/Session](../architecture/12_TIMER_AND_SESSION_DESIGN.md), [Scoring](../architecture/13_SCORING_ENGINE_DESIGN.md), [Review](../architecture/14_REVIEW_ENGINE_DESIGN.md) | TC-FR-09–13 và TC-E2E-01 |
| History, Analytics, sổ và báo cáo | FR-03/14–17/24 | [Review](../architecture/14_REVIEW_ENGINE_DESIGN.md), [API](../architecture/10_API_SPECIFICATION.md) | TC-FR-03/14–17/24 |
| CMS, import, versioning và publish | FR-18–23 | [Import](../architecture/15_ADMIN_AND_IMPORT_DESIGN.md), [Versioning](../architecture/09_TEST_VERSIONING.md) | TC-FR-18–23, TC-DEMO-04/05, TC-E2E-01 |
| NFR và Listening | NFR-01–06, FR-08 | [Hiệu năng](../architecture/17_PERFORMANCE_ARCHITECTURE.md), [Testing](../architecture/19_TESTING_STRATEGY.md), [Phase 2](../architecture/20_LISTENING_EXTENSIBILITY.md) | Ca thực thi 13R hoặc Phase 2 |

C01 là lát cắt seed/manifest kiểm ở 07R, tham chiếu [lộ trình](../architecture/21_IMPLEMENTATION_PLAN.md). Trạng thái 05R là đặc tả chờ duyệt.
