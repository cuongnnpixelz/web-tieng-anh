# 07 — Project Progress Tracker

> **ĐIỂM VÀO BẮT BUỘC CHO MỌI PHIÊN AI AGENT MỚI**: Đọc file này ngay sau `AGENTS.md` (cùng với `docs/08_DECISION_LOG.md`) để nắm trạng thái dự án mà không cần đọc lại lịch sử hội thoại cũ.
> Cập nhật lần cuối: **2026-12-10 (bàn giao Windows, nghiệm thu Supabase local còn chờ runtime)**.

---

## 1. Trạng thái hiện tại

- CR-02 đã cập nhật hồ sơ Reading First. Phase 1 gồm Full Reading 100 câu/75 phút, Mini Reading, Practice Part 5–7, Analytics và Admin.
- Hồ sơ TASK 02.1–02.4 hoàn tất, G2.4 chờ xác nhận. Hồ sơ TASK 03 đã bàn giao, G3 chưa có ghi nhận phê duyệt. CR-02 cập nhật PRD mà không xác nhận thay PO.
- TASK 04R đã bàn giao prototype Reading, design system và bằng chứng kiểm thử. TASK 05R đã bàn giao theo chỉ thị trực tiếp. PO đã phê duyệt có điều kiện định hướng ADR-001 và mở 06R.1, sau đó giao riêng 06R.2.
- TASK 06R.2 đã triển khai Admin, pipeline JSON và API Published. Hai bộ DEMO đã được ghi và xuất bản trên PostgreSQL 17.7 local. Còn chờ E2E Auth và Storage trên Supabase local.
- TASK 07R gộp production shell 06R.3 và Reading Test Engine theo brief của PO. Kho đề, cấu hình và phòng thi đã chạy qua Chromium với Guest và PostgreSQL local. Lượt Learner đăng nhập và ảnh private còn chờ Supabase local.
- 07R-AUDIT đã đối chiếu điều khoản công khai, hồ sơ TASK 02 và mã dự án. Cả hai website tham khảo hạn chế tự động hóa. Dữ liệu về chức năng sau đăng nhập chờ mô tả hoặc ảnh được phép chia sẻ. [Ma trận audit](../research/authenticated-audit/03_FEATURE_COMPARISON_MATRIX.md) · [Backlog đề xuất](../research/authenticated-audit/06_UPDATED_IMPLEMENTATION_BACKLOG.md)
- 08R đã triển khai đồng hồ theo server, IndexedDB, đồng bộ theo revision và lease, tiếp tục phiên và hàng đợi timeout. Kiểm Guest và PostgreSQL đã chạy. E2E Auth Learner qua Supabase local còn chờ runtime.
- 09R–10R đã triển khai nộp tay/tự động, chấm Reading trong PostgreSQL, trang kết quả và Review Part 5–7. Worker xử lý phiên đã đóng trình duyệt. E2E Learner qua Supabase local còn chờ runtime.
- 11R đã triển khai Dashboard, lịch sử, thống kê và sổ ôn Reading. Kiểm PostgreSQL và Chromium chạy với dịch vụ xác thực thử nghiệm cục bộ. Nghiệm thu Supabase Auth/Storage local còn chờ runtime.
- CR-03 và 12R đã triển khai Owner, quản lý ngân hàng đề, nhập Excel/JSON và sao lưu. Đã xác minh zero-code onboarding và khôi phục trên môi trường thử. [Bàn giao và giới hạn nghiệm thu](implementation/12R_IMPLEMENTATION_REPORT.md)
- TASK 13R xác minh luồng kho trống đến Full Reading đã xuất bản và bảo toàn V1 sau khi xuất bản V2. Đã sửa CSRF, rollback ảnh và điều hướng đăng nhập. [Nghiệm thu cuối](implementation/13R_FINAL_ACCEPTANCE_REPORT.md)
- [Báo cáo CR-02](product/CHANGE_REQUEST_02_REPORT.md) · [Lộ trình](product/READING_IMPLEMENTATION_ROADMAP.md).

## 2. Bảng theo dõi tiến độ

