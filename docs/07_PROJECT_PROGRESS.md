# 07 — Project Progress Tracker

> **ĐIỂM VÀO BẮT BUỘC CHO MỌI PHIÊN AI AGENT MỚI**: Đọc file này ngay sau `AGENTS.md` (cùng với `docs/08_DECISION_LOG.md`) để nắm trạng thái dự án mà không cần đọc lại lịch sử hội thoại cũ.
> Cập nhật lần cuối: **2026-12-13 (CR10 Reading feature parity đang nghiệm thu production; xem checkpoint cuối file)**.

---

## 1. Trạng thái hiện tại

- **Đang thực hiện CR10 mới theo chỉ thị PO ngày 13/12:** chỉ luyện đề, thi thử và chữa Reading Part5–7. Brief mới thay phạm vi CR10 trước; không mở các module học tiếng Anh tổng quát. [Nghiên cứu](../research/CR10-feature-parity/01_REFERENCE_RESEARCH.md) · [Ma trận parity](../research/CR10-feature-parity/02_FEATURE_PARITY_MATRIX.md) · [Kế hoạch](../research/CR10-feature-parity/03_IMPLEMENTATION_PLAN.md). Nghiệm thu toàn diện còn chờ hai vòng cuối, không suy từ checkpoint CR09.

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

### Phiên 2026-12-10 — CR-06

- Triển khai **Practice Mode** (nút Kiểm tra, khóa đáp án sau kiểm tra trong `reading.practice_checks`, hiển thị đáp án/lời giải/ngữ pháp/dịch/từ vựng/dẫn chứng ngay dưới câu hỏi, Part 6 chỉ điền chỗ trống đã kiểm tra, Part 7 chỉ highlight dẫn chứng câu đã kiểm tra) và **Mock Test Mode** (ẩn hoàn toàn kiểm tra/màu/lời giải trong lúc thi, chặn `check-answer` 403 phía server, mở Review sau khi nộp).
- Bổ sung migration non-destructive `20261210150000_reading_practice_checks.sql`, tách thống kê Practice (`practice_stats`) khỏi năng lực Thi thử trong `learning_analytics`.
- Đã kiểm `tsc --noEmit`, `eslint`, 43/43 unit tests, `next build`, Playwright E2E + API và lưu 7 ảnh kiểm thử tại `artifacts/CR06/`. [Báo cáo CR-06](implementation/CR06_PRACTICE_MOCK_REPORT.md) · [Kiểm thử CR-06](implementation/CR06_TEST_REPORT.md)

### Phiên 2026-12-11 — CR-06.2

- Practice kiểm tra lựa chọn đã được máy chủ xác nhận, lưu kết quả lần đầu và đối soát khi mất ACK. Batch autosave có lựa chọn đã khóa được từ chối trước khi ghi. Dẫn chứng khớp passage, block và version. Bản dịch đoạn xuất hiện khi cả nhóm đã kiểm tra.
- Full/Mini dùng trạng thái lựa chọn xanh dương trong giao diện sáng và tối. API phòng thi giữ đáp án và lời giải trong Review sau khi chấm xong. [Ảnh kiểm thử CR-06.2](../artifacts/CR06.2/)
- Build, TypeScript, ESLint và kiểm client bundle đạt. Vitest đạt 64 ca. Bản build cuối đạt 17 ca Playwright trên PostgreSQL thử. Ca benchmark Full và worker tự nộp khi trình duyệt đã đóng đạt ở lượt hồi quy trước.

### Phiên 2026-12-11 — CR-07

- Thêm Studio lời giải AI, adapter Groq, DeepSeek, Gemini và chế độ mock. Practice mở tính năng sau Kiểm tra. Mock mở trong Review sau khi chấm xong.
- Cache PostgreSQL ghim theo nội dung và phiên bản, giữ bản nháp và bản duyệt riêng. Claim và dự phòng ngân sách ngăn tạo trùng và vượt giới hạn cấu hình. Kiểm nghiệm bằng fixture DEMO trên PostgreSQL thử. [Báo cáo triển khai](implementation/CR07_AI_EXPLANATION_REPORT.md) · [Kiểm thử](implementation/CR07_TEST_REPORT.md)
- Vitest đạt 72 ca. Playwright xác nhận 12 ca qua hai lượt, gồm khôi phục cache, quota và hồi quy Reading. API thật chờ quyền xử lý nội dung, API key và ngân sách.


### Phi?n 2026-12-11 ? N?i dung ETS 2024 Reading v? ph?n lo?i n?m

