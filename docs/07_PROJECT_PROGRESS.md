# 07 — Project Progress Tracker

> **ĐIỂM VÀO BẮT BUỘC CHO MỌI PHIÊN AI AGENT MỚI**: Đọc file này ngay sau `AGENTS.md` (cùng với `docs/08_DECISION_LOG.md`) để nắm trạng thái dự án mà không cần đọc lại lịch sử hội thoại cũ.
> Cập nhật lần cuối: **2026-12-13 (CR10 đã bàn giao local sau hai vòng production cuối liên tiếp và kiểm catalog OCR hiện hành; xem checkpoint cuối file)**.

---

## 1. Trạng thái hiện tại

- **CR10 mới theo chỉ thị PO ngày 13/12 đã triển khai và kiểm chứng local:** chỉ luyện đề, thi thử và chữa Reading Part5–7; không mở module học tiếng Anh tổng quát. [Nghiên cứu](../research/CR10-feature-parity/01_REFERENCE_RESEARCH.md) · [Ma trận parity](../research/CR10-feature-parity/02_FEATURE_PARITY_MATRIX.md) · [Bàn giao](implementation/CR10_FEATURE_PARITY_REPORT.md). Hai vòng cuối sau mọi sửa đổi đạt28 browser +260 Vitest không bỏ qua +7 kiểm thử audit OCR mỗi vòng, typecheck/lint/bundle,16 ảnh chuẩn và READ ONLY catalog27 đề/190 phiên bản. Không lỗi xác nhận còn mở trong phạm vi rủi ro đã rà; chưa chứng nhận thủ công mọi ký tự hoặc chất lượng provider thật. Không tự mở gate/task tiếp theo.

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

### CR10 Reading Practice & Mock Feature Parity — 13/12/2026

- Brief mới thay phạm vi CR10 cũ. Đã nghiên cứu ba website qua Chrome đang đăng nhập; triển khai catalog/status/resume, nhóm Part6–7/check nhóm/instant feedback tùy chọn, số hiển thị101–200, fullscreen/focus và ghi chú/annotator trên thiết bị. Result/Review, dictionary/giỏ từ và engine hiện hữu được kế thừa. AI mở rộng schema tương thích cache cũ, kiểm tính đầy đủ cho phản hồi mới; Mock khóa các đường trợ giúp cross-scope/Admin/media qua HTTP/SQL.
- Hai vòng production cuối liên tiếp sau tất cả sửa đổi trên artifact tách riêng `piwj66xcQKi-fQ1rXpZIJ` đạt mỗi vòng28/28 browser,260/260 Vitest không bỏ qua,7/7 kiểm thử audit OCR, typecheck/lint, quét22 client assets và READ ONLY toàn catalog/nguồn/history/backup. Cả16 ảnh chuẩn đã xem được so không cập nhật; artifact/source/manifest hashes và catalog fingerprint giữ nguyên. Vòng1:171,021s, vòng2:152,052s; IPC teardown đạt. Lượt build dùng chung thay đổi, lỗi ghi PNG, cặp trước sửa OCR cuối và cặp lỗi selector ghi chú được giữ riêng, không tính là final PASS. [Bằng chứng](implementation/CR10_BROWSER_TESTS.md) · [Seal cuối](../artifacts/CR10/final-validation.json).
- Website cá nhân cùng build đã qua thêm12 kiểm read-only kho/Câu đã lưu/lịch sử sau xuất bản OCR, desktop/tablet/mobile sáng/tối, zero page error/tràn ngang/client provider request. Test server3160 đã dừng; giữ website3000 và các bản backup/database thử.
- OCR kiểm toàn27 Published/2.518 câu/10.072 lựa chọn, tổng190 versions. Sửa25 vị trí riêng biệt (22 đoạn/3 prompt) trên18 đề;25 successor publications có cả các lần phục hồi hồi quy, không phải25 lỗi mới. Backup DB+621 media, thử copy, supersede/publish và kiểm keys/history/pinning đều đạt;85 package nguồn và12 fingerprint bảng lịch sử so với backup trước đợt cuối giữ nguyên,82 phiên/45 kết quả. Đã ràng buộc lại150/141 mục nguồn/prompt, phân loại166 cảnh báo thô/68 regex, zero rủi ro chưa phân loại/lỗi xác nhận còn mở. [OCR](implementation/CR10_OCR_AUDIT.md) phân biệt PASS190 hiện hành với checkpoint124/167 lịch sử; không reset/migration.
- Không provider thật/trả phí, AI bulk hoặc commit/push trong phiên thực hiện này. Khi tiếp tục đã có commit `40ac3b4` từ tiến trình/phiên khác; giữ nguyên làm mốc. Giới hạn có ý nghĩa: notes device-local/export chưa có nhập lại, không benchmark chất lượng provider thật, chưa soát thủ công mọi ký tự. Không tự phê duyệt gate hoặc mở task ngoài CR10. [Bàn giao](implementation/CR10_FEATURE_PARITY_REPORT.md) · [Ma trận](../research/CR10-feature-parity/02_FEATURE_PARITY_MATRIX.md).

