# 08 — Decision Log

> Lưu trữ tập trung mọi quyết định kỹ thuật, sản phẩm và quy trình để các phiên AI agent sau kế thừa chính xác, không hỏi lại hoặc tự ý đảo ngược quyết định đã chốt.

---

## 1. Quyết định đã xác nhận (Confirmed Decisions)

| Mã | Ngày | Hạng mục | Quyết định | Căn cứ / Người duyệt |
| :-- | :-: | :--- | :--- | :--- |
| `D-PRE-01` | 2026-12-09 | Phạm vi công cụ AI | Cài đặt & sử dụng 6 bộ Skill + 3 MCP mới (`playwright`, `chrome-devtools`, `codegraph`) + `playwright` CLI/framework + `webanalyze`; giữ nguyên `rea@6.7.0`, `notebooklm`, `figma`. | PO phê duyệt PRE-00 (`docs/tools/INSTALLATION_REPORT.md`) |
| `D-PRE-02` | 2026-12-09 | Loại trừ `craft-anything` & `SoduWork` | Không cài `craft-anything` (early alpha, trùng `rea`, lỗi tải/thiếu CLI rời cho Windows) và không cài `SoduWork` (nền tảng độc lập ~398 MB, không tích hợp Skill/MCP Antigravity). | PO phê duyệt PRE-00 (`docs/tools/TOOL_COMPATIBILITY.md`) |
| `D-PRE-03` | 2026-12-09 | Quyền riêng tư & Telemetry | Tắt mặc định telemetry cho `codegraph` (`telemetry off` + `--no-telemetry`) và `chrome-devtools-mcp` (`--no-usage-statistics --no-performance-crux`); không tự gọi API trả phí. | Yêu cầu PRE-00 §5 (`docs/tools/TOKEN_OPTIMIZATION_POLICY.md`) |
| `D-T00-01` | 2026-12-09 | Ranh giới sản phẩm | Website **chỉ chuyên luyện đề TOEIC Listening & Reading**; loại bỏ khóa học, Speaking & Writing, giao tiếp, mạng xã hội, diễn đàn. | Yêu cầu PO tại TASK 00 |
| `D-T00-02` | 2026-12-09 | Trì hoãn chốt Tech Stack tới TASK 07 | **Chưa chốt** framework/database ở giai đoạn này; quyết định ở `TASK 07.01 (ADR-001)` dựa trên bằng chứng PRD & ngân sách. | Yêu cầu TASK 00 & CR-01 §8 |
| `D-T00-03` | 2026-12-09 | Cơ chế cổng phê duyệt (Stage-Gate) | Không tự động chuyển giữa các TASK lớn (`G0` → `G10`). | Yêu cầu TASK 00 & CR-01 §8 |
| `D-T00-04` | 2026-12-09 | Bảo mật đáp án & lưu bài kép | Không trả đáp án đúng/lời giải xuống client trước khi nộp; lưu tiến trình kép (local + server idempotent). | Nguyên tắc kiến trúc (R-05, R-06) |
| `D-T01-01` | 2026-12-09 | Chuẩn hóa cấu trúc `research/` | Áp dụng 7 thư mục con trong `research/` và 11 báo cáo `research/environment/01..11`. | TASK 01 |
| `D-T01-02` | 2026-12-09 | Phân vai công cụ nghiên cứu chính thức | Browser Agent *(chính UI/UX)*, Chrome DevTools MCP *(chính CSS/Network/Audio/Perf)*, Playwright MCP & REA *(bổ trợ)*, Webanalyze *(header nhanh)*. | Thực nghiệm TASK 01 (`10_RESEARCH_TOOL_STRATEGY.md`) |
| `D-CR01-01` | 2026-12-09 | **Framework First – Content Later** *(đóng `D-PO-02`)* | Xây dựng toàn bộ bộ khung website hoàn chỉnh trước bằng dữ liệu mẫu tự tạo gắn nhãn **`DEMO` / `TEST DATA`** (gồm Full Test 200 câu, Practice, Mini Test); PO bổ sung kho đề thật sau qua Admin. | **CHANGE REQUEST 01** (PO) |
| `D-CR01-02` | 2026-12-09 | **Data-Driven Architecture & Exam Versioning** | Tuyệt đối không hardcode câu hỏi, đáp án, bộ đề, đường dẫn audio/ảnh hoặc lời giải; hỗ trợ Part 1–7, câu đơn & nhóm câu (3/4 đáp án), bulk import, validation trước publish, và phiên bản đề bất biến (`test_version`). | **CHANGE REQUEST 01** §3 |
| `D-CR01-03` | 2026-12-09 | **Rút gọn nghiên cứu website (`TASK 02–03`)** | Rút gọn `TASK 02` & `TASK 03` từ 11 xuống **5 chuyên đề/site** tập trung vào UI/UX, luồng nghiệp vụ và kiến trúc các Engine; bỏ khảo sát số lượng đề và nội dung câu hỏi. | **CHANGE REQUEST 01** §2 & §6 |
| `D-CR01-04` | 2026-12-09 | **Chốt danh mục 24 Modules & 5 Waves** *(đóng `D-PO-06`, `D-PO-07`)* | Toàn bộ 24 module (`M01`–`M24` + `M00` schema/seed) được đưa vào phạm vi triển khai theo **5 Waves**, trong đó **Admin & Import (`M17`–`M22`)** xây ở **Wave 2** trước **Learner Runtime (`Wave 3`)**. `M14` thiết kế data-driven gắn với đề, không dùng API từ điển trả phí. | **CHANGE REQUEST 01** §4 & Kế hoạch đã duyệt |

---

## 2. Quyết định còn mở chờ Product Owner phê duyệt (Open PO Decisions)

