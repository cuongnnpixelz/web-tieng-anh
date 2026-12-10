# CODEX HANDOFF — TOEIC Listening & Reading Platform (`D:\TOEIC-PRACTICE`)

> **Mục đích file này**: Hướng dẫn đầy đủ cho **Codex** (AI Coding Agent) để tiếp nhận toàn bộ kết quả nghiên cứu (`PRE-00` → `TASK 02.4`) và triển khai code sản phẩm đúng kiến trúc, đúng thứ tự Wave, không phải đọc lại lịch sử chat cũ.

---

## 1. Bối cảnh & Nguyên tắc Bắt buộc

- **Sản phẩm**: Website chuyên luyện đề **TOEIC Listening & Reading** (chỉ tập trung luyện đề L&R; không làm khóa học, Speaking/Writing, mạng xã hội hay diễn đàn).
- **Chiến lược cốt lõi (`CR-01`)**: **Framework First – Content Later** + **Data-Driven Architecture**.
- **Chế độ Guest (`D-T02.1-01`)**: Bắt buộc hỗ trợ làm bài **không cần đăng nhập (Guest Mode)** cho `DEMO` và đề công khai (lưu tiến trình cục bộ bằng `IndexedDB`), đồng thời hỗ trợ tài khoản đăng nhập (đồng bộ server).
- **Trạng thái hiện tại**: Toàn bộ giai đoạn nghiên cứu & đặc tả (`TASK 00` → `TASK 02.4`) đã hoàn tất; `src/`, `design/`, `tests/` hiện đang **trống (`0` file)**.

### Luật cứng phải tuân thủ (từ `AGENTS.md`)
1. **Zero Hardcoding**: Tuyệt đối **không** hardcode danh sách bộ đề, câu hỏi, đáp án, lời giải, transcript, bảng quy đổi điểm, hay đường dẫn audio/ảnh vào source code.
2. **Dữ liệu mẫu (`M00`)**: Chỉ dùng dữ liệu tự tạo để dev/test, gắn cờ `is_demo = true` và nhãn **`DEMO / TEST DATA`** rõ ràng. Tuyệt đối **không** sao chép câu hỏi, audio, ảnh từ `dauenglish.com` hay `byetoeic.com`.
3. **Bảo mật đáp án**: Không gửi `correct_option_key`, `explanation`, `transcript`, `translation` xuống frontend trong lúc đang làm bài `full_test` hoặc `mini_test`.
4. **Versioning bất biến**: Mọi lượt thi (`ExamSession` / `TestResult`) gắn chặt `test_version_id` và `score_conversion_version_id`; Admin sửa đề sau này phải tạo version mới, không làm sai lệch lịch sử cũ.
5. **Chấm điểm xác định (Deterministic)**: Chỉ chấm điểm theo rule-based `AnswerKey`; **không** dùng AI để chấm đúng/sai và **không** gọi API AI trả phí.
6. **Xử lý thiếu dữ liệu (`CR-01`)**: Review & Scoring phải chạy bình thường không crash khi đề chưa có `explanation`, `transcript`, `translation` hoặc `ScoreConversionTable` (hiển thị placeholder an toàn / fallback điểm thô + `%`).

---

## 2. Tài liệu Codex PHẢI đọc trước khi code

Chỉ đọc các file cốt lõi sau (không cần đọc toàn bộ thư mục `research/` trừ khi cần chi tiết):

1. `AGENTS.md` — Quy tắc workspace & Windows runtime (`Python 3.12` tại `C:\Users\ACER\AppData\Local\Programs\Python\Python312\python.exe`).
2. `research/final/09_PRD_INPUT.md` — Đầu vào sản phẩm & kiến trúc cốt lõi.
3. `research/final/03_CONSOLIDATED_MODULE_REQUIREMENTS.md` — Đặc tả đầy đủ **25 module**.
4. `research/final/05_CONCEPTUAL_SYSTEM_ARCHITECTURE.md` & `research/final/06_MODULE_DEPENDENCY_MAP.md` — Kiến trúc Modular Monolith & thứ tự Wave.
5. `research/final/07_MVP_SCOPE_PROPOSAL.md` — Phạm vi **MUST HAVE (MVP)** vs. **PHASE 2/3**.