### CR10.2 Hybrid Rendering & PDF Pipeline — 15/12/2026

- **Nghiên cứu kiến trúc hiển thị (CR10.2)**: Kiểm tra trực tiếp Chrome đang đăng nhập trên `dauenglish.com`, `byetoeic.com` và `protoeic.com` (Part 5–7), đối chiếu với codebase hiện hữu, hoàn thiện báo cáo và 10 sơ đồ (`mmd`/`svg`/`drawio`) tại [CR10.2 Rendering Architecture](../research/CR10.2-rendering-architecture/README.md).
- **Triển khai Hybrid Rendering & OCR Overlay (sau phê duyệt PO)**:
  - Mở rộng JSON Schema (`contracts/reading-import.schema.json`), contract (`src/features/imports/content-contract.ts`), kiểm thử (`content-validation.ts`) và ghi DB (`content-write.ts`) cho `image.ocrOverlay` (`sourceWidth`, `sourceHeight`, `engine`, `spans[].bboxPct`) và `evidence.field` (`table:*`, `ocr:*`), giữ tương thích ngược hoàn toàn với 27 đề / 190 phiên bản hiện hành.
  - Bổ sung migration `supabase/migrations/20261215120000_reading_hybrid_ocr_overlay.sql` (cột nullable `reading.evidence_refs.field`, unique index theo `coalesce(field,'')`, cập nhật `reading.exam_blocks`, `reading.content_links_valid`, `reading.exam_question_explanation`, `reading.exam_review_window`; giữ nguyên `60` bảng cơ sở).
  - Cập nhật `evidence.ts` + `ai-content.ts` (hỗ trợ `table:*`/`ocr:*` và so khớp dẫn chứng chịu xuống dòng/khoảng trắng), `structured-content.tsx` + `reading.css` (`.ocr-image-stage`, `.ocr-text-layer`, `mark[data-evidence]`), `use-text-selection.ts` + `dictionary-service.ts` + `study-notes.tsx` (cho phép chọn/tra từ/highlight qua `.blank-marker` Part 6 và trong `.ocr-text-layer`), và `reading-font-control.tsx` + `exam-controller.tsx` + `review-controller.tsx` + `workspace.css` (4 mức cỡ chữ `compact`/`standard`/`large`/`xlarge` kèm nút `A-`/`Đặt lại`/`A+`).
  - Xây dựng pipeline PDF -> Canonical JSON v1 ngoại tuyến (`scripts/pdf-to-package/pipeline.py`, `scripts/pdf-to-package.mjs`, `scripts/pdf-to-package/test_pipeline.py`) phân loại `native_digital` / `hybrid_sandwich` / `scanned_image`, XY-cut đa cột, trích xuất bảng PyMuPDF và fallback OCR Tesseract TSV.
  - Giữ nguyên tiến trình production `:3000` (PID `18848`) và không sửa catalog DB hay push GitHub; cần áp dụng migration SQL mới và rebuild `.next` khi đưa CR10.2 lên server `:3000`.

### CR10.2 Hoàn thiện & Triển khai Production Local — 19/12/2026