- PO giao nh?p 10 ?? Reading 2024 v? ??p ?n RC t? Drive, sau ?? ph? duy?t th?c thi k? ho?ch. ?? xu?t b?n Test 01?10: 1.000 c?u / 1.000 ??p ?n, 270 ?nh ?o?n ??c. Ch? x? l? RC.
- B? sung metadata n?m g?c qua Admin/JSON/Excel v? m?c N?m 2024 t?i kho ??. Kh?ng d?ng ng?y nh?p l?m n?m ??.
- ??i chi?u 1.000 ??p ?n, ch?m 10 ?? ??u 100/100 trong transaction rollback, x?c minh 270 checksum. Chromium tr?n database ri?ng ??t lu?ng kho/n?m, Practice, Part 6/7, Mock n?p b?i v? mobile; 0 pageerror. Build, TypeScript, ESLint v? client bundle ??t.
- ?? sao l?u tr??c/sau nh?p. ?o?n ??c gi? scan g?c; marker Part 6 ??t d??i ?nh, ch?a c? ch?n ch?/highlight cho scan. [B?n giao](implementation/ETS2024_READING_IMPORT_REPORT.md) ? [Manifest](implementation/ETS2024_READING_IMPORT_MANIFEST.json). Kh?ng m? Listening/hosting ho?c ??ng b? GitHub.


### Phiên 2026-12-11 — CR-08 ETS Reading 2023 và 2025

- Đã xuất bản 10 đề ETS Reading 2023 và 3 đề ETS Reading 2025, đủ 1.300 câu và 1.300 đáp án RC. Kho đề tự hiện mục theo năm.
- Đã xác minh 13 lượt chấm đúng toàn bộ đều 100/100, 351 checksum ảnh và điều hướng kho đề trên Chromium. Đã sao lưu trước và sau nhập. [Checkpoint và kết quả](implementation/CR08_HANDOFF.md).

### Phiên 2026-12-11 — Thiết kế cải tiến lời giải Reading

- Đã lập thiết kế phản hồi theo phương án, câu áp dụng và ôn cách quãng, kèm kế hoạch đo token và kết quả học. [Thiết kế](design/READING_EXPLANATION_LEARNING_DESIGN.md).

### Phiên 2026-12-12 — Đề xuất chuyển Part 6–7 sang văn bản

- Đối chiếu hồ sơ công khai của Đậu English, ByeTOEIC và đề mẫu ETS. Đã đề xuất giữ nguyên nội dung đề có nghĩa, vị trí chỗ trống và cấu trúc tài liệu, cùng bản thử trên hai nhóm gặp lỗi. Đề xuất chờ duyệt. [Đề xuất](design/READING_PART_6_7_TEXT_CONVERSION_PROPOSAL.md)

### Phiên 2026-12-12 — Bản thử văn bản Part 6–7 đã xuất bản local

- Đã quan sát cách trình bày Part 6–7 trong phiên Đậu English, ByeTOEIC và ProTOEIC. Đã đối chiếu ảnh nguồn và xuất bản kế nhiệm cho ETS 2025 Test 03 câu 131–134 và ETS 2023 Test 10 câu 149–150 qua Admin. Có sáu lời giải biên soạn và ba vị trí dẫn chứng Part 7.
- Kiểm Chromium ở 390 và 1.366 px trên bản sao database. Hai đề chấm 100/100 và phiên đang làm giữ bản đề cũ trên cả database thử và database local. Đã sao lưu trước và sau. [Báo cáo triển khai](implementation/READING_TEXT_PILOT_REPORT.md)

### Phiên 2026-12-12 — Giao diện người học xanh lá

- Đã đưa khung điều hướng mới lên bản chạy local cho Tổng quan, Kho đề, Cấu hình, Làm bài, Kết quả và Chữa bài. Kho đề có bộ lọc theo trạng thái hoàn thành. Phòng thi có thanh điều hướng câu ở dưới. Màn chữa hiển thị trích đoạn dẫn chứng có thể bấm để cuộn và tô sáng.
- Đã kiểm luồng người học trên Chromium ở 390, 768, 1.024 và 1.440 px với chế độ sáng và tối. Đã xác minh tiếp tục bài đang dở, phản hồi Practice, nộp Mock và mở lời giải.

### Phiên 2026-12-12 — Chuyển bảng chỉ dẫn ETS 2024 Test 10 sang chữ

- Đã đối chiếu ảnh nguồn và xuất bản V2 cho nhóm Part 7 câu 147–148, gồm năm khối chữ, hai lời giải và bốn dẫn chứng. Cả mười đề ETS 2024 chấm 100/100 bằng khóa đáp án đã xác minh.

### Phiên 2026-12-12 — Kiểm tra lời giải ba website

- Theo yêu cầu PO, đã thử phản hồi Practice Part 5 trên Đậu English và ByeTOEIC, cùng Review Part 6 của bài đã hoàn thành trên ProTOEIC. Cả ba hiện lời giải trong luồng đã kiểm tra, không cần nút tạo AI riêng. Chưa xác minh nguồn biên soạn hoặc cơ chế tạo/cache phía server. [Bằng chứng và giới hạn](../research/authenticated-audit/07_EXPLANATION_AVAILABILITY_CHECK.md)

### Phiên 2026-12-12 — Lời giải AI tự hiện sau Kiểm tra

- PO chọn hiện ngay lời giải hợp lệ. Practice Part 5–7 đã tự tạo khi thiếu lời giải, dùng lại cache, có trạng thái chờ/lỗi và thử lại. Giữ bản có lỗi để rà soát; Review vẫn gọi thủ công. TypeScript, 59 ca Vitest và 10 kịch bản Chromium component với API giả lập đạt. Provider thật và toàn bộ native E2E chưa chạy trong đợt này. [Chi tiết](implementation/CR07_AI_EXPLANATION_REPORT.md)


