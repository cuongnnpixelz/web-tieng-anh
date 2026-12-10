# 04 — Formal Metric Definitions (`M16`)

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`

| # | Metric | Definition & Formula | Data Source & Scope | Preconditions / Missing Data |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Total Attempts** | `COUNT(ExamSession WHERE status != 'abandoned')` | `ExamSession` (all modes) | `0` if new user. |
| 2 | **Completed Attempts** | `COUNT(TestResult)` | `TestResult` (`completed`) | `0` if none completed. |
| 3 | **Total Questions Practiced** | `SUM(total_in_scope_questions)` | `TestResult` (`full`, `mini`, `practice`) | Excludes `wrong_retry` duplicates or tracks separately. |
| 4 | **Total Correct Answers** | `SUM(correct_answers)` | `TestResult` | `0` if none. |
| 5 | **Total Incorrect Answers** | `SUM(incorrect_answers)` | `TestResult` | `0` if none. |
| 6 | **Total Unanswered** | `SUM(unanswered_questions)` | `TestResult` | `0` if none. |
| 7 | **Accuracy Rate** | `(SUM(correct) / SUM(total_in_scope)) * 100` | `TestResult` (`full`, `mini`, `practice`) | Display `"—"` if `total_in_scope == 0`. |
| 8 | **Listening Accuracy** | `(SUM(L_correct) / SUM(L_total)) * 100` | `SectionResult` (`Listening`, P1–P4) | Display `"—"` if `L_total == 0`. |
| 9 | **Reading Accuracy** | `(SUM(R_correct) / SUM(R_total)) * 100` | `SectionResult` (`Reading`, P5–P7) | Display `"—"` if `R_total == 0`. |
| 10 | **Part Accuracy (P1–P7)** | `(SUM(part_correct) / SUM(part_total)) * 100` | `PartResult` per `part_number` | `"Chưa luyện"` if `part_total == 0`. |
| 11 | **Avg Completion Time** | `AVG(duration_seconds)` | `TestResult` filtered by `exam_mode = 'full_test'` | Never mix `full_test` (120m) with `practice` durations. |
| 12 | **Avg Time / Question** | `SUM(duration_seconds) / SUM(answered_count)` | `TestResult` where `duration > 0 && answered > 0` | Omit / `"—"` if `duration == 0` or untimed idle outliers. |
| 13 | **Estimated Score History** | Time series `(completed_at, L_scaled, R_scaled, total_scaled)` | `TestResult` where `exam_mode = 'full_test'` & `total_scaled != null` | Require `>= 2` points for trend chart. |
| 14 | **Wrong Answer Frequency** | `COUNT(WrongAnswerRecord WHERE !is_mastered)` grouped by Part | `WrongAnswerRecord` | `0` if none. |