| Giai đoạn | Phạm vi | Trạng thái |
| --- | --- | --- |
| PRE-00, TASK 00–01 | Nền tảng quản trị và kiểm chứng môi trường | Hồ sơ hoàn tất |
| TASK 02.1–02.4 và TASK 03 | Nghiên cứu và PRD | Hồ sơ hoàn tất; G2.4/G3 chờ PO |
| CR-02 | Cập nhật phạm vi, yêu cầu và kế hoạch | Hồ sơ CR-02 hoàn tất |
| 04R | UI/UX Reading, design system và prototype | Hồ sơ bàn giao, chờ PO duyệt |
| 05R | Kiến trúc, database/API và ADR-001 | PO phê duyệt có điều kiện định hướng |
| 06R.1 | Application Foundation | Mã bàn giao; Auth/migration Supabase local chờ runtime |
| 06R.2 | Content Foundation và pipeline JSON | Mã đã triển khai; chờ nghiệm thu Supabase local |
| 07R gồm 06R.3 | Production shell, kho đề và Reading Test Engine | Đã triển khai, chờ xác minh Learner và Storage |
| 07R-AUDIT | Điều khoản, đối chiếu chức năng Reading và backlog | Sáu tài liệu đã bàn giao. Hành vi sau đăng nhập hai website chờ bằng chứng được phép chia sẻ |
| 08R | Timer, Session, Auto Save, recovery và timeout handoff | Đã triển khai và kiểm Guest/PostgreSQL. Chờ E2E Auth Learner |
| 09R–10R | Nộp, chấm và Review | Đã triển khai và kiểm Guest/PostgreSQL. Chờ E2E Auth Learner |
| 11R | Dashboard, lịch sử, Analytics và sổ ôn | Đã triển khai. Chờ nghiệm thu Supabase Auth local |
| CR-03 và 12R | Sử dụng cá nhân và quản lý ngân hàng đề | Đã triển khai. Đã kiểm zero-code và restore thử. Chờ nghiệm thu Supabase Auth/Storage local |
| 13R | Kiểm toán cuối bộ khung Reading cá nhân | CONDITIONAL PASS · Supabase Auth/Storage thật chờ runtime |
| 14R–15R | Nội dung có quyền và triển khai | Chờ Product Owner |
| Phase 2 | Listening Integration | Backlog |

## 3. Nhật ký phiên làm việc (Session Handoff Log)

### Phiên 2026-12-09 — `PRE-00`, `TASK 00`, `TASK 01` & `CR-01`
- **Đã làm**:
  1. Hoàn tất `PRE-00` (cài đặt & kiểm thử công cụ) và `TASK 01` (kiểm thử trực tiếp trên 2 site tham khảo, lưu 6 screenshots và 11 báo cáo tại `research/environment/`).
  2. Tiếp nhận **`CHANGE REQUEST 01 — Framework First, Content Later`** và cập nhật đồng bộ `README.md`, `AGENTS.md`, `docs/00` → `docs/09` sang phiên bản `v0.2`:
     - Chốt kiến trúc 100% tách rời nội dung (Zero Hardcode) + Exam Versioning + `DEMO / TEST DATA` 200 câu.
     - Rút gọn `TASK 02` & `TASK 03` từ 11 xuống 5 chuyên đề/site; tinh gọn `TASK 04` thành 3 subtask hướng Data-Driven.
     - Phân rã `TASK 08` thành `M00` + 24 module độc lập (`M01`–`M24`) theo 5 Waves, đặt Admin/Import (`Wave 2`) trước giao diện phòng thi (`Wave 3`).
- **Kế hoạch tại thời điểm kết thúc TASK 01 (lưu lịch sử)**:
  1. Đọc `AGENTS.md` → `docs/07_PROJECT_PROGRESS.md` → `docs/08_DECISION_LOG.md` → `research/environment/10_RESEARCH_TOOL_STRATEGY.md`.
  2. Tạo `research/_TEMPLATE_SUBTASK.md` bản rút gọn 5 chuyên đề và thực hiện `02.01` → `02.05` (mời PO đăng nhập thủ công theo `D-PO-12` khi cần vào phòng thi Đậu English).