### Phiên 2026-12-12 — Chuyển toàn bộ đoạn Reading sang văn bản

- PO giao rà toàn bộ đề và chuyển các bản quét chữ sang văn bản, giữ hình cần thiết. Đã kiểm kê 27 đề, chuyển thêm 615 khối ảnh trong 23 đề ETS; ba đoạn đã chuyển trước được giữ nguyên và ba ảnh minh họa/sơ đồ còn lại được giữ. Toàn bộ 92 nhóm Part 6 dùng chữ với 368 chỗ trống trong mạch đọc.
- Đã khôi phục hai đoạn bị cắt thiếu của ETS 2024 Test 06, xử lý thứ tự cột, vị trí chèn câu, ô đánh dấu và các cảnh báo OCR. Đã rà thêm lỗi nhận nhầm dấu câu sau chỗ trống qua ảnh chụp trình duyệt.
- Xuất bản phiên bản kế nhiệm qua Admin, giữ nguyên 2.300 câu hỏi/khóa đáp án và lịch sử. Kiểm tra chấm đủ 23 đề, Chromium ở 390/1.366 px trên bản sao database. Mức rà soát OCR và bằng chứng chi tiết tại [báo cáo chuyển toàn bộ](implementation/READING_ALL_TEXT_CONVERSION_REPORT.md).

### Phiên 2026-12-12 — CR09 Smart Dictionary (đang nghiệm thu)

- PO giao nghiên cứu trực tiếp ba tab Chrome đã đăng nhập và triển khai hệ thống tra từ. Đã dùng Chrome DevTools MCP autoConnect; ghi nhận API/UI thật, phân biệt VERIFIED/INFERRED/UNKNOWN, không dùng API riêng của đối thủ phục vụ sản phẩm. Dùng kỹ năng Webapp Testing, UI/UX Pro Max, Playwright, Vitest và code-review graph theo phạm vi tác vụ.
- Đã tích hợp module từ điển vào Practice, Wrong Answer Practice, Review và Vocabulary. Có tra từ/cụm/câu, cache tách biệt, lưu nghĩa cá nhân, bộ từ, tô sáng và lịch ôn. Mock nghiêm túc bị chặn phía API/SQL, kể cả scope library giả.
- Đã sao lưu tại `D:/TOEIC-BACKUPS/cr09-before-1797084711285`, áp dụng migration bổ sung chín bảng. Số đề27/phiên bản82/lượt78/kết quả45 không đổi. Chưa reset hay đồng bộ GitHub.
- Checkpoint: TypeScript/lint đạt; Vitest148 đạt,15 bỏ qua; native browser11/12 đạt, còn lỗi popup đóng sau lưu đang xử lý. Chưa tuyên bố nghiệm thu trước khi kiểm thử lại/build/restart. [Hồ sơ CR09](../research/CR09-smart-dictionary/06_SYSTEM_ARCHITECTURE.md).

### CR09 — Đã đưa bản local vào chạy

- Bản production đã build và khởi động tại `http://127.0.0.1:3000`; trang chính, Kho đề và Vocabulary trả200. Native Chromium sau sửa prompt v2 đạt12/12 ca (9 luồng ứng dụng/PostgreSQL riêng +3 kiểm selection DOM), gồm từ/cụm/câu, tranh chấp cache, lưu trùng, đổi tên bộ từ, lịch ôn, popup390px/tối, bảng, evidence và chặn Mock.
- Đã phát hiện và sửa lỗi Groq giải nghĩa một từ khi chọn cả câu: tách chỉ thị dịch trọn câu, kiểm tra term/lemma và đổi cachev2. Hai lần gọi thật dùng cấu hình Groq free-plan có sẵn; mẫu tự viết sau sửa dịch đầy đủ,956ms, tra lại24ms từ cache. Không suy rộng thành đánh giá chất lượng toàn bộ từ điển.
- TypeScript, lint, production build và quét23 client assets đạt. Kết quả Vitest cuối và giới hạn tại [báo cáo kiểm thử](../research/CR09-smart-dictionary/09_TEST_REPORT.md). Đã có đủ10 báo cáo CR09 và ảnh bằng chứng DEMO. Không reset dữ liệu, không bật provider trả phí, chưa push GitHub.

### Chốt CR09 — 12/12/2026

- Bản production cuối sau sửa guard nguyên tử đã chạy trên3000; kiểm Chromium Vocabulary1366/390px không lỗi trang/tràn ngang. Native12/12 đạt22,9giây; Vitest150 đạt/15 bỏ qua; TypeScript/lint/build/quét23 client assets đạt. Đã cập nhật lại code-review graph toàn workspace sau sửa source.
- Đã dừng server thử3159, giữ database thử và bản production3000. [Báo cáo kiểm thử cuối](../research/CR09-smart-dictionary/09_TEST_REPORT.md) là trạng thái bàn giao thay cho các checkpoint đang xử lý phía trên.
