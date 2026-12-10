# 03 — Analytics Engine Requirements (`M16`)

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`  
> **Target Module**: `M16 – Analytics Engine`

---

## 1. Data Consistency & Isolation Rules (Critical)

1. **Strict Mode Separation**:
   - **NEVER** average `Full Test` (`10–990`) with `Practice` or `Mini Test` results.
   - **NEVER** plot `Practice` or `Mini Test` scores on the `Full Test Estimated Score` timeline.
2. **Answered vs. Total Accuracy**:
   - Primary metric: `Total Accuracy = Correct / Total In-Scope Questions` (standard TOEIC accuracy).
   - Secondary optional metric: `Attempted Accuracy = Correct / (Correct + Incorrect)` (measures precision excluding skipped items).
3. **Wrong-Answer Retry Isolation**:
   - `wrong_retry` (`PracticeAttempt`) updates **Wrong Answer Notebook** mastery ONLY; it MUST NOT inflate official `Full Test` accuracy or distort historical exam counts.

---

## 2. Part 1–7 Analysis Requirements

For each Part (`Part 1`–`7`):
- Track: `questions_practiced`, `correct_count`, `incorrect_count`, `accuracy_rate`, `attempt_count`, `latest_result`, and `improvement_trend` (comparing last 3 attempts vs. prior baseline).
- **Minimum Sample Threshold (`MIN_SAMPLE_FOR_WEAKNESS = 15` questions)**:
  - Do NOT label a Part as *"Điểm yếu (Weak)"* if `questions_practiced < 15` (e.g., 1 wrong out of 2 questions = `50%` is statistically unreliable); instead mark as `"Chưa đủ dữ liệu đánh giá"`.
