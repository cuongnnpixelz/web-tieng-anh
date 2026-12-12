# CR-06 — Practice Mode & Mock Test Mode Implementation Report

> Ngày hoàn thành: **2026-12-10**

## 1. Mục tiêu
Cải tiến hai chế độ làm bài trên Unified Reading Engine (`D:\TOEIC-PRACTICE`):
- **Practice Mode (`mode = 'practice'`)**: cho phép chọn đáp án tự do trước khi kiểm tra; chỉ sau khi bấm **Kiểm tra** mới chấm, khóa đáp án câu đó, lưu DB và hiển thị đáp án đúng/sai + lời giải + ngữ pháp + bản dịch + từ vựng + dẫn chứng ngay dưới câu hỏi.
- **Mock Test Mode (`mode = 'full_reading' | 'mini_reading'`)**: không có nút Kiểm tra, không lộ đáp án/màu/lời giải/dẫn chứng trong lúc thi; chỉ chấm và mở Review sau khi nộp bài (thủ công hoặc hết giờ).

## 2. Thay đổi Database (Non-destructive Migration)
- **[20261210150000_reading_practice_checks.sql](file:///d:/TOEIC-PRACTICE/supabase/migrations/20261210150000_reading_practice_checks.sql)**:
  - Bảng `reading.practice_checks` (`session_id`, `version_id`, `question_id`, `selected_option`, `checked_at`, `first_attempt_correct`, khóa chính `(session_id, question_id)`).
  - Hàm `reading.exam_question_explanation(...)`: trả về dữ liệu giải thích của 1 câu hỏi theo `version_id` đã ghim.
  - Hàm `reading.exam_check_answer(...)`: `SECURITY DEFINER`, xác minh `mode = 'practice'`, `writer_id`, `base_revision`, `idempotency_records`, kiểm tra đáp án hợp lệ, ghi `user_answers` + `practice_checks` (atomic & idempotent) và trả về `Ack + check`.
  - Cập nhật `reading.exam_sync(...)`: chặn ghi đè `option` trên câu đã kiểm tra ở Practice Mode (`ANSWER_LOCKED`), vẫn cho phép đánh dấu (`flagged`) và di chuyển `cursor`.
  - Cập nhật `reading.exam_session_state(...)`: trả thêm `checked` cho `mode = 'practice'` (chỉ các câu đã có dòng trong `practice_checks`), luôn trả `[]` cho Mock Test.
  - Cập nhật `reading.learning_analytics(...)`: tách thống kê năng lực thi thử (`full_reading`, `mini_reading`) khỏi `practice_stats` (`checked`, `correct`, `incorrect`, `accuracyPct`, `duration_ms`).

## 3. Thay đổi Backend & Frontend
- [contract.ts](file:///d:/TOEIC-PRACTICE/src/features/reading/contract.ts), [sync-contract.ts](file:///d:/TOEIC-PRACTICE/src/features/reading/sync-contract.ts): thêm `PracticeCheck` và `CheckAnswerAck`.
- [http.ts](file:///d:/TOEIC-PRACTICE/src/features/reading/http.ts): thêm endpoint `POST /api/v1/exam-sessions/{sessionId}/check-answer` kèm CSRF, `Idempotency-Key`, và mã lỗi `ANSWER_LOCKED` (409), `CHECK_ONLY_IN_PRACTICE` (403).
- [client.ts](file:///d:/TOEIC-PRACTICE/src/features/reading/client.ts), [session-sync.ts](file:///d:/TOEIC-PRACTICE/src/features/reading/session-sync.ts): thêm `SessionSync.checkAnswer(position, option)` đồng bộ flush trước khi check để tránh xung đột revision.
- [exam-panels.tsx](file:///d:/TOEIC-PRACTICE/src/features/reading/exam-panels.tsx), [exam-controller.tsx](file:///d:/TOEIC-PRACTICE/src/features/reading/exam-controller.tsx), [reading.css](file:///d:/TOEIC-PRACTICE/src/app/reading.css):
  - Hiển thị nút **Kiểm tra** chỉ trong Practice Mode khi đã chọn đáp án và chưa kiểm tra.
  - Khóa `<fieldset>` và phím tắt `A–D` sau khi kiểm tra; tô xanh đáp án đúng, đỏ đáp án sai; hiển thị vùng lời giải/ngữ pháp/dịch/từ vựng/nút xem dẫn chứng ngay bên dưới câu hỏi.
  - Part 6 chỉ điền chỗ trống cho các câu đã kiểm tra; Part 7 chỉ highlight dẫn chứng của câu đã kiểm tra.
  - Mock Test ẩn toàn bộ nút Kiểm tra, màu đúng/sai, lời giải và highlight.
- [model.ts](file:///d:/TOEIC-PRACTICE/src/features/learning/model.ts), [components.tsx](file:///d:/TOEIC-PRACTICE/src/features/learning/components.tsx): hiển thị khối thống kê **Luyện tập (Kiểm tra từng câu)** tách biệt trên Dashboard/Analytics.
