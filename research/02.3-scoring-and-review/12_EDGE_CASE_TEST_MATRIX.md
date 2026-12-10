# 12 — Edge-Case & QA Test Matrix (`TASK 02.3`)

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Scope**: Test cases for future `TOEIC-PRACTICE` Unit, Integration & E2E suites (`TASK 09`); NOT executed on reference websites.

| ID | Scenario | Expected Behavior (`TOEIC-PRACTICE`) |
| :-: | :--- | :--- |
| `SC-01` | Trả lời đúng toàn bộ (200/200) | `Correct = 200`, `Accuracy = 100%`, `L = 495`, `R = 495`, `Total = 990`. |
| `SC-02` | Trả lời sai toàn bộ (0/200) | `Incorrect = 200`, `Accuracy = 0%`, ETS floor applies (`L = 5`, `R = 5`, `Total = 10`). |
| `SC-03` | Bỏ trống toàn bộ (0 answered) | `Unanswered = 200`, `Correct = 0`, `Incorrect = 0`, `L = 5`, `R = 5`, `Total = 10`. |
| `SC-04` | Đáp án không hợp lệ (`"Z"` hoặc `Part 2` chọn `"D"`) | Rejected at validation / normalized as `Invalid/Unanswered`; never crashes scorer. |
| `SC-05` | Chỉ luyện 1 Part (`Part 5`, 30 câu) | `Total In-Scope = 30`; other 170 questions marked `NotApplicable`; no `990` scaled score shown. |
| `SC-06` | Luyện nhiều Part (`Part 3 + 7`) | Only Part 3 & 7 graded; Part 3/7 breakdown & accuracy shown cleanly. |
| `SC-07` | Nộp bài 2 lần liên tiếp (Double Submit) | `submit_idempotency_key` returns exact same `TestResult`; no duplicate `TestResult` or `WrongAnswerRecord`. |
| `SC-08` | Mất mạng khi đang nộp bài | `SubmissionFailed` preserves local draft in `IndexedDB`, shows `Thử nộp lại`, auto-retries on `online`. |
| `SC-09` | Server chấm điểm thất bại (`500`) | Submission stays locked/queued; safe retry re-runs scoring without losing answers. |
| `SC-10` | Bài thi hết hạn (`deadline_at` passed) | `TimerEngine` locks inputs; `auto_timeout` submits and grades stored answers once. |
| `SC-11` | Đề được cập nhật (`v2`) khi user đang thi (`v1`) | Session & Scoring stay bound to `test_version_id = v1`. |
| `SC-12` | Đáp án bị chỉnh sửa sau khi user đã nộp | Historical `QuestionResult` & `TestResult` remain immutable (`v1` snapshot preserved). |
| `SC-13` | Chưa có bảng quy đổi điểm (`ScoreConversionTable`) | Displays Raw Score + Accuracy % + fallback notice (no crash, no fake linear formula). |
| `SC-14` | Chưa có lời giải (`explanation = null`) | Review renders neutral placeholder *"Chưa có giải thích chi tiết"* cleanly. |
| `SC-15` | Chưa có transcript (`transcript = null`) | Review renders *"Chưa có transcript"* cleanly. |
| `SC-16` | Chưa có bản dịch (`translation = null`) | Review hides/shows placeholder without breaking layout. |
| `SC-17` | Audio chữa đề bị lỗi (`404`) | `AudioErrorHandler` shows non-blocking error; explanation/transcript remain readable. |
| `SC-18` | User không có quyền xem kết quả (IDOR) | `GET /results/:id` returns `403 Forbidden` / `404` when `user_id` mismatches. |
| `SC-19` | Luyện lại câu sai nhiều lần | Updates `WrongAnswerRecord` (`is_mastered`, `wrong_count`); original `TestResult` score never changes. |