| Mã | Câu hỏi quyết định | Phương án & Đề xuất của Team | Cần chốt trước |
| :-- | :--- | :--- | :-: |
| `D-PO-01` | **Tên sản phẩm & tên miền dự kiến**? | Giữ tên làm việc `TOEIC Practice` trong tài liệu nội bộ cho tới khi PO chốt thương hiệu độc lập. | TASK 06 / TASK 10 |
| `D-PO-03` | **Mô hình kinh doanh** (miễn phí / freemium / nội bộ)? | Thiết kế sẵn cờ `access_tier` trên dữ liệu đề thi để linh hoạt mở rộng, chưa gắn cổng thanh toán ở bản khung đầu. | TASK 05 |
| `D-PO-04` | **Ngân sách hạ tầng hàng tháng** tối đa? | Đề xuất mức tối ưu chi phí (\$0–\$50/tháng) với storage audio ít phí egress; chốt cùng stack ở `ADR-001`. | **TASK 07** |
| `D-PO-05` | **Quy mô người dùng mục tiêu** giai đoạn đầu? | Thiết kế mặc định cho quy mô vừa (1.000–20.000 MAU, 50–500 thi đồng thời). | TASK 07 |
| `D-PO-08` | **Phương thức đăng nhập** (`M03`)? | Đề xuất Email/Password + Google OAuth. | TASK 05 / TASK 07 |
| `D-PO-09` | Có cho phép **làm thử Guest** ở bản khung đầu không? | **ĐÃ CHỐT (`D-T02.1-01`)**: Cho phép làm bài không cần đăng nhập (Guest mode với lưu tiến trình cục bộ). | ĐÃ ĐÓNG (`TASK 02.1`) |
| `D-PO-10` | Có khởi tạo **Git repository cục bộ** (`git init`) cho `D:\TOEIC-PRACTICE` không? | **Khuyến nghị: CÓ** (cục bộ, chưa đẩy remote). | **Trước TASK 02 / 08** |
| `D-PO-11` | Ở TASK 06, duyệt thiết kế qua **HTML Prototype** hay **Figma**? | **Khuyến nghị: HTML Prototype + Design Tokens** trong `design/`. | TASK 06 |
| `D-PO-12` | **Đăng nhập thủ công khi vào phòng thi ở `TASK 02` & `TASK 03`**? | **ĐÃ CHỐT (`D-T02.1-01`)**: Không đăng nhập (`"không cần đăng nhập cài chế độ không cần đăng nhập"`); phòng thi sau login ghi nhận `NOT VERIFIED`. | ĐÃ ĐÓNG (`TASK 02.1`) |
| `D-T02.1-01` | Phạm vi xác thực `TASK 02.1` & chế độ Guest cho `TOEIC-PRACTICE` | Giữ trạng thái chưa đăng nhập trên Đậu English / ByeTOEIC; thiết kế `TOEIC-PRACTICE` hỗ trợ Guest / Không cần đăng nhập. | ĐÃ CHỐT (`TASK 02.1`) |
| `D-T02.2-01` | Kiến trúc lõi Audio/Timer/Session (`TASK 02.2`) | Chuẩn hóa `AudioTrackSpec` (hỗ trợ cả file rời & timestamp sprite), `TimerEngine` dựa trên `deadline_at` (chống drift), `SessionEngine` lưu kép `IndexedDB` + Server sync theo `revision` & `BroadcastChannel` khóa multi-tab. | ĐÃ CHỐT (`TASK 02.2`) |
| `D-T02.3-01` | Kiến trúc Scoring, Conversion & Review (`TASK 02.3`) | Chấm điểm rule-based (không dùng AI), `ScoreConversionVersion` tách riêng với fallback điểm thô, Review tái sử dụng `QuestionRenderer` và hiển thị an toàn khi thiếu lời giải/transcript/bản dịch; luyện lại câu sai không sửa điểm bài thi gốc. | ĐÃ CHỐT (`TASK 02.3`) |
| `D-T02.4-01` | Analytics, Recommendation & Đóng Giai đoạn Nghiên cứu (`TASK 02.4`) | Tách rạch ròi `Full Test` vs `Practice` vs `wrong_retry`, ngưỡng `>= 15` câu để gắn nhãn Part yếu, 8 quy tắc đề xuất không dùng AI trả phí, phân kỳ MVP (Exam loop + Guest + Admin/Import) vs Phase 2 (Full Analytics/Charts/Recs), và hợp nhất hoàn tất `TASK 02/03` qua `02.1`–`02.4` + `research/final/`. | ĐÃ CHỐT (`TASK 02.4`) |


## 3. TASK 03 — Điều phối và đề xuất chờ duyệt

| Mã | Ngày | Trạng thái | Nội dung |
| --- | --- | --- | --- |
| D-T03-01 | 2026-12-09 | Chỉ thị nhiệm vụ của PO | Yêu cầu hiện hành giao PRD cho TASK 03 và chỉ thực hiện TASK 03. Hồ sơ ByeTOEIC thuộc nghiên cứu TASK 02 hợp nhất. |
| D-T03-02 | 2026-12-09 | Đề xuất chờ G3 | P0/P1 cho MVP; P2/P3 cho các pha sau. Dashboard cơ bản ở MVP, Analytics đầy đủ ở Phase 2. |
| D-T03-03 | 2026-12-09 | Chờ PO | G2.4 chưa có xác nhận trong hồ sơ; G3 chờ duyệt, TASK 04 chưa mở. Việc sử dụng G5 sau G4 chờ xác định. ADR-001 giữ tại TASK 07 theo D-T00-02. |

[Open Decisions](product/12_OPEN_DECISIONS.md) ghi chi tiết phương án. Hạn “TASK 05” trong các D-PO cũ là mốc PRD của kế hoạch trước; dùng hạn ở OD-01–10 cho hồ sơ trình duyệt hiện tại. Các quyết định đã chốt về Guest, Framework First và versioning tiếp tục áp dụng.


## 4. Change Request 02 — Reading First

| Mã | Ngày | Trạng thái | Quyết định |
| --- | --- | --- | --- |
| D-CR02-01 | 2026-12-09 | PO xác nhận | Phase 1 phát hành Reading Part 5–7, Full Reading 100 câu/75 phút, Analytics Reading, Review và Admin. Phase 2 tích hợp Listening, audio, Full L&R 200 câu và tổng điểm 990. Điều chỉnh thứ tự, DEMO và phân kỳ ở D-CR01-01/04 và D-T02.4-01; giữ nguyên data-driven, versioning và Guest. |
| D-CR02-02 | 2026-12-09 | PO xác nhận | Mini Reading thuộc MVP. Dùng preset từ dữ liệu, giữ nhóm câu và chấm điểm thô. |
| D-CR02-03 | 2026-12-09 | Lộ trình cập nhật theo CR-02 | TASK 04R–15R thay kế hoạch cũ sau PRD. Lát cắt 12R đi trước 07R và 12R hoàn thiện trước 13R. 05R kế nhiệm phạm vi kiến trúc TASK 07 cũ; nguyên tắc D-T00-02 được giữ, công nghệ chỉ được chốt khi PO duyệt ADR-001 ở 05R. |
| D-CR02-04 | 2026-12-09 | Chờ PO mở task | G2.4 và G3 chưa có ghi nhận phê duyệt. CR-02 chỉ cập nhật hồ sơ. TASK 04R chỉ bắt đầu sau chỉ thị tiếp theo của PO. |

[Phạm vi Reading](product/READING_FIRST_SCOPE.md) · [Báo cáo CR-02](product/CHANGE_REQUEST_02_REPORT.md). Các mốc TASK cũ ở mục 1–3 giữ để tra quyết định lịch sử. D-PO-11 vẫn chờ chọn định dạng duyệt thiết kế ở 04R.

## 5. TASK 04R — Quyết định thiết kế đang trình duyệt

| Mã | Ngày | Trạng thái | Quyết định |
| --- | --- | --- | --- |
| D-04R-01 | 2026-12-09 | Chỉ thị thực hiện 04R của PO | Brief trực tiếp mở riêng 04R. Giữ lịch sử G2.4/G3, không suy ra phê duyệt nghiên cứu hoặc PRD từ lệnh mở prototype. |
| D-04R-02 | 2026-12-09 | Thiết kế đề xuất | Reading Studio dùng cobalt, nền giấy, sans giao diện và serif passage; hai panel ở desktop/tablet, xếp dọc mobile, dialog navigator ở màn hẹp. |
| D-04R-03 | 2026-12-09 | Quy ước prototype | HTML/CSS/JavaScript độc lập và tokens CSS để duyệt, chưa chọn framework production. Mini Reading theo CR-02; Full biểu diễn 100 vị trí với 12 câu có nội dung. Có điểm thô khi thiếu bảng hợp lệ, ưu tiên đề cương Reading thay cho brief L&R cũ. |
| D-04R-04 | 2026-12-09 | Chờ PO | D-PO-11 được đáp ứng bằng bản HTML để xem thử; định dạng bàn giao dài hạn, thiết kế và việc mở 05R cần PO duyệt. |

[Bản bàn giao thiết kế](design/reading/11_DEVELOPMENT_HANDOFF.md) · [Kiểm chứng](design/reading/12_VERIFICATION_REPORT.md).

## 6. TASK 05R — Chính sách xác nhận và ADR đề xuất

| Mã | Trạng thái | Quyết định |
| --- | --- | --- |
| D-05R-01 | PO xác nhận | Mục tiêu hạ tầng Reading 50 USD/tháng, tính riêng tên miền. Chốt quy mô/overage sau đo tải. |
| D-05R-02 | PO xác nhận | Phiên timed của Guest và Learner chỉ chấm đáp án server đã tiếp nhận hợp lệ trước hạn. Đồng bộ đến muộn không được tính; UI phân biệt local và server ACK. |
| D-05R-03 | PO xác nhận | Hoãn chuyển phiên/lịch sử Guest vào tài khoản sau MVP; giữ Guest luyện theo quyền phiên riêng. |
| D-05R-04 | Đề xuất chờ duyệt | Next.js/TypeScript, Supabase/PostgreSQL/Auth/Storage, Vercel tham chiếu và modular monolith. ADR-001 chưa Approved. |
| D-05R-05 | Chỉ thị PO mở riêng 05R | Thực hiện tài liệu/nháp trong phạm vi brief; trạng thái G2.4/G3 và 04R không thay đổi. 06R cần ủy quyền riêng. |

