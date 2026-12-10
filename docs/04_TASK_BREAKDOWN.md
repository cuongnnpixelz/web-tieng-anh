# 04 — Task Breakdown (`v0.2 — CR-01`)

> **Quy ước kế thừa**: Mỗi subtask kế thừa thuộc tính *Điều kiện tiên quyết, Skill, MCP/Công cụ, Rủi ro, Điều kiện chuyển tiếp* từ TASK cha trong `03_MASTER_PLAN.md`, trừ khi ghi đè cụ thể.

---

## TASK 01 — Kiểm chứng môi trường nghiên cứu *(Đã hoàn thành — `research/environment/01..11`)*
- `01.01`–`01.07` đã hoàn thành thực nghiệm vào 2026-12-09 (xem `research/README.md`).

---

## TASK 02 — Nghiên cứu hợp nhất hai website

Hồ sơ 02.1–02.4 và research/final đã hoàn tất; G2.4 chờ xác nhận. [Báo cáo nghiên cứu](../research/final/10_RESEARCH_ACCEPTANCE_REPORT.md).

## TASK 03 — Product Requirements Document

1. Kế thừa yêu cầu PO, CR-01 và bằng chứng.
2. Đặc tả FR/NFR, vai trò, quy tắc, trang và stories.
3. Truy vết AC/TC, phân kỳ và đặc tả DEMO.
4. Lộ trình, quyết định mở, đồng bộ hồ sơ và [báo cáo G3](product/13_PRD_ACCEPTANCE_REPORT.md).

## Phân rã hiện hành — CR-02

Dùng [lộ trình Reading](product/READING_IMPLEMENTATION_ROADMAP.md) cho 04R–15R và [RTM](product/08_REQUIREMENTS_TRACEABILITY_MATRIX.md) để tra FR đến task/module. 12R làm lát cắt pipeline trước 07R và hoàn thiện phần Admin còn lại trước 13R.

## Tư liệu kế hoạch CR-01 trước CR-02

Phần dưới giữ mã module và tiêu chí cũ làm tham khảo dài hạn. Phân kỳ, số câu, công nghệ, ngày triển khai và tiêu chí Reading lấy theo CR-02.

## TASK 05, TASK 06, TASK 07 *(Cập nhật trọng tâm `CR-01`)*
- **TASK 05**: Mốc PRD cũ đã chuyển vào TASK 03. Mục đích sau G4 chờ PO xác định (OD-10).
- **TASK 06**: Sitemap (`06.01`) → User Flows gồm cả Admin Import/Versioning (`06.02`) → Wireframes (`06.03`) → Design System (`06.04`) → Responsive (`06.05`) → HTML Prototype (`06.06`) → A11y (`06.07`).
- **TASK 07**: `ADR-001` Tech Stack (`07.01`) → FE/BE Architecture (`07.02`) → **Data Model đa hình + `test_version` bất biến (`07.03`, `12a_DATA_MODEL.md`)** → API Contract (`07.04`) → Auth/RBAC (`07.05`) → Đặc tả Engines & **Import/Validation Format (`07.06`, `12d_IMPORT_FORMAT.md`)** → Security & Perf Budget (`07.07`).

---

## TASK 08 — Lập trình Độc lập 24 Module (`M00` + `M01`–`M24` theo 5 Waves)

> Mỗi module có bản kế hoạch triển khai riêng tại `docs/superpowers/plans/`, chạy TDD (test trước, code sau), pass Code Review và xác minh **0 hardcode dữ liệu đề thi**.

```mermaid
flowchart LR
  W1["Wave 1: Core & Security (M01,M02,M03,M24,M00)"] --> W2["Wave 2: Admin & Data Pipeline (M17-M22)"]
  W2 --> W3["Wave 3: Learner Runtime (M05-M10)"]
  W3 --> W4["Wave 4: Scoring, Review & Retention (M11-M14,M23)"]
  W4 --> W5["Wave 5: History & Dashboards (M15,M16,M04)"]
```

### Wave 1 — Nền tảng Ứng dụng, Design System, Bảo mật & Data Schema

