# 04 — Score Conversion Strategy

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Reference Facts (`VERIFIED` via ETS/TOEIC public sources)**:
> - TOEIC Listening & Reading scales: **5–495** per section, **10–990** total (multiples of 5), minimum floor **5** per section even at 0 correct.
> - ETS uses statistical **equating** per test form; **no single universal conversion table exists**.

---

## 1. Score Distinction Policy (Mandatory UI Clarity)

`TOEIC-PRACTICE` MUST explicitly distinguish 4 metrics:
1. **Điểm thô (Raw Score)**: Exact count of correct answers (`0–100` per section).
2. **Tỷ lệ chính xác (Accuracy %)**: `Correct / Total * 100`.
3. **Điểm TOEIC ước tính (Estimated Scaled Score)**: Mapped via `ScoreConversionTable` (`5–495` L, `5–495` R, `10–990` Total).
4. **Điểm TOEIC chính thức (Official ETS Score)**: Can ONLY be issued by ETS; UI must display a clear disclaimer (*"Điểm ước tính tham khảo, không phải điểm chính thức do ETS cấp"*).

---

## 2. Data-Driven Conversion Architecture

- **`ScoreConversionTable` & `ScoreConversionVersion`**:
  - Stored in data/DB (zero hardcoded formulas in source code).
  - Supports **per-test / per-collection** conversion tables (`test_id` or `collection_id` override) AND a **default/fallback conversion table** (`is_default = true`).
  - Each table maps `(section: 'listening' | 'reading', raw_score: 0..100) -> scaled_score: 5..495`.
  - Versioned (`score_conversion_version_id`) so updating a table never mutates past `TestResult` records.

---

## 3. Fallback Policy When No Conversion Table Exists

If a newly imported `Full Test` does not yet have a specific `ScoreConversionTable` configured:
1. **Primary Display**: Always show **Raw Score** (`Listening: X/100`, `Reading: Y/100`, `Total: Z/200`) and **Accuracy %**.
2. **Optional Fallback Estimator**: If a `default` statistical estimator table is active in Admin, compute estimated score and display badge: *"Ước tính theo bảng tham chiếu chuẩn (chưa có bảng quy đổi riêng cho đề này)"*.
3. **If No Default Table Exists**: Omit scaled `10–990` score cleanly (display `"Chưa cấu hình bảng quy đổi"`) rather than inventing an unverified linear formula.