[ADR-001–006](architecture/22_ARCHITECTURE_DECISION_RECORDS.md) · [Kiểm nghiệm hồ sơ](architecture/23_ARCHITECTURE_ACCEPTANCE_REPORT.md).

## 7. TASK 06R.1 — Architecture approval và Foundation

| Mã | Trạng thái | Quyết định |
| --- | --- | --- |
| D-06R1-01 | PO phê duyệt có điều kiện | Thông qua hướng ADR-001: Next.js/React/TypeScript strict, PostgreSQL, Supabase, REST BFF và modular monolith; chỉ mở 06R.1. Vercel là hosting tham chiếu, chưa cấp quyền triển khai hay mua dịch vụ. Thay trạng thái “chờ duyệt” của D-05R-04 về định hướng; phiên bản chốt sau kiểm tương thích. |
| D-06R1-02 | PO xác nhận | D-PO-10: khởi tạo Git local sau .gitignore, không commit/remote. Dùng Supabase local cho nghiệm thu Auth/migration, không cấp cloud. |
| D-06R1-03 | Đã triển khai nền tảng | Schema private, role runtime giới hạn RLS/column grants và kiểm danh tính phía server. Guest tiếp tục nằm ở quyết định riêng; chưa có Guest endpoint hoặc merge. DEMO dùng shape validator, chưa seed vào DB. |
| D-06R1-04 | Chờ nghiệm thu tích hợp | Host thiếu Docker/Podman; PGlite kiểm DDL/grants trong PostgreSQL nhúng. Ca Supabase local chưa chạy. Chưa cấp lệnh TASK 06R.2. |

[Foundation](implementation/06R.1_FOUNDATION_REPORT.md) · [Kiểm thử](implementation/06R.1_TEST_REPORT.md).

## 8. TASK 06R.2 — Content Foundation

| Mã | Trạng thái | Quyết định |
| --- | --- | --- |
| D-06R2-01 | PO giao 06R.2 | Dùng Supabase local để nghiệm thu, với phạm vi Reading và stack đã duyệt. |
| D-06R2-02 | Đã triển khai | JSON Schema v1 hỗ trợ cả gói độc lập và gói legacy với test đích. Server cấp version, ghim validation theo revision và giữ lịch sử. Catalog dùng projection Published riêng. |
| D-06R2-03 | Chờ nghiệm thu | PostgreSQL native local đã xác minh migration, nghiệp vụ, quyền SQL và API. Supabase Auth và Storage còn cần runtime Docker hoặc Podman. 06R.3 chờ PO mở riêng. |

[Bàn giao](implementation/06R.2_CONTENT_FOUNDATION_REPORT.md) · [Kiểm thử](implementation/06R.2_TEST_REPORT.md)

## 9. TASK 07R — Production UI và Reading Test Engine

| Mã | Trạng thái | Quyết định |
| --- | --- | --- |
| D-07R-01 | PO giao TASK 07R | Gộp Application Shell 06R.3 và Reading Test Engine 07R. Kế thừa thiết kế 04R, PostgreSQL và Supabase. |
| D-07R-02 | Đã triển khai | Guest có cookie riêng và chỉ mở đề công khai. Learner dùng identity Supabase. Manifest và deadline do server cấp. Phiên giữ test version cũ khi đề có bản mới. |
| D-07R-03 | Đã triển khai | Practice theo một hoặc nhiều Part, với tùy chọn không giới hạn hoặc các mốc thời lượng được server xác nhận. Mini Reading dùng preset từ PRD. Nộp bài và tự nộp nằm ở task sau. |
| D-07R-04 | Chờ nghiệm thu | SQL và Guest E2E chạy trên PostgreSQL local. Supabase Auth và Storage cần runtime container để chạy E2E Learner. Chờ PO mở task tiếp theo sau nghiệm thu. |

[Bàn giao](implementation/07R_IMPLEMENTATION_REPORT.md) · [Kiểm thử](implementation/07R_TEST_REPORT.md)

## 10. TASK 07R-AUDIT — Bằng chứng và thứ tự ưu tiên

| Mã | Trạng thái | Quyết định |
| --- | --- | --- |
| D-07RA-01 | Điều khoản đã xác minh | Không mở phiên sau đăng nhập bằng công cụ tự động trên hai website tham khảo. Bằng chứng thay thế cần là mô tả hoặc ảnh đã che nội dung được phép chia sẻ. |
| D-07RA-02 | Đề xuất, chờ PO | Xử lý nghiệm thu Learner/ảnh và khôi phục bài trước, sau đó nộp/chấm, Review và quản lý học tập. Backlog dùng PRD và bằng chứng dự án. |
| D-07RA-03 | Giữ quyết định phạm vi | Giữ chữa sau nộp và đa dạng chế độ Reading. Khoảng thiếu sau đăng nhập ở hai website không được tính là phát hiện đã xác minh. |

[Ma trận](../research/authenticated-audit/03_FEATURE_COMPARISON_MATRIX.md) · [Backlog](../research/authenticated-audit/06_UPDATED_IMPLEMENTATION_BACKLOG.md)

## 11. TASK 08R — Timer, Session và Auto Save

| Mã | Trạng thái | Quyết định |
| --- | --- | --- |
| D-08R-01 | Đã triển khai theo D-05R-02 | Phiên timed của Guest và Learner chỉ tính batch server chấp nhận hợp lệ trước deadline. Draft chưa ACK sau hạn giữ trên thiết bị và có trạng thái rõ. |
| D-08R-02 | Đã triển khai | Một lease server theo phiên, cùng revision và idempotency theo batch. Chồng lấn cùng trường cần lựa chọn; trường độc lập có thể rebase. Web Locks và BroadcastChannel phối hợp các tab cùng trình duyệt. |
| D-08R-03 | Đã triển khai | Timeout ghi latch `locked` và một yêu cầu chờ nộp với snapshot đã khóa. Không thay đổi phạm vi nộp thủ công, Scoring và Review của giai đoạn tiếp theo. |
| D-08R-04 | Chờ Auth end-to-end | Dùng PostgreSQL native kiểm Guest, quyền SQL và worker. Supabase Auth cần runtime local. Giữ NOT VERIFIED cho phần audit tham khảo sau đăng nhập. |

[Bàn giao 08R](implementation/08R_IMPLEMENTATION_REPORT.md) · [Kiểm thử 08R](implementation/08R_TEST_REPORT.md)

## 12. TASK 09R–10R — Nộp, chấm và Review

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-09R10R-01 | Chỉ thị PO | Gộp Submission & Scoring Engine với Review Engine cho Reading Part 5–7. Giữ điều kiện chuyển giai đoạn và phạm vi CR-02. |
| D-09R10R-02 | Đã triển khai | Nộp tay dùng revision đã được máy chủ xác nhận, cùng khóa hàng với autosave/timeout. Submission và result duy nhất theo session. Hàng đợi dùng lease/token 30 giây và 5 lần thử tự động trước khi chủ phiên yêu cầu chấm lại. |
| D-09R10R-03 | Đã triển khai theo BR-12 | Bảng hợp lệ có nguồn và đủ 101 mốc raw 0–100, được duyệt, đơn điệu theo bội số 5 trong thang 5–495. Ghim bảng lúc khóa theo ưu tiên đề → bộ → mặc định. Đề mặc định có điểm thô nếu chưa có bảng. |
| D-09R10R-04 | Đã triển khai | Kết quả và lời giải giữ version cũ. Làm lại tạo phiên mới từ manifest ghim, kể cả khi kho phát hành version mới. Luyện lại câu sai của kết quả dành cho tài khoản và không tính câu bỏ trống vào sổ sai. |
| D-09R10R-05 | Chờ nghiệm thu Auth | PostgreSQL native xác minh quyền role, scoring và phiên Guest. Supabase Auth/Storage local cần runtime để chạy ca Learner và ảnh riêng. TASK 11R chờ chỉ thị PO. |

