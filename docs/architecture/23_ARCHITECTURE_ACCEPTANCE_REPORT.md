# 23 — Bàn giao kiến trúc TASK 05R

**2026-12-09 · Hồ sơ hoàn tất · Chờ Product Owner duyệt.** Baseline thiết kế là prototype Reading 04R và PRD CR-02. 04R, G2.4 và G3 giữ nguyên trạng thái phê duyệt trong hồ sơ. Chỉ mở 05R theo chỉ thị của PO.

## Hồ sơ và độ phủ

| Tiêu chí 05R | Bằng chứng đã bàn giao |
| --- | --- |
| So sánh stack và đề xuất | [01 Tech Stack](01_TECH_STACK_DECISION.md) và [22 ADR](22_ARCHITECTURE_DECISION_RECORDS.md) có ba phương án, ma trận trọng số và ADR-001 Proposed. Giá và runtime được đối chiếu nguồn chính thức. |
| Repo và license | [02 Repository Research](02_REPOSITORY_RESEARCH.md) bao phủ 14 nhóm kỹ thuật, license, tệp tham chiếu và metadata push. Moodle là tài liệu tham khảo hữu ích nhất cho lifecycle attempt, question engine và scoring. |
| Kiến trúc, module, thư mục | [03 System](03_SYSTEM_ARCHITECTURE.md), [04 Dependencies](04_MODULE_DEPENDENCY_MAP.md), [05 Structure](05_PROJECT_STRUCTURE.md) có đủ sáu sơ đồ kiến trúc và ranh giới. |
| Schema, ERD, Part/Passage, version | [06 Schema](06_DATABASE_SCHEMA.md), [07 ERD](07_ERD.md), [08 Content Model](08_QUESTION_AND_PASSAGE_MODEL.md), [09 Versioning](09_TEST_VERSIONING.md), [DDL nháp](../../database/schema-draft.sql). |
| Hợp đồng API | [10 API](10_API_SPECIFICATION.md), [OpenAPI 3.1](../../contracts/openapi.yaml) với 63 operation. |
| Test, Timer/Session, Scoring, Review | [11 Engine](11_TEST_ENGINE_DESIGN.md), [12 Timer/Session](12_TIMER_AND_SESSION_DESIGN.md), [13 Scoring](13_SCORING_ENGINE_DESIGN.md), [14 Review](14_REVIEW_ENGINE_DESIGN.md). |
| Admin và Import | [15 Import](15_ADMIN_AND_IMPORT_DESIGN.md), [JSON Schema](../../contracts/reading-import.schema.json), [DEMO package](../../templates/reading-import-example.json). Có bảng ánh xạ worksheet và luồng rollback Draft. |
| Bảo mật, hiệu năng, chi phí | [16 Security](16_SECURITY_ARCHITECTURE.md), [17 Performance](17_PERFORMANCE_ARCHITECTURE.md), [18 Cost](18_DEPLOYMENT_AND_COST.md), [.env.example](../../.env.example). Ba kịch bản 100/1.000/10.000 MAU. |
| Testing, Listening, lộ trình | [19 Testing](19_TESTING_STRATEGY.md), [20 Listening](20_LISTENING_EXTENSIBILITY.md), [21 Implementation](21_IMPLEMENTATION_PLAN.md). 06R seed DEMO, lát cắt 12R trước 07R, End-to-End qua 10R. |

## Kiểm chứng đã thực hiện

- Đọc PRD, 04R handoff và source prototype cục bộ. Code Review Graph MCP bị chặn bởi policy phê duyệt; CLI thay thế trả 0 community. Dùng source trực tiếp để đối chiếu mock localStorage, validation và submit. Chưa có code production để lập đồ thị runtime.
- JSON Schema Draft 2020-12 hợp lệ; gói mẫu đạt validator và kiểm liên kết Part 6 marker, Part 7 passage, key, evidence và Mini. Năm fixture lỗi hình dạng bị từ chối. Đây là kiểm bản đặc tả, không phải chạy Import Engine.
- Dùng schema chính thức OpenAPI 3.1 để validate hợp đồng; kiểm thêm duplicate YAML key, định danh 63 operation, local refs, path parameter, authorization/CSRF và projection không có trường riêng.
- DDL có 43 bảng. Đã kiểm tĩnh dấu ngoặc, bảng/cột đích FK và unique PK của submission/result theo session. Chưa chạy parse/transaction trên PostgreSQL. Không khởi tạo database, framework hay hosting.
- NFR, Security, RLS, tải và restore chỉ có ca/kế hoạch cho 06R–13R. Các giá niêm yết là ảnh chụp thời điểm, chưa có đo tải hoặc chi phí production.

## Quyết định và rủi ro còn mở

PO đã xác nhận mục tiêu 50 USD/tháng tính riêng domain, server-only accepted-before-deadline và hoãn hợp nhất Guest. Stack vẫn cần phê duyệt, cũng như retention, chi phí overage/worker/SMTP, MFA Admin và giới hạn Practice/import. Lát cắt deploy có dư địa phí nền $5 theo giả định một seat/một Micro; spike tải và khả năng kéo worker ra host riêng có thể đổi con số. [Rủi ro](../06_RISK_REGISTER.md) · [ADR](22_ARCHITECTURE_DECISION_RECORDS.md).

**Điều kiện mở 06R.** PO duyệt ADR-001, các mặc định có ảnh hưởng MVP và cho phép mở Foundation. Chốt versions và kiểm tương thích/hỗ trợ trước khi pin dependency. Chưa thực hiện TASK 06R.