### Phiên 2026-12-09 — TASK 03

- Dùng hồ sơ 02.1–02.4 và CR-01 để xây PRD, FR/NFR/BR, vai trò, trang, stories, RTM, MVP, DEMO, lộ trình và quyết định mở.
- PO cần xem chính sách Guest, timer/offline, chữa sau nộp, phân kỳ và mốc G5 ở [Open Decisions](product/12_OPEN_DECISIONS.md).
- Bước tiếp theo phụ thuộc phê duyệt PO. Khi TASK 04 được mở, dùng PRD và OD-09 để giới hạn nghiên cứu repository.


### Phiên 2026-12-09 — CR-02

- PO chọn Reading First và giữ Mini Reading trong MVP. Analytics Reading được đưa vào Phase 1. Chuyển Listening, audio, Full L&R 200 câu và điểm tổng 990 sang Phase 2.
- Hồ sơ đồng bộ 04R–15R. Lát cắt Admin/Import/Validation của 12R đứng trước 07R; 13R kiểm Zero-Code Reading Onboarding trên đề DEMO mới.
- CR-02 chỉ cập nhật phạm vi, yêu cầu và kế hoạch. Các mục cũ ở nhật ký trên là lịch sử bàn giao.

### Phiên 2026-12-09 — TASK 04R

- Prototype Reading có kho/chi tiết, Full/Practice/Mini, phòng thi Part 5–7, nộp/chấm/chữa, lịch sử/Analytics và Admin/Import mô phỏng. [Prototype](../design/reading-prototype/index.html).
- Playwright Chromium kiểm năm viewport, thao tác chính và lỗi, 0 lỗi Console/pageerror trong lần chạy cuối. Hồ sơ có 12 tài liệu và 19 ảnh. [Bàn giao](design/reading/11_DEVELOPMENT_HANDOFF.md) · [Kiểm chứng](design/reading/12_VERIFICATION_REPORT.md).
- Cấu hình thử Full có bảng 100 vị trí và 12 câu chấm DEMO. Điểm thô, quyền mô phỏng, Excel fixture, JSON đọc tệp và localStorage chỉ phục vụ duyệt. TASK 05R chưa bắt đầu.

### Phiên 2026-12-09 — TASK 05R

- Bàn giao 23 tài liệu kiến trúc, DDL nháp, OpenAPI, JSON Schema import, gói DEMO và env placeholder. [Báo cáo 05R](architecture/23_ARCHITECTURE_ACCEPTANCE_REPORT.md).
- Phương án Next.js/Supabase/Vercel là đề xuất. PO xác nhận mục tiêu 50 USD/tháng chưa tính domain, timed chỉ nhận đáp án hợp lệ đã đến server trước hạn và hoãn chuyển Guest sang account sau MVP.
- G2.4/G3/04R giữ trạng thái phê duyệt đã ghi. Chờ PO duyệt ADR-001 và mở 06R. Không chạy migration hoặc tạo database/dịch vụ.

### Phiên 2026-12-09 — TASK 06R.1

- Dựng Next.js App Router strict, Git local, Auth/Identity và shell Reading. Hai migration gồm schema và quyền runtime riêng. Git chưa có commit/remote.
- Kiểm `npm ci`, dev server qua Playwright, production build, typecheck, lint, unit/integration, kiểm bundle và role PostgreSQL nhúng. [Foundation](implementation/06R.1_FOUNDATION_REPORT.md) · [Kết quả kiểm thử](implementation/06R.1_TEST_REPORT.md).
- Supabase CLI local bị chặn bởi Docker/Podman không có trên PATH. Migration/reset trên Supabase PostgreSQL 17 và Auth end-to-end vẫn NOT TESTED. Chờ nghiệm thu tích hợp và PO mở 06R.2. G2.4/G3/04R và giới hạn triển khai tham chiếu giữ nguyên.

### Phiên 2026-12-09 — TASK 06R.2