| Mã | Module (`CR-01`) | Trách nhiệm độc lập | Phụ thuộc | Giao diện / Hợp đồng xuất ra | Tiêu chí nghiệm thu riêng |
| :-: | :--- | :--- | :-: | :--- | :--- |
| `M01` | **Application Shell** | Khung layout tổng thể, điều hướng Learner/Admin, error boundary, biến môi trường, observability cơ bản, trang thông tin/miễn trừ. | `G6`, `G7` | Shell layout, route guards, healthcheck | `AC-M01`: Build sạch, điều hướng hoạt động trên `375px` & `1280px`, `CodeGraph` đã khởi tạo. |
| `M02` | **Design System** | Design tokens, bảng màu, typography đọc đề dài, bộ UI primitives (Button, Modal, Tabs, Badge, Palette Cell, Toast, Skeleton). | `M01` | Tokens CSS + thư viện UI components | `AC-M02`: Đạt contrast WCAG 2.2 AA (`>= 4.5:1`), gắn nhãn trạng thái rõ (`DEMO`, `Flag`, `Done`). |
| `M03` | **Authentication** | Đăng ký, đăng nhập, đăng xuất, quản lý phiên làm việc an toàn. | `M01` | Auth middleware, `currentUser` context | `AC-M03`: Pass integration test login/logout/session expiry & bảo vệ route riêng tư. |
| `M24` | **Security & Permissions** | Phân quyền RBAC (`Learner`, `Editor`, `Admin`), RLS/chống IDOR, rate limiting, cơ chế cắt trường đáp án/lời giải ở mọi API phát đề. | `M03` | Policy guards, sanitizer DTO khi thi | `AC-M24`: Pass security test: Learner không truy cập được `/admin`, không đọc được `correct_option` khi bài chưa nộp. |
| `M00` | **Data Schema, Versioning & DEMO Seed** | Migration DB đa hình Part 1–7 (`test`, `test_version`, `part`, `question_group`, `question`, `option`, `media_asset`) + bộ sinh dữ liệu mẫu `DEMO / TEST DATA` (1 Full Test 200 câu + Practice + Mini Test). | `M01`, `M24` | DB schema, typed repositories, `seed:demo` | `AC-M00`: Migration sạch, seed thành công 200 câu mẫu đủ Part 1–7 (3 & 4 đáp án, nhóm audio/ảnh/đoạn văn) gắn nhãn `DEMO`. |

### Wave 2 — Hệ thống Quản trị & Pipeline Dữ liệu Hướng Dữ Liệu

| Mã | Module (`CR-01`) | Trách nhiệm độc lập | Phụ thuộc | Giao diện / Hợp đồng xuất ra | Tiêu chí nghiệm thu riêng |
| :-: | :--- | :--- | :-: | :--- | :--- |
| `M22` | **Data Validation Engine** | Bộ kiểm tra hợp lệ cấu trúc đề (Part 1–7, đủ câu/nhóm câu, đúng số phương án 3 hoặc 4, có đáp án đúng, media tham chiếu tồn tại, timestamp hợp lệ). | `M00` | `validateExamPackage()`, danh sách lỗi chi tiết theo dòng/câu | `AC-M22`: Pass 100% unit test với dữ liệu hợp lệ và các ca lỗi thiếu audio/ảnh/đáp án/sai số câu. |
| `M20` | **Media Management** | Upload, lưu trữ, gắn metadata (duration, mime, checksum) cho audio và hình ảnh; trả về URL động không hardcode. | `M00`, `M24` | Media CRUD API, upload helper | `AC-M20`: Upload/gắn/xóa audio & ảnh hoạt động; từ chối file sai định dạng/quá dung lượng. |
| `M18` | **Test Management** | CRUD bộ đề & bài thi; quản lý **vòng đời phiên bản đề (`test_version`: Draft → Validating → Ready → Published → Archived)**; tạo bản nháp v2 từ v1 đã xuất bản. | `M00`, `M22`, `M24` | Test & Version CRUD API | `AC-M18`: Không thể Publish đề chưa qua `M22`; sửa đề đã có lượt thi tự động tạo `test_version` mới không đè bản cũ. |
| `M19` | **Question Management** | CRUD câu hỏi đơn, nhóm câu hỏi dùng chung audio/ảnh/đoạn văn, 3/4 đáp án, transcript, bản dịch, lời giải. | `M18`, `M20` | Question & Group CRUD API | `AC-M19`: Tạo/sửa đầy đủ 7 dạng Part 1–7 (câu đơn & nhóm câu) gắn media từ `M20`. |
| `M21` | **Import Engine** | Excel/JSON và tham chiếu media; dry-run, lỗi dòng/trường, nhập nguyên tử vào Draft. | `M19`, `M22` | FR-21 | AC-M21: Import Full Test qua Admin; gói lỗi không ghi dở dang. |
| `M17` | **Admin Dashboard** | Tổng quan kho đề, số phiên bản đang hoạt động, lượt thi, và hàng đợi xử lý báo lỗi từ `M23`. | `M18`, `M21` | Admin home view & navigation | `AC-M17`: Hiển thị số liệu động từ DB và điều hướng tới toàn bộ chức năng quản trị. |