[Bàn giao 09R–10R](implementation/09R-10R_IMPLEMENTATION_REPORT.md) · [Kiểm thử](implementation/09R-10R_TEST_REPORT.md)

## 13. TASK 11R — Quản lý học tập Reading

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-11R-01 | Chỉ thị PO | Triển khai Dashboard, lịch sử, thống kê, sổ câu sai và sổ từ vựng. |
| D-11R-02 | Đã triển khai | Độ chính xác tổng hợp lấy tổng đúng chia tổng câu trong manifest. Trung bình theo lượt hiển thị riêng. Mặc định dùng Full, Mini và Practice. Wrong retry có bộ lọc riêng. Nhóm kỳ theo Asia/Ho_Chi_Minh. |
| D-11R-03 | Đã triển khai | Luyện lại theo từng version, dùng engine và manifest riêng. Trạng thái ôn dựa trên lượt luyện thực tế. Ngưỡng gợi ý Part kế thừa tối thiểu 15 câu, với tỷ lệ dưới 60% theo ma trận đề xuất. |
| D-11R-04 | Chờ nghiệm thu | Đã chạy PostgreSQL native và Chromium với dịch vụ Auth thử nghiệm. E2E trên Supabase Auth/Storage local còn chờ runtime. TASK 12R chờ PO. |

## 14. CR-03 và TASK 12R — Quản lý nội dung cá nhân

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-12R-01 | Chỉ thị PO · Đã triển khai | Giới hạn ứng dụng vào một UUID Owner do Auth xác minh. Giữ actor hiện có khi dùng cùng UUID. Tắt Guest và đăng ký công khai. |
| D-12R-02 | Đã triển khai | XLSX chuyển sang canonical JSON và dùng chung pipeline kiểm tra, phiên bản và xuất bản. Xuất gói JSON kèm ảnh có checksum. |
| D-12R-03 | Đã triển khai | Ghi chú Review đưa Owner về trình soạn. Sửa phiên bản đã xuất bản đi qua bản nháp mới. Bảng quy đổi chỉ được nhập với nguồn và đủ các mốc hợp lệ. |
| D-12R-04 | Đã kiểm trên PostgreSQL native | Sao lưu schema Reading và ảnh theo snapshot. Tài khoản Auth và cấu hình lưu riêng. Đã thử restore vào database mới và xác minh số lượng bản ghi, ảnh và checksum. |
| D-12R-05 | Chờ nghiệm thu Supabase local | Chromium đã đi hết luồng zero-code với dịch vụ Auth thử nghiệm. Supabase Auth và Storage thật cần runtime container. TASK 13R chờ PO. |

[Bàn giao 12R](implementation/12R_IMPLEMENTATION_REPORT.md) · [Kiểm thử 12R](implementation/12R_TEST_REPORT.md)

## 15. TASK 13R — Nghiệm thu bộ khung Reading

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-13R-01 | Đã kiểm local | Tái tạo database từ migration. Đề Full mới được thêm vào kho trống trên cùng bản build. V2 thay cho lượt mới, V1 giữ điểm và Review theo dữ liệu đã ghim. |
| D-13R-02 | Đã sửa | Dùng lại CSRF còn hiệu lực. Thu hồi ảnh ngoài PostgreSQL khi import bị rollback. Điều hướng khách tới Login và giảm truy vấn hồ sơ Owner đã có. |
| D-13R-03 | Chờ xác minh provider | Nghiệm thu dựa trên PostgreSQL native, Chromium và dịch vụ Auth thử nghiệm. Xác minh Supabase Auth và Storage thật phụ thuộc Docker hoặc Podman. |
| D-13R-04 | Chờ Product Owner | Giữ phạm vi Reading cá nhân. Listening, Hosting và giai đoạn tiếp theo theo chỉ thị riêng. |

[Nghiệm thu 13R](implementation/13R_FINAL_ACCEPTANCE_REPORT.md)

## 16. TASK FINAL — Bàn giao vận hành Windows

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-FINAL-01 | Đã bàn giao | Launcher Windows chạy stack local và website, dùng chế độ lưu dữ liệu hiện tại. Mở trình duyệt sau bootstrap. Stop mặc định xử lý process được ghi nhận. |
| D-FINAL-02 | CONDITIONAL PASS | Build, luồng Owner, kho trống, Full zero-code và backup/restore kiểm trên môi trường thử. Supabase Auth/Storage thật chờ runtime container. |

## 17. CR-04 — Truy cập trực tiếp

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-CR04-01 | PO phê duyệt · Đã triển khai | Dashboard và quản lý đề truy cập trực tiếp trên loopback. Bỏ Auth website theo chỉ thị CR-04. |
| D-CR04-02 | Đã triển khai | Chọn một hồ sơ trong schema Reading. Giữ Actor ID cũ và tất cả khóa ngoại. Khi có nhiều ứng viên, dùng UUID từ cấu hình cũ trước lần mở đầu tiên. |
| D-CR04-03 | Đã triển khai | Giữ role PostgreSQL riêng cho phòng thi, soạn đề và worker, kiểm tra Host, Origin và CSRF. Website xác minh kho ảnh cấu hình trên loopback và dùng bucket riêng nếu chọn Supabase Storage. |

[Báo cáo và bằng chứng kiểm thử](implementation/CR04_REMOVE_AUTHENTICATION_REPORT.md)

## 18. CR-05 — Redesign Reading

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-CR05-01 | PO giao · Đã triển khai | Dùng nhận diện xanh đậm/xanh lá riêng. Ưu tiên không gian đọc Part 7, chữa đề cạnh dẫn chứng và mở đúng Part từ kho. |
| D-CR05-02 | Đã triển khai | Phân loại theo năm xuất bản tại Việt Nam vì schema chưa có năm gốc của đề. Tiến độ từng đề tổng hợp các bản đã làm theo Actor ID. Chỉ bổ sung hàm đọc kho đề. |
| D-CR05-03 | Đã kiểm thử | Giữ truy cập trực tiếp, quy trình import, phiên thi, tính điểm và lưu tiến độ hiện có. Ảnh tham khảo công khai dùng để đối chiếu bố cục. |

[Báo cáo redesign](design/CR05_REDESIGN_REPORT.md) · [Hồi quy](implementation/CR05_TEST_REPORT.md)

## 19. CR-06 — Practice Mode & Mock Test Mode

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-CR06-01 | PO giao · Đã triển khai | Tái sử dụng Unified Reading Engine: Practice Mode (`mode='practice'`) có nút **Kiểm tra** gọi `POST /api/v1/exam-sessions/{id}/check-answer` (atomic, idempotent, khóa đáp án sau kiểm tra trong `reading.practice_checks`), Mock Test Mode (`full_reading`, `mini_reading`) chỉ mở đáp án và lời giải sau khi nộp bài. |
| D-CR06-02 | Đã triển khai | Feedback Policy do server quyết định từ DB: chặn `exam_sync` ghi đè đáp án đã kiểm tra (`ANSWER_LOCKED`), từ chối `check-answer` trong Mock Test (`403 CHECK_ONLY_IN_PRACTICE`), tách `practice_stats` khỏi thống kê năng lực thi thử trong `learning_analytics`. |

[Báo cáo CR-06](implementation/CR06_PRACTICE_MOCK_REPORT.md) · [Kiểm thử CR-06](implementation/CR06_TEST_REPORT.md)