- **Xác minh trực tiếp & Hoàn thiện theo phê duyệt PO**:
  - Xác minh trực tiếp 3 website trên Chrome đã đăng nhập (`--autoConnect`) và cập nhật [01_WEBSITE_RENDERING_AUDIT.md](../research/CR10.2-rendering-architecture/01_WEBSITE_RENDERING_AUDIT.md) + [02_PDF_AND_CURRENT_CODEBASE_ANALYSIS.md](../research/CR10.2-rendering-architecture/02_PDF_AND_CURRENT_CODEBASE_ANALYSIS.md).
  - Bổ sung layout ngữ nghĩa bảo toàn 100% code-point offset trong [structured-content.tsx](../src/features/reading/structured-content.tsx), [exam-panels.tsx](../src/features/reading/exam-panels.tsx), [review-controller.tsx](../src/features/reading/review-controller.tsx), [reading.css](../src/app/reading.css) và [workspace.css](../src/app/workspace.css): lưới tiêu đề Email/Memo (`data-kv-meta="true"`), chuỗi bong bóng Chat trái/phải theo người nói (`.passage-chat-thread`, `data-chat-side`), và khung thẻ tách biệt cho Double/Triple Passage (`data-multi-passage="true"`, `data-passage-kind`).
  - Nâng cấp [word-highlight.tsx](../src/features/dictionary/word-highlight.tsx) để tô highlight từ đã lưu ngay trên `.ocr-span` trong lớp phủ OCR ảnh, và nâng cấp [study-notes.tsx](../src/features/reading/study-notes.tsx) sang chuẩn Unicode code point NFC tương thích ngược với ghi chú localStorage cũ.
  - Hoàn thiện [scripts/pdf-to-package/pipeline.py](../scripts/pdf-to-package/pipeline.py) với adapter `PaddleOCR` (v2/v3), cờ `--ocr-engine auto|paddleocr|tesseract`, tùy chọn `--sandwich-out` (`OCRmyPDF`), tự nhận diện `email`/`chat` và tự gắn `role: "meta"`; cài đặt `paddlepaddle`, `paddleocr` và `ocrmypdf` trong Python 3.12 cục bộ.
  - Xác minh migration SQL `20261215120000_reading_hybrid_ocr_overlay.sql` đã có hiệu lực trên PostgreSQL local (`reading_cr05_engine_final`), đạt `typecheck`, `eslint`, `256` Vitest tests, `test:bundle` (22 client assets), `4/4` Python PDF pipeline tests, `next build` production và khởi động lại website tại `http://127.0.0.1:3000` (kiểm chứng trực tiếp Chromium desktop `1440px` / tablet `768px` / mobile `390px`, 0 console/page error, 0 tràn ngang).

### CR10.3 Khắc phục Độ tin cậy Giải thích AI — 19/12/2026

- Sau phê duyệt kế hoạch của PO, đã hoàn thiện toàn bộ 4 hạng mục sửa lỗi giải thích AI: chuỗi fallback 3 model Groq (`qwen/qwen3.8-27b` → `openai/gpt-oss-120b` → `openai/gpt-oss-20b`, tổng `24.000 TPM`), cấu hình `reasoning_effort` (`none`/`low`) + `AI_GROQ_MAX_TOKENS=4096`, đọc `retry-after` cho lỗi `QUOTA`, chuẩn hóa dấu ngoặc/ellipsis khi khớp dẫn chứng Part 7, và nút **Tạo lại lời giải AI** cho trạng thái `needs_review`.
- Đạt `typecheck`, `eslint`, `260` Vitest tests, `test:bundle`, `next build` và đã khởi động lại `http://127.0.0.1:3000`; xác minh trực tiếp 2 câu từng lỗi (`MODEL_UNAVAILABLE` và Part 7 `needs_review`) đều chuyển sang `approved` với đầy đủ lời giải & dẫn chứng.

### Kiểm định luồng bôi chữ tra từ với Đậu TOEIC — 19/12/2026