**Tham khảo chi tiết theo Engine khi code từng module:**
- Kho đề, Config, Test Engine, 7-Part Renderer: `research/02.1-test-library-and-exam-engine/02..07*.md`
- Audio, Timer, Session, Recovery & 14 Edge Cases: `research/02.2-audio-timer-session/02..10*.md`
- Submission, Scoring, ETS Scale, Review, Wrong Answers, Vocab, Reporting: `research/02.3-scoring-and-review/02..12*.md`
- History, Dashboard, Analytics, Recommendations, Admin/Import/Validation: `research/02.4-history-analytics/01..07*.md`

---

## 3. Bước chuẩn bị trước khi gõ dòng code đầu tiên

Nếu Product Owner chưa chỉ định rõ trong prompt giao việc, hãy **hỏi hoặc xác nhận ngắn gọn** 2 điểm trước khi `init` project trong `src/`:
1. **Tech Stack (`ADR-001`)**: Frontend, Backend, Database và Media Storage (ví dụ: Next.js + TypeScript + Tailwind + Supabase/PostgreSQL, hoặc stack khác mà PO chọn). Lưu quyết định vào `docs/adr/ADR-001-tech-stack.md`.
2. **Database & `.env`**: Đọc `.env.local` (nếu có) hoặc dùng local DB/seed cho môi trường dev; không bao giờ commit secret/API key.

---

## 4. Kế hoạch triển khai theo từng Wave (Làm tuần tự, kiểm thử từng đợt)

### Wave 0 — Khung dự án, Schema & Dữ liệu `DEMO` (`M00`, `M01`, `M02`, `M24`)
- Khởi tạo project trong `src/` (theo `ADR-001`) và unit/E2E test skeleton trong `tests/`.
- Thiết kế DB Schema / Data Store cho 7 Part (hỗ trợ câu đơn, nhóm câu dùng chung audio/ảnh/1–3 đoạn văn, câu 3 hoặc 4 đáp án, `TestVersion`, `ScoreConversionVersion`).
- Tạo bộ dữ liệu **`DEMO / TEST DATA`** (`M00`):
  - Ít nhất **1 Full Test đủ 200 câu** (Part 1: 6, Part 2: 25, Part 3: 39, Part 4: 30, Part 5: 30, Part 6: 16, Part 7: 54).
  - Ít nhất **1 Mini Test** và **1 bộ Practice** (có cả câu thiếu explanation/transcript để test graceful fallback).
  - File audio/ảnh mẫu cục bộ hợp lệ (tự tạo/placeholder hợp pháp).
- Dựng `Application Shell` + `Design System` responsive (Desktop, Tablet, Mobile `375px`).

### Wave 1 — Luồng thi lõi & Guest Mode (`M03`, `M05`–`M10`)
- **Kho đề (`M05`)**: Load động từ DB/API, search, filter (collection/trạng thái/độ khó), sort, trang chi tiết `/mock-test/:slug` có bảng 7 Part, skeleton loading, empty/error states kèm nút `Thử lại`.
- **Exam Configuration (`M06`)**: `Full Test`, `Mini Test`, `Practice` (chọn 1–7 Part, timer tùy chọn), kiểm tra phiên làm dở (`Resume` / `Start Fresh`).
- **Unified `TestEngine` + `QuestionRenderer` Part 1–7 (`M07`)**: Một engine dùng chung cho mọi chế độ; chọn/đổi/bỏ chọn đáp án, Flag, Question Navigator 200 câu, split-pane Part 6–7.
- **`AudioEngine` (`M08`)**: Lazy + lookahead preload, abort track cũ khi chuyển câu/Part (không phát trùng), khóa tua/nghe lại ở `full_test`, mở đầy đủ ở `practice`.
- **`TimerEngine` (`M09`)**: Tính từ `deadline_at` (không trôi giờ khi chuyển tab/sleep), cảnh báo sắp hết giờ, auto-submit 1 lần tại `00:00`.
- **`SessionEngine` (`M10`)**: Lưu `IndexedDB` cho Guest + đồng bộ server theo `revision` cho user đăng nhập, khóa tab phụ bằng `BroadcastChannel`, khôi phục sau `F5` / rớt mạng ngắn.