### Wave 3 — Kho đề & Hệ thống Thực thi Bài thi (Zero-Hardcode Learner Runtime)

| Mã | Module (`CR-01`) | Trách nhiệm độc lập | Phụ thuộc | Giao diện / Hợp đồng xuất ra | Tiêu chí nghiệm thu riêng |
| :-: | :--- | :--- | :-: | :--- | :--- |
| `M05` | **Test Library** | Hiển thị bộ đề/bài thi `Published` từ DB, gắn nhãn `DEMO` nếu `is_demo`, tìm kiếm, lọc theo loại/Part/trạng thái (`chưa làm / đang làm dở / đã làm`). | `M02`, `M18` | Test catalog pages & query API | `AC-M05`: Đề mới xuất bản ở `M18` tự động hiện ngay trên `M05` không cần sửa code. |
| `M06` | **Exam Configuration** | Màn hình chi tiết đề & chọn chế độ: Full Test (200 câu), Mini Test, Practice 1 hoặc nhiều Part, cấu hình thời gian/chế độ âm thanh. | `M05` | `createAttempt()` API & cấu hình phiên thi | `AC-M06`: Khởi tạo `Attempt` gắn đúng `test_version_id` hiện hành và tập câu hỏi tương ứng chế độ. |
| `M07` | **Test Engine** | Render động Part 1–7 (câu đơn, ảnh, nhóm câu chung audio, đoạn văn đơn/đa đoạn, 3 hoặc 4 lựa chọn), question palette, flag câu hỏi, nút nộp bài. | `M06` | Exam workspace UI | `AC-M07`: Hiển thị mượt Full Test 200 câu trên `375px` & `1280px`; payload nhận về không chứa đáp án đúng. |
| `M08` | **Audio Engine** | Phát audio từ metadata của `M20`: chế độ thi (tuần tự, khóa tua), chế độ luyện/chữa (tua, nhảy theo timestamp đoạn câu/nhóm câu), xử lý lỗi mạng khi tải audio. | `M07`, `M20` | AudioPlayer component & controller | `AC-M08`: Đúng hành vi Exam vs Practice mode; chuyển câu/Part không gây rò rỉ audio chạy ngầm song song. |
| `M09` | **Timer Engine** | Đếm ngược thời gian dựa trên `deadline_at` do server cấp (chống chỉnh đồng hồ máy), cảnh báo sắp hết giờ, kích hoạt tự động nộp bài khi hết giờ. | `M07` | Timer hook & auto-submit trigger | `AC-M09`: Reload trang thời gian còn lại tính chuẩn theo server; hết giờ tự động khóa và gửi yêu cầu nộp bài. |
| `M10` | **Session Persistence** | Lưu kép (dual-write): ghi tức thì `localStorage/IndexedDB` + đồng bộ nền idempotent lên server (`client_seq`); khôi phục câu đã chọn & flag khi reload/mất mạng. | `M07` | `syncAnswers()`, `resumeAttempt()` | `AC-M10`: E2E test chọn đáp án + flag → reload/mất mạng rồi có mạng lại → khôi phục 100% trạng thái. |

### Wave 4 — Chấm điểm, Chữa đề, Sổ ghi nhớ & Báo lỗi

