# 05 — Progress Tracker Requirements

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`

---

## 1. Tracked Dimensions

1. **Full Test Score Trend**: `total_scaled_score`, `listening_score`, and `reading_score` over time (`completed_at`).
2. **Part 1–7 Mastery**: Accuracy `%` per Part (`Part 1`..`Part 7`).
3. **Volume & Effort**: Questions practiced and cumulative study time (`hours/minutes`).
4. **Goal Progress**: Current best/latest Full Test score vs. user `target_score` (`10–990`).

---

## 2. Purpose-Built Charts (Zero Decorative Charts)

| Chart Type | Mapped Data | Empty / Insufficient Data State |
| :--- | :--- | :--- |
| **Line Chart** (Multi-series) | Full Test Total, Listening, Reading scores over time + horizontal dashed `Target Score` line | `< 2` Full Tests: show empty-chart guide (*"Hoàn thành ít nhất 2 bài Full Test để xem biểu đồ tiến bộ"*). |
| **Horizontal Bar Chart** | Part 1–7 Accuracy `%` (`0–100%`) with sample count (`n câu`) label | Unpracticed Parts shown at `0%` grayed out with `"Chưa luyện"`. |
| **Progress Bar** | `latest_full_test_score / target_score` (and `points_remaining`) | If no `target_score` set: prompt `"Đặt mục tiêu điểm TOEIC"`. |