- PO giao triển khai 06R.2 và chọn nghiệm thu trên stack Supabase local. Máy hiện chưa có runtime container và WSL. PostgreSQL native 17.7 đã dùng để kiểm migration, luồng import/publish, transaction, quyền SQL và API thật.
- Database thử nghiệm giữ Compact DEMO 9 câu và Full Reading fixture 100 câu ở trạng thái Published. Cần chạy lệnh seed qua HTTP Admin, Auth và Storage E2E trước khi đóng task. [Bàn giao](implementation/06R.2_CONTENT_FOUNDATION_REPORT.md) · [Kiểm thử](implementation/06R.2_TEST_REPORT.md)

### Phiên 2026-12-09 — TASK 07R

- PO giao gộp 06R.3 với 07R. Dùng design system 04R, catalog từ PostgreSQL và một engine Part 5–7. Phiên ghim version, manifest và deadline. Lưu đáp án, cờ và vị trí ở mức nền tảng.
- Đã chạy kiểm thử trình duyệt Guest, xuất bản Workshop DEMO bằng pipeline 06R.2, kiểm năm viewport và đo các budget cho chế độ luyện đã nạp. Supabase Auth/Storage tiếp tục chờ runtime container. [Bàn giao 07R](implementation/07R_IMPLEMENTATION_REPORT.md) · [Kiểm thử 07R](implementation/07R_TEST_REPORT.md)

### Phiên 2026-12-09 — TASK 07R-AUDIT

- Điều khoản Đậu English và ByeTOEIC hạn chế tự động hóa theo phương thức đề xuất. Audit giữ các dấu hiệu công khai TASK 02 riêng với hành vi sau đăng nhập. Chưa nhận bằng chứng được phép chia sẻ từ tài khoản.
- Đã đối chiếu mã, schema, API, thiết kế và PRD. Các ưu tiên là nghiệm thu Auth/Storage, tiếp tục đúng phiên từ kho, giữ thao tác chưa lưu khi thoát, đồng bộ deadline, nộp/chấm và chữa. [Phân tích khoảng thiếu](../research/authenticated-audit/04_PROJECT_GAP_ANALYSIS.md)

### Phiên 2026-12-10 — TASK 08R

- PO giao 08R tiếp nối PRD và kiến trúc hiện có. Phiên ghi theo lease và revision, cập nhật batch có ACK và draft IndexedDB. Có điều khiển pause/resume cho Practice không giới hạn và khôi phục đúng bản đề đã ghim.
- Timeout khóa phiên và đưa một yêu cầu nộp vào hàng đợi. Ca PostgreSQL và trình duyệt Guest đã chạy. Chờ E2E Auth trên Supabase local và PO duyệt chuyển 09R. [Bàn giao 08R](implementation/08R_IMPLEMENTATION_REPORT.md) · [Kiểm thử 08R](implementation/08R_TEST_REPORT.md)

### Phiên 2026-12-10 — TASK 09R–10R

- PO giao chung nộp, chấm và Review. Nộp dùng ACK/revision của 08R. Worker và fast path dùng cùng hàng đợi, lease và snapshot ghim. Kết quả chia đúng/sai/bỏ trống, hỗ trợ bảng quy đổi đã duyệt và giữ lịch sử theo version.
- Review dùng dữ liệu Published đã ghim, mở theo quyền của chủ kết quả. Ca PostgreSQL và Chromium Guest kiểm nhập/publish DEMO, chấm Full/Practice/Mini, chữa Part 5–7, bản dịch, dẫn chứng Unicode, khóa timeout và cách ly. Cần nghiệm thu Auth Learner và Storage trên Supabase local. 11R chờ PO. [Bàn giao](implementation/09R-10R_IMPLEMENTATION_REPORT.md) · [Kiểm thử](implementation/09R-10R_TEST_REPORT.md)

### Phiên 2026-12-10 — TASK 11R

