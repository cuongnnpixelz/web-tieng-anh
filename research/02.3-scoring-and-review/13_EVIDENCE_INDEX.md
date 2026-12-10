# 13 — Evidence Index (`TASK 02.3`)

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Classification**: `VERIFIED` | `INFERRED` | `NOT VERIFIED` | `NOT AVAILABLE`

---

## 1. Evidence & Classification Summary

| ID | Source | Observation | Classification |
| :--- | :--- | :--- | :--- |
| `EV-01`, `EV-T01` | Đậu English Test Detail & Card (`TASK 01` & `02.1`) | Publicly exposes `Điểm số`, `Làm lại câu sai`, `Ghi chú`, `Từ vựng đã thêm cho đề`, `Lịch sử làm đề`, and *"Nộp bài là có điểm ngay, xem lại từng câu kèm giải thích và bản dịch"*. | `VERIFIED` |
| `EV-03`, `EV-04` | ByeTOEIC Test Detail & `Chọn chế độ` (`TASK 02.1`) | Publicly states *"Hệ thống tự động chấm điểm theo thang điểm TOEIC chuẩn"* and `Luyện tập` instant answer/explanation notice. | `VERIFIED` |
| `EV-2.3-01` | ETS / TOEIC L&R Public Documentation (`search_web`) | Section scale `5–495` (floor `5`), total `10–990` (multiples of 5), statistical equating per test form (no single universal conversion table). | `VERIFIED` |
| `EV-02`, `EV-04` | Login Gate & `HTTP 401` on both sites | Live post-submit Result screens, internal conversion tables, Review UI (Part 1–7), and Wrong-Answer Retry UI on both reference sites. | `NOT VERIFIED (Blocked by Login Gate)` |
| `02`–`12` docs | `TOEIC-PRACTICE` Architecture Specs | `SubmissionManager`, `RawScoreCalculator`, `ScoreConversionEngine`, `ResultAnalyzer`, `ReviewEngine` (graceful incomplete-content handling), `WrongAnswerNotebook`, `VocabularyBookmark`, `QuestionReporting`, 16-entity ERD, and 19 test cases. | `INFERRED / DESIGNED` |
