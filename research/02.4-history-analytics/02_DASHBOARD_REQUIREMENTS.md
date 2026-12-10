# 02 — Personal Dashboard Requirements (`M04`)

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`  
> **Target Module**: `M04 – Personal Dashboard`  
> **Scope**: Focused strictly on TOEIC L&R exam prep (no social feeds, courses, or non-exam gamification).

---

## 1. Dashboard Widgets (`PROPOSED`)

1. **Goal & Score Overview**: Target score (`Mục tiêu`, e.g. `750`), Latest Full Test score, Highest Full Test score (`10–990`), and gap-to-target bar.
2. **Practice Volume Summary**: Completed attempts count, total questions practiced, total study duration, overall accuracy `%`.
3. **Listening vs. Reading & Part 1–7 Mini Bars**: Compact horizontal accuracy bars per section and per Part (with sample-size tooltips).
4. **Resume Banner**: Prominent `"Tiếp tục bài thi đang làm dở"` card if an `in_progress` session exists.
5. **Quick Review & Next Action**: Count of unreviewed wrong answers (`Luyện lại câu sai`) + top 1–2 rule-based `RecommendationEngine` cards + 5 most recent attempts.

---

## 2. Explicit Dashboard States (No Fake Data)

| User State | Required UI Behavior |
| :--- | :--- |
| **1. Brand-new user (0 attempts)** | Show clean onboarding empty state (`"Chưa có dữ liệu luyện đề"`) + `Đặt mục tiêu điểm` + CTA `"Làm bài kiểm tra đầu tiên"` (Full Test / Practice). Zero fake scores. |
| **2. No Full Test yet (Practice only)** | Show Practice volume & Part accuracy; Full Test cards show `"Chưa có điểm Full Test"` + CTA `"Làm Full Test để ước tính điểm TOEIC"`. |
| **3. Only 1 Part practiced** | Show practiced Part metrics cleanly; unpracticed Parts display `"Chưa luyện"` (not `0%`). |
| **4. Rich history (multiple Full & Practice)** | Full charts, trends, weak-Part highlights, and tailored recommendations enabled. |
| **5. Active `in_progress` session** | Pin `"Bài thi đang làm dở"` banner at top with `Tiếp tục` and `Hủy bỏ` actions. |
| **6. Insufficient data for trends** | Show `"Cần ít nhất 2 bài Full Test để vẽ biểu đồ xu hướng"` instead of misleading single-point trend arrows. |