### Wave 2 — Nộp bài, Chấm điểm, Chữa đề & Ôn tập (`M11`–`M14`, `M23`)
- **`SubmissionManager` + `ScoringEngine` (`M11`)**: Xác nhận nộp bài (báo số câu bỏ trống/flag), idempotent submit (`submit_idempotency_key`), chấm `Correct`/`Incorrect`/`Unanswered`/`NotApplicable`, quy đổi điểm `5–495` / `10–990` theo `ScoreConversionVersion` (fallback điểm thô + `%` nếu thiếu bảng).
- **`ResultAnalyzer` + `ReviewEngine` (`M12`)**: Thống kê theo Part 1–7, chữa đề Part 1–7 tái sử dụng `QuestionRenderer`, placeholder an toàn khi thiếu lời giải/transcript/bản dịch.
- **`WrongAnswerNotebook` (`M13`)**: Lưu câu sai & **Luyện lại câu sai** (giữ nguyên audio/đoạn văn nhóm, không sửa điểm bài thi gốc).
- **`VocabularyBookmark` (`M14`) & `QuestionReporting` (`M23`)**: Lưu từ vựng trong Review & gửi báo lỗi câu hỏi gắn `test_version_id`.

### Wave 3 — Lịch sử, Analytics, Auth & Admin/Import (`M03`, `M04`, `M15`–`M22`)
- **Authentication (`M03`)**: Email/Password (và OAuth nếu PO chọn), tùy chọn đồng bộ lịch sử Guest lên tài khoản.
- **Test History (`M15`)**: Lịch sử bất biến theo `test_version_id`, lọc/tìm kiếm, tiếp tục bài dở, xóa lịch sử cá nhân.
- **Dashboard & Analytics (`M04`, `M16`)**: 6 trạng thái empty/partial (không số giả), tách rạch ròi `Full Test` vs `Practice`, ngưỡng `>= 15` câu cho Part yếu, 8 quy tắc đề xuất không dùng AI.
- **Admin Dashboard, Content CMS, Import Engine & Data Validation (`M17`–`M22`)**:
  - Import đề mới (JSON/Excel + media), preview, báo lỗi từng dòng/trường.
  - `Data Validation`: Chặn xuất bản nếu thiếu câu/đáp án/media bắt buộc; chỉ cảnh báo nếu thiếu lời giải/transcript/bản dịch.
  - Lifecycle: `Draft -> Validating -> Ready -> Published -> Archived` với `TestVersion` bất biến.

---

## 5. Tiêu chí Nghiệm thu Cuối cùng (Bắt buộc chạy kiểm thử trước khi báo xong)

1. **Chạy được trên máy local** với dữ liệu `DEMO / TEST DATA` đủ 200 câu ở chế độ Guest (không cần đăng nhập).
2. **Test tự động**: Pass unit tests cho `ScoringEngine`, `TimerEngine`, `SessionEngine` (`revision`/idempotency), `DataValidationEngine` và Playwright E2E cho luồng `Kho đề -> Thi thử -> Nộp bài -> Chấm điểm -> Chữa đề -> Luyện lại câu sai`.
3. **`AC-FINAL-01` (Zero-Code Onboarding)**: Thêm một bộ đề mới hợp lệ qua trang Admin/Import → xuất bản → kho đề tự hiển thị, làm bài, audio, chấm điểm, chữa đề và lưu lịch sử hoạt động bình thường **mà không phải sửa bất kỳ dòng code nào**.