## 20. CR-06.2 — Nhất quán Practice và Mock Exam

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-CR062-01 | Đã triển khai | Check mới dùng lựa chọn đã được autosave xác nhận, ghi một lần khi đang làm bài. Giữ idempotency key khi thử lại cùng thao tác. Đối soát phiên khi thiếu ACK và giữ các thay đổi độc lập với câu đã khóa. |
| D-CR062-02 | Đã triển khai | Mở bản dịch cấp câu sau Kiểm tra, bản dịch cả đoạn sau khi mọi câu trong nhóm của phiên đã được kiểm tra. Full/Mini mở Review theo trạng thái hoàn tất của chính phiên thi. |

## 21. CR-07 — Lời giải AI và cache bền vững

| Mã | Trạng thái | Nội dung |
| --- | --- | --- |
| D-CR07-01 | Đã triển khai | Lưu lời giải AI dưới dạng bản ghi bổ sung. Cache theo phiên bản, nội dung đã ghim, đáp án, ngôn ngữ và phiên bản prompt/schema. Người học xem bản đã duyệt. |
| D-CR07-02 | Đã triển khai | Mặc định tắt provider thật và ngân sách bằng 0. Hàng đợi lưu vị trí trong PostgreSQL. Studio gửi từng lượt khi người dùng chọn chạy hoặc tiếp tục. |
| D-CR07-03 | Chờ cấu hình thật | Đợt thử 20 câu trên provider thật cần API key, quyền gửi nội dung và ngân sách đã xác nhận. |


## 22. N?i dung ETS 2024 Reading v? n?m ?? thi

| M? | Tr?ng th?i | N?i dung |
| --- | --- | --- |
| D-ETS2024-01 | PO giao v? ph? duy?t th?c thi | Nh?p ??ng 10 ?? RC c?ng ??p ?n RC t? th? m?c Drive m?i. Kh?ng nh?p LC, audio, transcript ho?c ebook l?i gi?i. |
| D-ETS2024-02 | ?? tri?n khai | Metadata n?m g?c `test.examYear` n?m trong g?i n?i dung ghim theo phi?n b?n; catalog ch? l?y tr??ng n?y. Ng?y xu?t b?n gi? ri?ng; ?? ch?a bi?t n?m kh?ng suy t? ng?y nh?p. |
| D-ETS2024-03 | ?? xu?t b?n v? ki?m local | 10 Test, 1.000 c?u/??p ?n, 270 ?nh. 10 l??t ch?m ??ng h?t ??t 100/100 b?ng rollback; UI ki?m tr?n database sao ch?p. B?n sao l?u ??y ?? tr??c/sau nh?p. |
| D-ETS2024-04 | Gi?i h?n d? li?u ?? ghi nh?n | ?o?n ??c d?ng ?nh g?c; Part 6 c? marker d??i ?nh, kh?ng c? ch?n ch?/highlight tr?n scan. Kh?ng t? sinh l?i gi?i, d?ch ho?c quy ??i ?i?m. Ch?a ??i so?t th? c?ng t?ng k? t? OCR. |

[B?o c?o v? b?ng ch?ng](implementation/ETS2024_READING_IMPORT_REPORT.md)


## 23. CR-08 — ETS Reading 2023 và 2025

| Mã | Trạng thái | Quyết định |
| --- | --- | --- |
| D-CR08-01 | Đã thực hiện | Sol phân tích nguồn và nghiệm thu. Luna hỗ trợ kiểm kê, OCR và sửa lỗi xác định được từ nguồn. Tesseract và script local xử lý các thao tác lặp lại. |
| D-CR08-02 | Đã xuất bản local | Nhập 10 đề RC 2023 và 3 đề RC 2025 có khóa đáp án đối chiếu được. Giữ năm gốc theo phiên bản và dùng pipeline Admin hiện có. |

[Checkpoint CR-08](implementation/CR08_HANDOFF.md).

### Đề xuất cải tiến lời giải Reading

- Chờ duyệt thiết kế dùng chung bản lời giải, chọn mục phản hồi theo phiên và dùng ngân hàng câu đã duyệt để luyện lại. [Căn cứ và cách đo](design/READING_EXPLANATION_LEARNING_DESIGN.md).

### Đề xuất chuyển Part 6–7 sang văn bản

- Chờ Product Owner duyệt bản chữ làm mặc định cho đoạn đã rà soát. Giữ nguyên văn, vị trí chỗ trống và cấu trúc có ý nghĩa, giữ ảnh khi ảnh mang dữ kiện. Bản thử dùng hai nhóm câu đã gặp vấn đề cùng một mẫu DEMO có bảng và nhiều tài liệu. [Tiêu chí và căn cứ](design/READING_PART_6_7_TEXT_CONVERSION_PROPOSAL.md)
- Product Owner giao triển khai bản thử. Đã thêm trường tùy chọn `inlineLabel` vào khối chỗ trống, dùng lời giải biên soạn qua bộ nhập, xuất bản phiên bản kế nhiệm trên local sau khi kiểm tra bằng bản sao. Hai nhóm đạt nghiệm thu. Mở rộng các đề còn lại và định vị dẫn chứng theo ô bảng thuộc bước tiếp theo. [Báo cáo triển khai](implementation/READING_TEXT_PILOT_REPORT.md)

### Giao diện người học xanh lá

- Product Owner chọn toàn bộ luồng người học. Dùng điều hướng bên trái, bố cục đọc hai cột và lời giải dưới từng câu với nhận diện TOEIC Practice. Màu tối theo thiết lập hệ thống. Trạng thái trong kho đề dựa trên việc đề đã có lượt hoàn thành hay chưa. [Bộ màu và bố cục](../src/app/learner.css)

### Bảng chỉ dẫn ETS 2024 Test 10

- Đã chuyển nhóm câu 147–148 sang văn bản theo từng tòa nhà và nội quy, kèm lời giải có dẫn chứng. V2 được dùng cho lượt mới. Lượt đã mở đọc phiên bản đã ghim.

### Kiểm chứng lời giải ba website — 12/12/2026

- PO yêu cầu truy cập và kiểm thử Đậu English, ByeTOEIC, ProTOEIC. Đã xác nhận lời giải hiển thị trực tiếp ở các mẫu Practice/Review; chưa kết luận nội dung do người viết hay AI, hoặc được lưu trước hay sinh ngầm. Đây là ghi nhận nghiên cứu, không mở task triển khai hoặc thay đổi gate. [Chi tiết kiểm tra](../research/authenticated-audit/07_EXPLANATION_AVAILABILITY_CHECK.md)

### Tự tạo lời giải Practice — 12/12/2026

- PO chọn lời giải AI hiện ngay sau kiểm tra tự động ở Part 5–7. Dùng lời giải sẵn trước, chỉ tạo khi thiếu, lưu theo cache/version hiện có. Áp dụng cấu hình local `AI_AUTO_APPROVE=1`; bản có lỗi không tự công bố. Không mở thêm phạm vi Mock đang làm, OCR ảnh hoặc tạo hàng loạt. [Triển khai và kiểm thử](implementation/CR07_AI_EXPLANATION_REPORT.md)


### Chuyển toàn bộ đoạn Reading sang văn bản

- PO đã giao triển khai trên toàn bộ kho hiện có. Dùng dữ liệu/PDF đã có local; không lấy câu hỏi từ các website tham khảo và không gọi OCR trả phí. Chỉ giữ ba ảnh có minh họa/sơ đồ; chuyển thêm 615 ảnh quét chữ qua bản nhập có phiên bản.
- Lượt mới dùng bản chữ mới; lượt đang dở và lịch sử giữ phiên bản đã ghim. Cần bắt đầu lượt mới để xem thay đổi. Chuyển chữ không tự bổ sung các lời giải còn thiếu.
- Mức kiểm tra gồm toàn bộ cấu trúc và các cảnh báo OCR được đối chiếu; chưa có nghiệm thu biên tập thủ công từng ký tự của toàn bộ đoạn đọc. [Phạm vi và manifest](implementation/READING_ALL_TEXT_CONVERSION_REPORT.md).