| Mã | Module (`CR-01`) | Trách nhiệm độc lập | Phụ thuộc | Giao diện / Hợp đồng xuất ra | Tiêu chí nghiệm thu riêng |
| :-: | :--- | :--- | :-: | :--- | :--- |
| `M11` | **Scoring Engine** | Chấm tự động phía server dựa trên `test_version_id` của `Attempt`, quy đổi điểm TOEIC ước tính (bảng quy đổi đọc từ dữ liệu), phân tích L/R, từng Part & thời gian. | `M07`, `M10` | `submitAndScoreAttempt()`, Score Summary view | `AC-M11`: 100% pass unit test vector (0, 200, bỏ trống, biên từng Part); sửa đề sang v2 không đổi điểm lượt thi v1. |
| `M12` | **Review Engine** | Mở khóa đáp án đúng, đối chiếu đáp án người dùng, hiển thị giải thích, transcript Listening, bản dịch tiếng Việt (nếu có) và nghe lại audio theo câu/nhóm. | `M11`, `M08` | Review UI & `getAttemptReview()` | `AC-M12`: Chỉ mở sau khi `attempt.status = submitted`; nghe lại đúng đoạn audio của câu đang xem. |
| `M13` | **Wrong Answer Notebook** | Tự động gom câu sai từ các lượt thi và cho phép lưu/bỏ lưu câu hỏi; tạo phiên **Luyện lại câu sai** tái sử dụng `M07`/`M08`. | `M12` | Wrong notebook CRUD & retry session | `AC-M13`: Câu làm sai tự vào sổ; bấm "Luyện lại" mở được phiên làm lại đúng danh sách câu đó. |
| `M14` | **Vocabulary Bookmark** | Lưu từ/cụm từ gắn với câu hỏi/đoạn văn/transcript (hoặc mục từ vựng đính kèm đề) kèm nghĩa & ghi chú cá nhân; lọc theo đề/Part. | `M12` | Vocab bookmark CRUD & list view | `AC-M14`: Lưu, sửa ghi chú, lọc và xóa từ vựng hoạt động không phụ thuộc API trả phí ngoài. |
| `M23` | **Reporting System** | Cho phép người học báo lỗi nội dung ngay tại câu hỏi trong `M12` (sai đáp án, lỗi audio, sai chính tả…); đẩy về hàng đợi Admin (`M17`) kèm `test_version_id`. | `M12`, `M17` | `createIssueReport()`, Admin resolution queue | `AC-M23`: Gửi báo lỗi từ màn hình chữa đề xuất hiện ngay trong Admin queue và cập nhật được trạng thái xử lý. |

### Wave 5 — Lịch sử, Thống kê & Dashboard Học viên

| Mã | Module (`CR-01`) | Trách nhiệm độc lập | Phụ thuộc | Giao diện / Hợp đồng xuất ra | Tiêu chí nghiệm thu riêng |
| :-: | :--- | :--- | :-: | :--- | :--- |
| `M15` | **Test History** | Danh sách các lần làm bài (Full / Mini / Practice / Luyện lại), thời gian, điểm số, gắn đúng `test_version`, mở lại `M12`. | `M11` | History list & filter API | `AC-M15`: Hiển thị chính xác lịch sử mọi lần nộp bài theo thời gian, mở lại đúng bài chữa cũ. |
| `M16` | **Analytics Dashboard** | Hợp đồng dữ liệu MVP; thống kê, biểu đồ, tiến độ và gợi ý đầy đủ ở Phase 2. | `M15` | FR-17 | AC-M16: Thống kê khớp dữ liệu theo từng chế độ. |
| `M04` | **Dashboard** | Trang tổng quan cá nhân học viên: bài thi đang làm dở (nút Tiếp tục ngay), thống kê nhanh, điểm gần nhất, lối tắt tới `M13`/`M14`/`M05`. | `M10`, `M13`, `M15` (M16 đầy đủ ở Phase 2) | Learner Dashboard home | `AC-M04`: Tổng hợp đúng trạng thái từ `M10`, `M13`, `M15` trên cả mobile và desktop. |

---

## TASK 09 & TASK 10 — Kiểm thử Tổng thể & Triển khai
- `TASK 09` giữ đủ 7 nhóm (`09.01`–`09.07`) và bổ sung bài test E2E bắt buộc **Zero-Code New Exam Onboarding (`AC-FINAL-01`)**.
- `TASK 10` giữ đủ 7 nhóm (`10.01`–`10.07`).

## Bàn giao kỹ thuật 05R

- 05R.1: Quyết định stack, khảo sát OSS và dữ liệu giá; 05R.2: module, storage, schema/versioning và API.
- 05R.3: engine/timer/scoring/review, pipeline import, quyền, tải và kiểm chứng hợp đồng.
- [Implementation Plan](architecture/21_IMPLEMENTATION_PLAN.md) là thứ tự các module 06R–15R theo CR-02. [Acceptance Report](architecture/23_ARCHITECTURE_ACCEPTANCE_REPORT.md) ghi rõ ca đã kiểm và ca chưa chạy.
