# 06 — Rule-Based Recommendation Engine

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`  
> **Rule**: 100% deterministic business rules — ZERO paid AI API dependencies.

---

## 1. Priority Rule Matrix

| Priority | Trigger Condition | Reason Shown to User | Concrete Action CTA |
| :-: | :--- | :--- | :--- |
| 1 | `in_progress_session` exists (`deadline` valid or Practice) | *"Bạn có bài thi đang làm dở ({answered}/{total} câu)."* | `Tiếp tục làm bài` |
| 2 | `completed_attempts == 0` | *"Chưa có dữ liệu đánh giá trình độ hiện tại."* | `Làm Full Test đầu tiên` hoặc `Luyện thử Part 1/5` |
| 3 | `full_test_count == 0` (`completed_attempts > 0`) | *"Bạn đã luyện tập nhưng chưa có điểm Full Test ước tính."* | `Làm 1 bài Full Test` |
| 4 | `unreviewed_wrong_count >= 10` | *"Bạn có {count} câu sai chưa ôn lại (nhiều nhất ở Part {p})."* | `Luyện lại câu sai Part {p}` |
| 5 | Any Part with `questions_practiced >= 15` AND `accuracy < 60%` | *"Tỷ lệ đúng Part {p} đang ở mức {acc}% ({n} câu)."* | `Luyện tập Part {p}` |
| 6 | Any Part with `questions_practiced == 0` (or `< 5`) | *"Bạn chưa luyện Part {p} gần đây."* | `Khám phá Part {p}` |
| 7 | `|listening_accuracy - reading_accuracy| >= 15%` | *"Kỹ năng {weaker} ({w}%) đang thấp hơn {stronger} ({s}%)."* | `Luyện các Part {weaker}` |
| 8 | `target_score != null && latest_full_test < target_score` | *"Còn {gap} điểm để đạt mục tiêu {target}."* | `Luyện Part yếu nhất / Full Test` |