### CR09 — Smart Dictionary, 12/12/2026

- PO đã giao thực hiện đầy đủ trong brief CR09. Giữ stack hiện tại, tái sử dụng cấu hình Groq free-plan đã có; không tự bật provider trả phí hay dùng API từ điển riêng của website tham khảo. Nguồn provider phía Đậu/Bye chưa biết; Pro có request Google quan sát được, không suy rộng thành provider AI chung.
- Chọn local-first với ba cache PostgreSQL tách khỏi lời giải, dữ liệu từ cá nhân tách khỏi nội dung đề có phiên bản. Chưa nhập bộ từ Anh–Việt bên ngoài khi chưa xác minh quyền sử dụng. IPA/CEFR thiếu nguồn để trống; phát âm dùng giọng tổng hợp có trên thiết bị.
- Áp dụng guard theo actor khi có Mock Full/Mini chưa hết hạn đang làm/tạm dừng. Đây là lựa chọn triển khai bảo thủ để không vòng qua bằng tab library; không ghi nhận thành yêu cầu PO riêng.
- Migration bổ sung đã áp dụng sau backup, giữ nguyên số đề/phiên bản/lượt/kết quả. Bản CR09 đang hoàn tất kiểm thử; trạng thái thực thi ở [báo cáo09](../research/CR09-smart-dictionary/09_TEST_REPORT.md), kiến trúc thực tế ở [báo cáo06](../research/CR09-smart-dictionary/06_SYSTEM_ARCHITECTURE.md).

### CR09 — Bản local đã chạy, kiểm chứng cuối

- Native browser v2 đạt12/12, production build/restart đạt. Prompt/cachev2 tách nhiệm vụ dịch trọn câu và từ chối provider thay thế text đã chọn; kết quả v1 sai không được dùng lại qua key mới. Một câu tự viết đã kiểm tra thật trên Groq; chưa có benchmark ngôn ngữ diện rộng.
- Giữ giới hạn đã nêu: chưa có bộ EN–VI ngoại tuyến, IPA/CEFR mới chưa có nguồn tin cậy, highlight phụ thuộc CSS Highlight/anchor, giọng US/UK tùy thiết bị. [Bàn giao](../research/CR09-smart-dictionary/08_IMPLEMENTATION_REPORT.md) · [Kiểm thử](../research/CR09-smart-dictionary/09_TEST_REPORT.md).

### CR10 mới — Reading Practice & Mock Feature Parity, 13/12/2026

- PO giao brief mới thay phạm vi CR10 trước: chỉ hoàn thiện kho/cấu hình, Practice, Full/Mini Mock, Part5–7, Result/Review và công cụ hỗ trợ trực tiếp. Chỉ thị này cho phép audit/research/implement/test/fix liên tục trong CR10; không mở Listening, FSRS, Tutor, thanh toán, cộng đồng hoặc đa người dùng. Không tự phê duyệt gate ngoài tác vụ.
- Kế thừa stack/engine/CR09. Giữ timer, scoring theo khóa chuẩn, lease/revision, autosave và version pinning. Part6–7 hiện nhóm mặc định; kiểm nhóm chạy tuần tự qua ACK/idempotency hiện có. Hiện đáp án ngay là opt-in; không tự tạo AI hàng loạt.
- Mở rộng schema AI tương thích cache cũ. Chỉ phản hồi mới bắt buộc đủ bước/mẹo/bản dịch được yêu cầu; bản thiếu vào needs_review. Cache hợp lệ cũ không bị tạo lại hoặc đổi key chỉ để thêm mục. Mock chặn các đường hỗ trợ cross-scope, cả Admin export/source/preview và media không thuộc phiên.
- Ghi chú/bookmark/annotator mới ở Practice lưu trên thiết bị theo version/câu, có sổ tra lại và xuất JSON; sổ server Review hiện hữu giữ nguyên. Không coi device notes là dữ liệu đã được backup DB/media, chưa có nhập lại JSON.
- Rà toàn catalog READ ONLY, chỉ sửa nội dung có nguồn local xác minh; backup DB/media và thử bản sao trước supersede/publish. Các phiên/lịch sử giữ nguyên bản đã ghim. Không reset/migration trong CR10, không provider thật/paid hoặc push main. [OCR](implementation/CR10_OCR_AUDIT.md) · [Security](implementation/CR10_SECURITY_AUDIT.md) · [Matrix](../research/CR10-feature-parity/02_FEATURE_PARITY_MATRIX.md).
- Hai vòng production cuối đã PASS liên tiếp trên bản tách riêng `piwj66xcQKi-fQ1rXpZIJ`: mỗi vòng28 browser +260 Vitest, zero skip,7 kiểm thử audit OCR, typecheck/lint/bundle22 client assets; so16 ảnh chuẩn không cập nhật. Hash artifact/source/manifest giữ nguyên và IPC teardown đạt. Các lượt thăm dò, build bị writer khác thay và lỗi ghi PNG không tính; test evidence dùng thư mục riêng từng vòng. [Bằng chứng](implementation/CR10_BROWSER_TESTS.md).
- Chốt sau sửa OCR cuối và sửa assertion giỏ từ khớp cả paragraph/textarea: chạy lại đủ hai vòng toàn diện **171,021s/152,052s**, thêm bước READ ONLY catalog/nguồn/backup/history vào mỗi vòng. Cả hai cùng fingerprint190 phiên bản `9c5453c5450bce7e2c7a2c8e1cddff27d0d33d9da299f1eba1b560e2abb39d43`; không dùng cặp trước sửa cuối hoặc cặp có lỗi selector để đáp ứng yêu cầu hai vòng cuối. [Seal](../artifacts/CR10/final-validation.json).
- Nội dung cuối:25 vị trí riêng biệt (22 đoạn/3 prompt) trên18 đề;25 successor publications gồm các lần khôi phục, giữ nguyên khóa. Ràng buộc lại150 mục nguồn/141 rủi ro prompt vào version/field/hash hiện hành;166 cảnh báo nguồn thô và68 regex đã có quyết định, không phải lỗi còn lại. Kiểm READ ONLY xác nhận0 lỗi cấu trúc/hồi quy/lỗi xác nhận còn mở/rủi ro chưa phân loại trong phạm vi phát hiện,85 package nguồn/621 media và history82 phiên/45 kết quả giữ so với backup ngay trước round4/5. Không thay ý nghĩa checkpoint81-session hoặc124-version lịch sử, không chứng nhận mọi ký tự ngoài các vị trí đã rà. [OCR hiện hành](implementation/CR10_OCR_AUDIT.md).
- Bàn giao CR10 local, cập nhật architecture/API, hướng dẫn và ma trận theo bằng chứng. Giữ website3000; các server thử3160/3177 đã dừng. Không phê duyệt thay PO cho gate khác, không mở task kế tiếp, không commit/push hay provider thật trong phiên này; mốc Git40ac3b4 do phiên/tiến trình khác đã có khi tiếp tục được giữ nguyên.

### D-CR10.2 — Hybrid Rendering (`Structured HTML` + `Image OCR Overlay`) & PDF Pipeline, 15/12/2026