- Hướng dẫn chính thức của Đậu TOEIC mô tả bấm đúp mở hộp tra một từ và kéo bôi cụm chỉ hiện nút nhỏ Tra. Smart Dictionary mở popup sau 280 ms khi vùng chọn hợp lệ ổn định, áp dụng cho cả hai thao tác. Công cụ điều khiển Chrome từ chối quyền truy cập cửa sổ đang mở, nên chưa đối chiếu trực tiếp vị trí, màu vùng chọn hoặc thao tác chạm trên Đậu TOEIC. Ba kiểm thử Chromium cho bộ đọc vùng chọn của dự án đều đạt. [Hướng dẫn Đậu TOEIC](https://dauenglish.com/tai-lieu-toeic/quy-trinh-hoc-tu-vung-toeic) · [Bộ đọc vùng chọn](../src/features/dictionary/use-text-selection.ts)
- Đối chiếu bổ sung popup và giỏ từ. Mẫu Practice Part 5 của Đậu TOEIC ghi nhận nút Từ/Cụm/Câu và đích lưu theo đề/Part. Bản local dùng hộp thả xuống cho loại tra, năm tab nội dung và bộ từ do người học chọn hoặc tạo; popup phủ ngang sát đáy màn hình từ 600 px trở xuống. [Mẫu CR09](../research/CR09-smart-dictionary/01_WEBSITE_COMPARISON.md) · [Popup local](../src/features/dictionary/dictionary-popup.tsx)

### Nhãn số và màu dẫn chứng Part 7 — 19/12/2026

- Luyện tập và Xem lại hiển thị nhãn theo số câu và màu theo thứ tự trong nhóm. Đoạn dẫn chứng chung mang nhãn và màu của các câu liên quan. Áp dụng cho văn bản, ô bảng và vùng OCR.
- Đạt kiểm tra kiểu, lint, 15 kiểm thử dẫn chứng và 3 kịch bản Chromium trên cơ sở dữ liệu DEMO riêng. Đã kiểm tra văn bản, bảng và OCR ở 1280 px và 390 px, chế độ sáng và tối. Smart Dictionary nhận đúng cụm được chọn trong dẫn chứng có nhãn. Bộ Vitest toàn dự án còn hai kiểm thử đếm bảng dựa trên schema trước migration từ điển `20261219120000_dictionary_word_sources.sql`.

### Tra từ và giỏ theo đề, Part — 19/12/2026

- Bấm đúp tra nhanh trong Practice, Làm lại câu sai và Review. Kéo bôi hiện nút Tra, popup có ba nút Từ/Cụm/Câu và nút lưu ghi rõ đề và Part. Giỏ có điều hướng theo đề/Part và nhóm Không rõ nguồn. Một từ có thể có nhiều nguồn và dùng chung thẻ ôn.
- 13/13 kịch bản Chromium đạt trên bản thử, gồm kéo chuột qua dẫn chứng, bấm đúp trong đáp án, viewport 390 px, nhiều nguồn, phân trang và khóa Mock. Vitest đạt 263, bỏ qua 16 theo cấu hình. Đạt lint, kiểm tra kiểu trong production build và quét 22 client assets. Chưa kiểm tra nhấn giữ trên điện thoại thật.
- Đã sao lưu local rồi áp dụng migration, bổ sung nguồn cho cả 2 từ cũ xác minh được. Giữ 27 đề, 190 phiên bản, 88 phiên và 45 kết quả tại thời điểm migration. Bản production đã build. Lệnh khởi động lại bị môi trường chặn, nên cổng 3000 vẫn phục vụ bản cũ.

### Bỏ tự tô từ đã lưu — 20/12/2026

- Đã bỏ lớp tự tô mọi lần xuất hiện của từ trong Giỏ từ ở Luyện tập, Làm lại câu sai và Xem lại. Vết tô thủ công được khôi phục tại vị trí đã chọn.
- Đạt kiểm tra kiểu, lint và 3 ca Chromium trên môi trường thử riêng. Ca tích hợp xác nhận lưu từ không đổi màu trong hai đề khác nhau và vết tô thủ công trong bảng vẫn đúng vị trí sau khi tải lại.

### Đối chiếu ba website và ưu tiên ôn Reading — 20/12/2026

- Đối chiếu nguồn công khai của Đậu English, ByeTOEIC và ProTOEIC với kiểm định CR10/CR10.2 và mã hiện tại. Dashboard, Sổ câu sai và Giỏ từ trên cổng 3000 trả 200. Đề xuất nối Kết quả, Review và Ôn hôm nay trước khi bổ sung luyện theo lỗi. [Báo cáo nghiên cứu](../research/READING_RESEARCH_FOLLOWUP_2026-12-20.md)

### Gọn thẻ Kho đề Reading — 20/12/2026

- Một danh sách đề với nút Luyện tập và Thi thử theo khả năng của từng đề. Chọn Part, Mini Reading, tiếp tục bài dở và xem trạng thái chấm nằm trong trang chi tiết. Tổng quan vẫn có lối mở bài đang làm.
- Production build, lint các tệp đã sửa và 263 ca Vitest đạt. Chromium trên PostgreSQL thử riêng xác nhận bố cục 390/1366 px, mở lại Mini, bắt đầu luyện Part 7 và thi thử đủ 100 câu trong 75 phút. Hai kịch bản trình duyệt cũ vẫn dùng nhãn Câu 1 trong khi giao diện hiện hiển thị Câu 101.
- Đã khởi động lại dịch vụ local trên cổng 3000 theo yêu cầu của PO. Kho đề và API trả 200, giao diện đã hiển thị Luyện tập và Thi thử.

### Bỏ khối tìm và lọc đề — 20/12/2026

- Đã bỏ khối Tìm đề, Part, Trạng thái và Bộ lọc khác khỏi Kho đề. Đạt lint, production build và kiểm tra Chromium trên cổng 3000 ở 390 px và 1366 px. Đã kiểm tra danh sách, chọn năm và liên kết luyện Part 7 từ Tổng quan.

### Trang kết quả Reading — 20/12/2026

- Trang kết quả hiển thị điểm đã lưu và phân tích theo Part khi còn lượt thi thử đang mở. Chi tiết từng câu và luyện lại câu sai nằm trong trang chữa đề. Bản cập nhật chạy trên cổng local 3000. Hai lượt Full Reading từng báo lỗi đều đã hiển thị kết quả qua kiểm tra HTTP.
- Production build, lint các tệp liên quan và 264 ca Vitest đạt. Ca Chromium trên PostgreSQL thử riêng đạt từ nộp tay, tải lại khi còn lượt thi khác, chặn truy cập chữa đề trực tiếp, tự nộp khi hết giờ đến mở lại bài. Đã chụp giao diện ở 390 và 1366 px trong chế độ sáng và tối. Hai ca 08R và 09R cũ dừng lần lượt ở bước cập nhật câu trong phòng thi và kỳ vọng mã API 404 khi máy chủ trả 403.

### Kế hoạch nghiên cứu chữa lỗi và ôn từ theo ngữ cảnh — 20/12/2026

- Đã lập bộ ca đối chiếu Đậu English với bản DEMO local cho hai luồng ghi nguyên nhân sai và mở lại ngữ cảnh của từ. Kế hoạch nêu cách ghi bằng chứng, thời lượng, phương án đối chiếu và tiêu chí để đề xuất bước sản phẩm. [Kế hoạch](../research/DAU_ENGLISH_READING_REVIEW_RESEARCH_PLAN.md)
- Đã thực hiện đợt nghiên cứu. Sáu ca Chromium đạt trên PostgreSQL DEMO. Liên kết từ danh sách Giỏ từ mở đúng câu Part 7, kể cả sau khi xuất bản phiên bản kế nhiệm. Flashcard chưa có liên kết này. Quan sát thấy nút Ghi chú PRO ở Đậu English, còn nhãn lỗi riêng và đích câu gốc trong tài khoản chưa xác minh. [Kết quả](../research/DAU_ENGLISH_READING_REVIEW_RESEARCH_REPORT.md)

### Xác minh cách hiển thị câu hỏi Reading — 20/12/2026

- Mã nguồn và 11 kiểm thử tập trung xác nhận câu hỏi, văn bản và bảng được dựng thành HTML từ dữ liệu có cấu trúc. Khối ảnh hỗ trợ lớp chữ OCR khi dữ liệu có lớp này. Chrome xác nhận câu hỏi và lựa chọn dạng HTML ở mẫu Practice của Đậu English và ByeTOEIC, cùng các đoạn chữ HTML ở mẫu Review của ProTOEIC. Đối chiếu thêm các dạng đoạn văn theo [kiểm tra CR10.2](../research/CR10.2-rendering-architecture/01_WEBSITE_RENDERING_AUDIT.md).
- Kho đề local trên cổng 3000 hiển thị, nhưng các phiên làm bài được mở để kiểm tra báo “Chưa tải được phòng thi” và mẫu Review báo “Chưa tải được nội dung chữa đề”. Kết luận về cấu trúc HTML của web local dựa trên mã và kiểm thử tập trung.

### Bốn chỉ số kết quả Reading — 20/12/2026

- Trang kết quả hiển thị Câu đúng, Câu sai, Bỏ trống và Độ chính xác dưới phần điểm. Kiểm thử tập trung và Chromium đạt khi tải lại, khi lượt thi khác đang mở và khi bài tự nộp với toàn bộ câu bỏ trống. Đã kiểm tra bố cục sáng, tối ở 390 và 1366 px. Hai kết quả đã lưu trên cổng 3000 hiển thị đủ bốn chỉ số và khớp với API.

### Thao tác trên trang kết quả Reading — 20/12/2026

- Hàng nút Xem lại bài thi, Làm lại và Quay lại danh sách đã có trên cổng local 3000. Chromium kiểm tra điều hướng bằng bàn phím ở 390 và 1366 px, bố cục sáng và tối, trạng thái khóa khi có lượt thi thử đang mở và bấm nhanh hai lần chỉ gửi một yêu cầu tạo lượt mới. Kết quả gốc vẫn hiển thị sau khi làm lại.

### Tiếp tục thao tác khi còn bài thi đang dở — 20/12/2026

- Xem lại bài thi và Làm lại mở danh sách bài đang dở khi máy chủ yêu cầu xử lý. Người dùng mở từng phòng thi trong tab mới, tự nộp rồi kiểm tra lại để tiếp tục. Migration và bản dựng đã chạy trên cổng 3000. Chromium xác nhận danh sách hai lượt thực tế và kiểm thử trên DEMO với nộp tay, hết giờ, giữ điểm cũ và gửi lại yêu cầu làm lại sau khi mất phản hồi.

### Mở ngay đề đã nộp — 20/12/2026

- Nút Xem lại bài thi đã mở trực tiếp kết quả đã lưu trên cổng 3000 trong khi còn lượt thi thử khác. Chromium trên DEMO xác nhận câu hỏi, đoạn văn và lựa chọn đã nộp hiển thị ở chế độ chỉ xem, đi được tới câu khác và tải được lời giải tại cùng vị trí sau khi lượt thi đang mở kết thúc. Luồng Làm lại vẫn qua kiểm thử hồi quy.

### Bảng câu hỏi sau khi thi thử Reading — 20/12/2026

- Đã thêm bảng câu hỏi theo Part cho Full Reading và Mini Reading. Màu xanh lá, đỏ và xám tương ứng với đúng, sai và bỏ trống. Số câu hiển thị theo đề gốc và trạng thái lấy từ kết quả đã lưu.
- Production build, typecheck, lint và 13 kiểm thử Vitest tập trung đạt. Ba ca Chromium trên PostgreSQL riêng đạt, gồm nộp tay, tự nộp hết giờ, mở lại kết quả, khóa bảng khi có bài thi khác và giao diện sáng/tối ở 390 và 1366 px. Bộ Vitest toàn bộ còn hai lỗi kỳ vọng định dạng tên bảng trong PGlite. Bản dựng kiểm chứng chạy riêng trên cổng 3160.
- Đã đưa bản dựng đã kiểm chứng lên cổng 3000 và xác nhận trang kết quả cá nhân hiển thị trạng thái khóa khi còn lượt thi thử đang mở. Mở bảng Full Reading 100 câu với đủ ba màu trong Chrome bằng dữ liệu DEMO riêng trên cổng 3160.

### Làm lại ngay bài thi Reading — 20/12/2026

- Full Reading và Mini Reading có thể mở lượt thi mới trực tiếp từ kết quả. Ca Chromium trên DEMO xác nhận lượt mới bắt đầu ở câu đầu, chưa có đáp án, giữ hai lượt đang dở và trả lại cùng lượt khi gửi lại yêu cầu sau lỗi kết nối. Đã áp dụng migration local và xác minh khi còn ba lượt đang mở bằng giao dịch được hoàn tác.

### Điều hướng từ bảng câu hỏi sau khi thi — 20/12/2026

- Đã đưa lên cổng 3000 thao tác mở đúng câu từ bảng kết quả và mở danh sách chữa đề theo số câu đúng, sai hoặc bỏ trống của lượt Full Reading và Mini Reading.
- Production build, lint, 13 kiểm thử Vitest và 3 ca Chromium tập trung đạt. Sau triển khai, đã kiểm tra trang kết quả cá nhân và xác nhận trên DEMO rằng câu 147 mở đúng vị trí, bộ lọc có 98 câu bỏ trống và nút Câu tiếp giữ nguyên bộ lọc.

### Xem câu ngay dưới bảng kết quả — 20/12/2026

- Đã đổi các ô số và số tổng sang mở chi tiết ngay trên trang kết quả. Bảng gốc vẫn đủ các Part và câu. Khi chọn một nhóm, danh sách dưới bảng hiện đủ câu thuộc nhóm và mở câu đầu tiên.
- Bản dựng, lint, 13 ca Vitest và ba ca Chromium tập trung đạt. Đã cập nhật cổng 3000 và xác nhận trên DEMO rằng câu 147 và nhóm 98 câu bỏ trống mở tại chỗ, đồng thời bảng gốc vẫn giữ đủ 100 ô.

### Hiện bảng ngay sau khi nộp bài — 20/12/2026

- Bảng trạng thái của lượt đã chấm hiện cả khi còn lượt thi thử khác đang mở. Truy vấn trang kết quả chỉ lấy Part, số câu, vị trí và trạng thái đã chấm. Quyền xem đáp án, lời giải và dữ liệu chữa đề tiếp tục được kiểm tra khi mở chi tiết.
- Production build, lint, 13 ca Vitest và ba ca Chromium tập trung đạt. Sau khi cập nhật cổng 3000, đã xác nhận trên lượt ETS 2025 Reading — Test 03 mà PO báo lỗi rằng bảng hiện 100 ô, gồm 4 câu sai và 96 câu bỏ trống. Bấm số câu sai mở đúng nhóm 4 câu và API chữa đề trả 403 khi còn lượt thi khác.

### Mở câu đã nộp trong bảng kết quả — 20/12/2026

- Đã cập nhật cổng 3000 để mở đúng câu hỏi, đoạn văn và lựa chọn đã nộp ngay dưới bảng. Khi còn lượt thi thử khác, nội dung hiển thị ở chế độ chỉ xem và người học có thể tải lại lời giải sau khi lượt đó kết thúc.
- Production build, lint, 13 ca Vitest và 3 ca Chromium tập trung đạt, gồm Full Reading và Mini Reading có lượt thi song song. Dùng Chrome DevTools MCP đối chiếu chính lượt trong ảnh của PO: các câu 104, 101, 108 và 131 mở đúng, nhóm đúng có 4 câu, nhóm sai có 11 câu và nhóm bỏ trống có 85 câu. Từng nhóm khớp với bảng 100 ô và giữ nhóm khi chọn câu bên trong.

### Đối chiếu popup tra từ trên Đậu TOEIC và ByeTOEIC — 20/12/2026

- Đã thử luồng tra từ và tra cụm trên Chrome trong Practice Part 5, đồng thời quan sát cách hiển thị nghĩa và nút lưu. [Kết quả CR09](../research/CR09-smart-dictionary/01_WEBSITE_COMPARISON.md#đối-chiếu-trực-tiếp-trên-chrome--20122026)

### Thiết kế lại popup tra từ — 20/12/2026

- Đã đưa nghĩa tiếng Việt lên đầu, thêm thao tác chọn nghĩa để lưu và giữ bộ chọn giỏ ở chân popup. Chrome DevTools kiểm tra Practice DEMO trên desktop. Đạt ESLint, TypeScript, 80 ca Vitest và 13 ca Chromium, gồm popup 390 px và luồng khi dịch vụ tra cứu lỗi. [Ghi nhận CR09](../research/CR09-smart-dictionary/01_WEBSITE_COMPARISON.md#thiết-kế-lại-popup-toeic-practice--20122026)

### Luồng popup theo ByeTOEIC — 20/12/2026

- Đã chuyển popup sang một vùng cuộn, thêm hàng chọn bộ, Sửa và Thêm, đồng thời yêu cầu bấm Tra bằng AI khi dữ liệu sẵn có thiếu nghĩa. Chrome DevTools xác minh popup Practice DEMO, vị trí cố định và focus vào ô sửa nghĩa. [Ghi nhận CR09](../research/CR09-smart-dictionary/01_WEBSITE_COMPARISON.md#luồng-popup-theo-byetoeic--20122026)
- Đạt ESLint, TypeScript, 80 ca Vitest và 13 ca Chromium CR10. Đã chụp desktop và 390 px ở chế độ sáng và tối với dữ liệu DEMO. Chromium xác nhận lưu đúng nghĩa và bộ từ mới, nguồn Part 7, hai bước tra có và không có AI, và nhập nghĩa thủ công khi AI lỗi.

### Wave 1 — Highlight/Gạch chân, Gạch bỏ đáp án, Thanh kéo chia 2 cột & Phòng thi Full-width — 23/12/2026

- Đã tách bộ định vị văn bản Unicode NFC từ `study-notes.tsx` sang `src/features/reading/text-anchor.ts` (giữ nguyên tương thích `StudyNotes` và khóa `reading-study:v1:*`).
- Đã triển khai `passage-highlights.ts` + `passage-highlighter.tsx`: thanh mini nổi phía **trên** vùng chữ bôi đen trong đoạn văn (Vàng / Xanh lá / Hồng / Gạch chân / `Bỏ tô`), không đè nút `Tra` phía dưới của Smart Dictionary, dùng CSS Custom Highlight API (`passage-hl-*`), lưu thiết bị `reading-highlights:v1:${versionId}` (tối đa 200 mục), dùng chung cho Mock Test, Practice và Review.
- Đã triển khai `option-eliminations.ts` + tích hợp vào `QuestionPanel` & `ExamController`: click chuột phải hoặc nút `×` cạnh từng đáp án A–D để gạch ngang đáp án loại trừ (`reading-eliminations:v1:${sessionId}`), bảo vệ không mất đáp án đang chọn, tự bỏ gạch khi chọn lại và giữ nguyên menu chuột phải gốc khi đang bôi đen chữ.
- Đã triển khai `split-pane.tsx` (`35%–70%`, `reading-split-ratio:v1`, nhấp đúp đặt lại `55%`, hỗ trợ phím mũi tên/`Home`/`End`/`Enter`, đồng bộ nút `Đoạn văn rộng`) và mở rộng phòng thi lên full-width (`calc(100% - 1.5rem)`) giống trang Chữa đề.
- Kiểm chứng: `typecheck` (0 lỗi), `eslint` (0 lỗi), `vitest` (`301 passed | 16 skipped`, gồm 16 unit test mới), `test:bundle` (26 asset client sạch), `next build` đạt và khởi động lại `http://127.0.0.1:3000`. Kiểm tra Chromium trực tiếp (1440px & 390px, sáng/tối) đạt 0 console/page error, 0 HTTP 4xx/5xx, 0 tràn ngang mobile; xác minh thực tế vòng đời highlight (`apply → reload → Bỏ tô`), kéo chia cột (`779 → 901px`, `63.6%`, reset `55%`), nút `Đoạn văn rộng` (`64% ↔ 55%`), gạch bỏ đáp án A (`×`) và B (chuột phải) bền qua reload và bảo toàn menu ngữ cảnh khi bôi chữ. [Kế hoạch](superpowers/plans/2026-12-23-wave1-reading-ux-tools.md).

### Card Từ vựng nên học Reading — 23/12/2026

- Đã triển khai `RecommendedVocabularyCard` với công tắc bật/tắt, `Chi tiết` ẩn/hiện IPA và nút nghe US, `+ Thêm` từng từ, `+ Thêm tất cả`, trạng thái đã lưu và thông báo lỗi. Part 5 dùng thẻ đầy đủ ngay trong lời giải AI; Part 6–7 giữ danh sách gọn từng câu và thêm một thẻ gộp, khử trùng theo chuẩn hóa NFC ở cuối cột câu hỏi cho cả Review và Practice. Không thêm lượt gọi LLM nào.
- Mở rộng prompt và schema lời giải với `partOfSpeech`, `ipa`, `cefrLevel` tùy chọn; lời giải cũ vẫn hợp lệ và hiển thị `Chưa có phiên âm` khi thiếu dữ liệu. Khi lưu, ưu tiên `scope` của câu hỏi để giữ liên kết nguồn; từ không định vị được duy nhất trong nguồn vẫn được lưu vào giỏ với phạm vi thư viện thay vì chặn cả lượt thêm tất cả.
- Kiểm chứng: `typecheck`, ESLint các tệp thay đổi, 41 ca Vitest của `reading-ai` và `cr10-ai-validation`, production build và `test:bundle` (26 asset) đều đạt. Trên cổng 3000: Part 7 nhóm 186–190 hiển thị thẻ gộp 14 từ (khử trùng `attentiveness`), cách mục kế tiếp 16px; công tắc, `Chi tiết`, nút âm thanh, `+ Thêm` và `+ Thêm tất cả` hoạt động, cả 14 từ chuyển `✓ Đã thêm`, 11 từ có liên kết về câu gốc và 3 từ lưu dự phòng không có liên kết nguồn. Part 5 câu 101 hiển thị thẻ 7 từ nội tuyến; không có console error. Bản dựng mới đang chạy tại `http://127.0.0.1:3000`.