- PO giao Dashboard, lịch sử, thống kê và sổ ôn. Kiểm số liệu tổng hợp có trọng số, tiến độ từng Part, mục tiêu Reading, lưu câu và từ, cùng lượt luyện lại theo version riêng.
- Chromium trên PostgreSQL native và dịch vụ Auth thử nghiệm đã đi qua DEMO xuất bản đến nộp, chấm, chữa, lưu và luyện lại. Supabase local còn chờ runtime. [Bàn giao](implementation/11R_IMPLEMENTATION_REPORT.md) · [Kiểm thử](implementation/11R_TEST_REPORT.md)

### Phiên 2026-12-10 — CR-03 và TASK 12R

- Product Owner phê duyệt mô hình sử dụng cá nhân. Ứng dụng khóa quyền vào UUID Owner, tắt đăng ký và Guest. Giữ actor và dữ liệu bài thi đã ghim.
- Đã triển khai trình soạn Reading, Excel/JSON, quản lý ảnh, xác thực, xuất bản, lưu trữ, quy đổi điểm và ghi chú cá nhân. Chromium đã xác minh việc đưa đề DEMO mới từ Excel đến chữa bài và luyện lại câu sai trên cùng bản build.
- Đã thử khôi phục schema Reading cùng hai ảnh trên database riêng. Còn lượt nghiệm thu Supabase Auth/Storage thật khi có runtime Docker hoặc Podman. TASK 13R chờ Product Owner. [Bàn giao](implementation/12R_IMPLEMENTATION_REPORT.md) · [Kiểm thử](implementation/12R_TEST_REPORT.md)

### Phiên 2026-12-10 — TASK 13R

- Product Owner giao kiểm toán cuối cho Reading cá nhân. Đã triển khai sửa lỗi xác thực, ảnh, điều hướng và truy vấn profile. Migration tái tạo schema trên database thử riêng.
- Full zero-code đã chạy từ database trống, qua Excel/JSON, soạn và publish, làm/chữa đề và vòng đời V1/V2. Hướng dẫn Windows và hồ sơ 13R đã cập nhật. [Kiểm toán](implementation/13R_FINAL_AUDIT_REPORT.md) · [Nghiệm thu](implementation/13R_FINAL_ACCEPTANCE_REPORT.md)

### Phiên 2026-12-10 — TASK FINAL

- Đã bàn giao launcher cài đặt, khởi động, kiểm trạng thái, dừng và sao lưu trên Windows. Kiểm lại Owner, kho trống, zero-code và restore trên môi trường riêng.
- Bàn giao CONDITIONAL PASS. Supabase Auth và Storage thật còn chờ Docker hoặc Podman. [Bắt đầu sử dụng](../START_HERE.md) · [Báo cáo bàn giao](implementation/FINAL_HANDOVER_REPORT.md)

### Phiên 2026-12-10 — CR-04

- Product Owner thay yêu cầu tài khoản Owner bằng truy cập trực tiếp cho một người dùng trên loopback. Trang chủ hiển thị Dashboard. Khu quản lý đề dùng cùng hồ sơ cá nhân với phòng thi.
- Migration bổ sung liên kết hồ sơ trong schema Reading và giữ Actor ID cũ. Đã kiểm nâng cấp, luồng kho trống đến xuất bản và chữa bài, khởi động lại, kiểm tra loopback, backup và restore trên PostgreSQL native. [Báo cáo CR-04](implementation/CR04_REMOVE_AUTHENTICATION_REPORT.md)

### Phiên 2026-12-10 — CR-05

- Đã chỉnh Dashboard, kho, cấu hình, phòng thi, kết quả, chữa đề và quản lý ngân hàng đề. Ưu tiên khung đọc Part 7 và đối chiếu dẫn chứng. Năm xuất bản và tiến độ từng đề lấy từ PostgreSQL.
- Đã kiểm production build với 61 ca unit/integration, 15 ca E2E và 37 cặp ảnh năm viewport. Căn cứ so sánh bên ngoài là ảnh công khai đã lưu. Các màn hình tham khảo sau đăng nhập chờ ảnh được phép chia sẻ. [Redesign](design/CR05_REDESIGN_REPORT.md) · [Kiểm thử](implementation/CR05_TEST_REPORT.md)