- Chọn kiến trúc **Hybrid Rendering (Phương án C)**: văn bản Part 5–7, email/bảng biểu dùng Structured HTML thuần cho reflow/font scaling/selection; riêng ảnh phức tạp/biểu đồ dùng `image.ocrOverlay` (lớp text trong suốt định vị phần trăm trên `<img>`) để vừa giữ nguyên trực quan, vừa cho phép tra từ Smart Dictionary, StudyNotes và ghim `mark[data-evidence]` qua trường `field = ocr:<spanId>`.
- Mở rộng `reading.evidence_refs` theo hướng additive (thêm cột nullable `field`, không tạo bảng mới để giữ bất biến `60` bảng nền tảng), giữ nguyên 100% các `evidence_refs` cũ (`field IS NULL`) và toàn bộ 27 đề/190 versions đã xuất bản.
- Dùng `scripts/pdf-to-package/pipeline.py` chạy ngoại tuyến qua Python 3.12 (`PyMuPDF` + `XY-cut` + `PaddleOCR` tùy chọn / fallback `Tesseract TSV`), không thêm dependency runtime nặng vào container Next.js.
- **Cập nhật triển khai 19/12/2026 (PO phê duyệt hoàn thiện)**: Đã bật bản build CR10.2 hoàn chỉnh trên `http://127.0.0.1:3000` kèm semantic layout bảo toàn 100% DOM code-point offset (Email KV grid, Chat thread bubbles, Double/Triple Passage cards), highlight từ điển trên `.ocr-span`, `StudyNotes` NFC code-point, và hoàn thiện adapter `PaddleOCR`/`OCRmyPDF` cho `scripts/pdf-to-package/pipeline.py`. Giữ nguyên 27 đề đã xuất bản và toàn bộ lịch sử học; chưa push GitHub.

### Đối chiếu thao tác tra từ — 19/12/2026

