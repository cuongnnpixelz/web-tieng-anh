# 05 — Result Analyzer Requirements (`M11` / `M16`)

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Target Modules**: `M11 – Scoring Engine (Result View)`, `M16 – Analytics Engine`

---

## 1. Computed Result Metrics

| Metric | Scope | Notes |
| :--- | :--- | :--- |
| `total_questions`, `correct_count`, `incorrect_count`, `unanswered_count` | Session | Satisfies `total = correct + incorrect + unanswered`. |
| `accuracy_percent` | Session, Section, Part 1–7 | `(correct / total) * 100` rounded to 1 decimal. |
| `listening_scaled_score`, `reading_scaled_score`, `total_scaled_score` | `full_test` only | Shown with conversion version & disclaimer. |
| `part_results[]` (`Part 1`..`Part 7`) | All in-scope Parts | Correct/Incorrect/Unanswered counts + accuracy % per Part. |
| `time_spent_seconds` & `avg_seconds_per_question` | Session | Computed when reliable (`time_spent > 0` and `answered > 0`). |
| `weak_parts[]` & `study_recommendations[]` | Derived | Highlights Parts below threshold (e.g. `< 60%`) with direct CTA to Practice that Part or Retry Wrong Answers. |

---

## 2. Result Screen UI Components (Responsive)

1. **Score Summary Hero**: Total Estimated Score (`10–990` for Full Test) or Raw Score & Accuracy `%` (Practice/Mini Test), plus `Đề thi`, `Chế độ`, `Thời gian làm bài`, and disclaimer.
2. **Listening & Reading Result Cards**: Side-by-side cards showing section raw score (`X/100`), scaled score (`5–495`), and accuracy bar.
3. **Answer Summary Pills**: Visual breakdown of `Đúng` (green), `Sai` (red), `Bỏ trống` (gray).
4. **Part Performance Chart**: Horizontal bar chart comparing accuracy `%` across Part 1–7 (highlights weakest Parts).
5. **Time Analysis Card**: Total time used vs. limit + average time per question.
6. **Interactive Question Navigator**: Color-coded grid (`Correct`, `Incorrect`, `Unanswered`, `Flagged`); clicking any number jumps directly to that question in **Review Mode**.
7. **Action Toolbar**:
   - `Xem lại bài làm (Chữa đề)` (Review All)
   - `Xem câu sai` (Review Incorrect)
   - `Luyện lại câu sai` (`Wrong Answer Notebook`)
   - `Làm lại đề này` (Retry)
