# 08 — Wrong Answer Notebook Requirements (`M13`)

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Target Module**: `M13 – Wrong Answer Notebook`

---

## 1. Core Capabilities

1. **Auto-Save & Manual Bookmark**:
   - Any question graded `Incorrect` (and optionally `Unanswered` if user enables setting) is automatically added/updated in `WrongAnswerRecord`.
   - Users can also manually add/remove any question during Review (`Lưu vào sổ câu sai`).
2. **Filtering & Tracking**:
   - Filter by **Part (1–7)**, **Test / Collection**, and **Review Status** (`Chưa ôn lại`, `Đã làm đúng lại`, `Đã đánh dấu hoàn thành`).
   - Track `wrong_count`, `last_wrong_at`, `retry_correct_streak`, and `is_mastered`.
3. **Retry Wrong Answers Flow (`Luyện lại câu sai`)**:
   - Launches a dedicated `PracticeAttempt` using the unified `TestEngine` (`mode = 'practice'`).
   - **Critical Group Context Rule**: If a wrong question belongs to a `QuestionGroup` (Part 3, 4, 6, 7), the retry view MUST load the **shared Audio, Image/Chart, or Passage(s)** from that group so the user can actually solve it!
   - **History Isolation Rule**: Retrying wrong answers updates ONLY `WrongAnswerRecord` / `PracticeAttempt` status (`is_mastered`, `last_practiced_at`) and **NEVER** alters the original `TestResult` or historical exam score (`M15`).
4. **Updated Question Handling**:
   - `WrongAnswerRecord` stores `test_version_id` + `question_id`. If Admin later publishes `TestVersion v2`, the notebook either displays the exact `v1` question or notifies the user if a newer version exists.