- Phạm vi lần này là kiểm định hành vi. Khi đối chiếu, phân biệt vùng chữ đang được chọn, popup tra nghĩa và vệt tô được lưu. Hướng dẫn công khai xác nhận khác biệt ở bước bấm Tra sau khi kéo chọn. Chưa có quyết định thay đổi thao tác hay giao diện. [Hướng dẫn Đậu TOEIC](https://dauenglish.com/tai-lieu-toeic/quy-trinh-hoc-tu-vung-toeic)
- Phạm vi cần PO xác nhận trước khi sửa gồm luồng bôi chữ, bố cục popup tra nhanh và vị trí hiển thị đích lưu từ. Đối chiếu hiện tại dựa trên hướng dẫn công khai, mẫu Practice Part 5 lưu trong CR09 và mã hiện hành.

### Nhãn số và màu dẫn chứng Part 7 — 19/12/2026

- PO duyệt nhãn số ngay trên dẫn chứng và màu riêng theo câu dựa trên ảnh tham khảo. Màu lấy theo thứ tự của toàn nhóm để giữ ổn định khi lọc. Số hiển thị dùng cùng quy tắc đánh số với thẻ câu hỏi. Nhãn được dựng bằng CSS để dữ liệu văn bản dùng cho sao chép, tra từ và ghi chú giữ đúng vị trí ký tự. Dùng cùng cách gắn nhãn cho dẫn chứng có sẵn và dẫn chứng AI hợp lệ.

### Nguồn từ vựng theo đề và Part — 19/12/2026

- PO chọn điều hướng giỏ từ theo đề và Part. Từ được lưu từ nhiều nơi xuất hiện trong từng nhóm liên quan và dùng chung thẻ ôn. Dùng mã đề ổn định qua các phiên bản và liên kết nguồn được ghi cùng giao dịch lưu từ. Migration bổ sung liên kết từ nguồn cũ đã xác minh, áp dụng quyền tài khoản và khóa Mock của từ điển.

### Bỏ tự tô từ đã lưu — 20/12/2026

- PO chọn bỏ hẳn việc tự tô từ trong Giỏ từ để màu tô không bị hiểu nhầm là manh mối trong bài đọc. Thao tác tô sáng của người học tiếp tục dùng vị trí đã lưu.

### Đề xuất ưu tiên ôn Reading — 20/12/2026

- Chờ PO chọn phạm vi triển khai. Phương án đề xuất là dùng Sổ câu sai và Giỏ từ hiện có để đưa một lượt ôn ngắn lên Dashboard, rồi đo kết quả trước khi đầu tư lịch ôn nâng cao hoặc phân cấp bài đọc. [Căn cứ và tiêu chí thử](../research/READING_RESEARCH_FOLLOWUP_2026-12-20.md)

### Gọn thẻ Kho đề Reading — 20/12/2026

- PO chọn một danh sách chung với hai nút Luyện tập và Thi thử trên từng đề đủ điều kiện. Thi thử dùng cấu hình Full Reading hoặc Mini đã xuất bản. Các đường dẫn cũ đến đề và Part tiếp tục hoạt động. Mỗi trang chế độ hiển thị phiên đang dở hoặc chờ chấm thuộc chế độ đó.
- PO yêu cầu đưa bản mới vào chạy trên cổng local 3000 sau khi hoàn tất kiểm thử.

### Bỏ khối tìm và lọc đề — 20/12/2026

- PO yêu cầu bỏ khối tìm và lọc trên Kho đề cho gọn. Kho đề dùng thanh chọn năm và danh sách thẻ. Các đường dẫn theo Part và tham số lọc cũ vẫn được hỗ trợ.

### Trang kết quả Reading — 20/12/2026

- PO chọn luồng trong ảnh tham chiếu Đậu TOEIC. Trang kết quả trình bày điểm và thống kê theo Part, với các thao tác Xem lại bài thi, Làm lại đề và Quay lại kho đề. Điểm quy đổi chỉ hiển thị khi bài có kết quả quy đổi đã lưu.
- Khi có lượt thi thử đang mở, trang tổng kết vẫn hiển thị điểm và thống kê. Trang chữa đề tiếp tục dùng kiểm tra ở máy chủ và giải thích rõ khi bị khóa. Thay đổi dùng dữ liệu và API hiện có.

### Phạm vi kế hoạch nghiên cứu Đậu English — 20/12/2026

- PO yêu cầu lập kế hoạch cho việc ghi nguyên nhân sai và ôn từ từ ngữ cảnh đã gặp. Dùng kết quả đối chiếu với Review, Sổ câu sai và Giỏ từ để đề xuất ưu tiên sau nghiên cứu. [Kế hoạch](../research/DAU_ENGLISH_READING_REVIEW_RESEARCH_PLAN.md)
- Sau nghiên cứu, đề xuất ưu tiên lối về câu gốc trong flashcard cho thẻ có nguồn đã xác minh, rồi thử nhãn lý do sai trong Review. Chờ PO chọn phạm vi triển khai. [Căn cứ và thứ tự đề xuất](../research/DAU_ENGLISH_READING_REVIEW_RESEARCH_REPORT.md)

### Phạm vi xác minh HTML Reading — 20/12/2026

- PO yêu cầu kiểm thử bố cục câu hỏi và đối chiếu các trang tham khảo. Giữ kết luận theo từng mẫu đã quan sát. Với ảnh có lớp OCR, mã nguồn xác nhận web local hỗ trợ hiển thị, còn hành vi tương ứng ở ba trang tham khảo chưa được xác định. Phiên kiểm tra ghi nhận lỗi tải phòng thi local để theo dõi riêng.

### Bốn chỉ số kết quả Reading — 20/12/2026

- PO giới hạn thay đổi ở bốn chỉ số tham chiếu ByeTOEIC. Khối thống kê dùng dữ liệu kết quả đã lưu, nằm giữa phần điểm và kết quả theo Part. Hiển thị bốn cột trên máy tính và hai cột trên điện thoại.

### Thao tác trên trang kết quả Reading — 20/12/2026

- PO chọn thứ tự ba nút theo ảnh Đậu TOEIC. Nút Quay lại danh sách được nhấn màu theo giao diện TOEIC Practice. Khi còn lượt thi thử đang mở, hàng nút vẫn hiển thị với giải thích cạnh hai thao tác tạm khóa và lối quay lại Kho đề.

### Tiếp tục thao tác khi còn bài thi đang dở — 20/12/2026

- PO chọn để người dùng tự mở và nộp từng lượt đang dở. Trang kết quả giữ thao tác đã chọn và kiểm tra lại khi người dùng yêu cầu. Máy chủ kiểm tra bài đang mở trước khi trả lời giải hoặc tạo lượt làm lại mới. Mã gửi lại vẫn truy hồi được lượt đã tạo.

### Mở ngay đề đã nộp — 20/12/2026

- PO làm rõ nút Xem lại bài thi phải mở trực tiếp đúng lượt vừa nộp. Khi còn lượt thi thử khác, trang hiển thị đề và lựa chọn đã lưu ở chế độ chỉ xem. Sau khi lượt thi thử kết thúc, nút tải lại lời giải mở phần chữa tại cùng câu. Luồng xử lý bài đang dở vẫn áp dụng cho nút Làm lại.

### Bảng câu hỏi sau khi thi thử Reading — 20/12/2026

- PO yêu cầu hiển thị kết quả từng câu theo Part và màu trạng thái dựa trên ảnh tham khảo ByeTOEIC. Các ô dùng để xem nhanh. Nút Xem lại bài thi tiếp tục mở đề và lời giải theo quyền hiện có.
- Bảng dùng truy vấn kết quả từng câu đã được kiểm tra quyền. Khi một lượt thi thử khác đang mở, trang giữ điểm và thống kê tổng, đồng thời báo bảng đang tạm khóa. Khi truy vấn bảng bị lỗi, người học vẫn có thể xem tổng kết và tải lại trang.
- Theo yêu cầu xem trực tiếp, đã đưa bản cập nhật lên cổng 3000 và mở kết quả DEMO ở phiên riêng để minh họa đủ ba trạng thái khi bài thi cá nhân còn mở.

### Làm lại ngay bài thi Reading — 20/12/2026

- PO yêu cầu Làm lại hoặc Thi lại mở thẳng đúng đề ở một lượt mới. Full Reading và Mini Reading giữ phiên bản, số câu và thời lượng của lượt gốc. Các lượt đang dở vẫn thuộc lịch sử của người học. Chế độ Luyện tập phản hồi từng câu tiếp tục áp dụng quy tắc khóa trợ giúp trong lúc thi thử.

### Điều hướng từ bảng câu hỏi sau khi thi — 20/12/2026

- Bấm ô câu mở trực tiếp vị trí của câu trong lượt đã chấm. Bấm số tổng mở câu đầu tiên của nhóm và hiện danh sách đã lọc. Các nhóm có 0 câu và trường hợp còn lượt thi thử mở hiển thị số liệu tổng; quyền xem từng câu được kiểm tra trên máy chủ.

### Xem câu ngay dưới bảng kết quả — 20/12/2026

- PO làm rõ rằng bảng gốc phải tiếp tục hiển thị khi chọn câu hoặc nhóm. Câu được chọn mở dưới bảng trên cùng trang. Bấm số tổng hiển thị toàn bộ danh sách của nhóm trong phần chi tiết để chọn từng câu. Nút Xem lại bài thi vẫn mở trang chữa đầy đủ.

### Hiện bảng ngay sau khi nộp bài — 20/12/2026

- PO báo bảng bị ẩn sau khi lượt thi đã được chấm vì còn lượt khác đang mở. Bảng và bộ lọc dùng trạng thái đã lưu của chính lượt đã nộp, kể cả trong trường hợp này. Chỉ mở đáp án và lời giải sau khi hết lượt thi thử đang mở.

### Mở câu đã nộp trong bảng kết quả — 20/12/2026

- PO yêu cầu bấm ô hoặc một số trong nhóm để mở đúng câu ngay dưới bảng. Trang dùng lại nội dung chỉ xem của bài đã nộp trong lúc lời giải bị khóa. Bấm số tổng hiện danh sách đủ số câu của nhóm và giữ bảng gốc cùng đường dẫn tới đúng vị trí được chọn.

### Đánh giá popup tra từ — 20/12/2026

- PO yêu cầu đánh giá mức dễ sử dụng của Đậu TOEIC và ByeTOEIC. Đề xuất ưu tiên hiển thị trực tiếp nghĩa tiếng Việt trong câu theo mẫu ByeTOEIC, và tham khảo đích lưu theo đề/Part của Đậu TOEIC. Phạm vi yêu cầu là đánh giá giao diện. [Kết quả CR09](../research/CR09-smart-dictionary/01_WEBSITE_COMPARISON.md#đối-chiếu-trực-tiếp-trên-chrome--20122026)

- PO yêu cầu tiếp tục nghiên cứu bằng REA và Chrome DevTools rồi làm lại popup. Bản cập nhật đặt nghĩa chính đầu vùng cuộn, hiển thị nguồn đề/Part và giữ bộ chọn giỏ ở chân popup. Nghĩa khác được chọn làm nghĩa lưu nếu người học muốn. [Ghi nhận triển khai](../research/CR09-smart-dictionary/01_WEBSITE_COMPARISON.md#thiết-kế-lại-popup-toeic-practice--20122026)

- PO chốt ByeTOEIC làm mẫu cho luồng popup. Dùng một vùng cuộn liền mạch, hàng Sửa và Thêm ở chân, và nút Tra bằng AI khi tra dữ liệu sẵn có không có kết quả. Giữ nhận diện TOEIC Practice và dùng API từ điển hiện có. [Ghi nhận CR09](../research/CR09-smart-dictionary/01_WEBSITE_COMPARISON.md#luồng-popup-theo-byetoeic--20122026)

### Wave 1 Reading UX Tools (Highlight, Strikethrough, Split-Pane, Full-Width) — 23/12/2026

- PO phê duyệt kế hoạch [2026-12-23-wave1-reading-ux-tools.md](superpowers/plans/2026-12-23-wave1-reading-ux-tools.md) và giao triển khai toàn bộ 5 task.
- Mọi dữ liệu highlight (`reading-highlights:v1:${versionId}`), gạch bỏ đáp án (`reading-eliminations:v1:${sessionId}`) và tỉ lệ chia cột (`reading-split-ratio:v1`) lưu cục bộ trên thiết bị (`localStorage`), không gửi lên API đồng bộ/chấm điểm và không phá vỡ khóa Mock Test hay schema DB hiện hữu.
- Thanh công cụ highlight luôn đặt phía **trên** vùng chọn để tránh va chạm nút `Tra` của Smart Dictionary ở phía dưới; đánh dấu `data-study-ui` + `data-dictionary-ui`.
- Chặn gạch bỏ đáp án đang chọn, tự bỏ gạch khi chọn lại, và giữ nguyên menu chuột phải gốc khi đang bôi đen văn bản trong đáp án.
- Hydrate `localStorage` trong `useEffect` (khởi tạo mặc định `55%` trên SSR) để tránh lỗi hydration mismatch; giữ đồng bộ nút `Đoạn văn rộng` (`55% ↔ 64%`) để tương thích các kiểm thử hiện có.

### Card Từ vựng nên học Reading — 23/12/2026

- PO giao thực hiện `recommended_vocabulary_card_plan.md`: một thẻ tương tác trong lời giải Part 5, giữ danh sách gọn từng câu ở Part 6–7 và thêm một thẻ gộp khử trùng cuối cột phải cho mỗi nhóm đoạn văn, không phát sinh thêm lượt gọi LLM.
- Giữ tương thích ngược với lời giải AI đã cache: metadata từ loại, IPA và CEFR là tùy chọn; dữ liệu cũ thiếu các trường này vẫn hợp lệ và giao diện báo `Chưa có phiên âm`. `Chi tiết` bật mặc định để lộ IPA/audio ngay khi có dữ liệu.
- Lưu vào Giỏ từ vựng thông minh thử `scope` nguồn trước. Nếu API không định vị được duy nhất từ/cụm từ trong nguồn (`AMBIGUOUS_SOURCE` hoặc `TEXT_OUTSIDE_SOURCE`), lưu dự phòng ở phạm vi `library` với nghĩa AI để không làm hỏng lượt `+ Thêm tất cả`; các từ này không có liên kết về câu gốc. Không bỏ qua chặn từ điển khi đang thi thử nghiêm túc hoặc các lỗi mạng/quyền khác.
- Không commit hay push; cây làm việc tiếp tục chứa các thay đổi trước đó ngoài phạm vi thẻ từ vựng.
