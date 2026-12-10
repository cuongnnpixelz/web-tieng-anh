# 01 — Research Executive Summary (`TASK 02.1`–`02.4`)

> **Date**: `2026-12-09`  
> **Strategy**: *Framework First – Content Later* (`CR-01`) + *Data-Driven Architecture* + *Guest / No-Login Mode* (`D-T02.1-01`).

---

## 1. What Was Verified vs. What Remains Gated

- **Publicly Verified (`VERIFIED`)**:
  - **Đậu English (`dauenglish.com/mock-test`)**: 3 skill tabs (`Nghe Đọc`, `Nói Viết`, `Tiến độ`), 6 collection pills, high-density Test Cards (`PRO`, 5 quick-action icons incl. `Lịch sử làm đề`, `Làm lại câu sai`, `Ghi chú`, `Từ vựng đã thêm cho đề`, `Điểm số`), readable slug Test Detail (`/de-thi-thu/:slug`) with 7-Part breakdown (`200 câu`, `120 phút`, `45 / 75 phút`), skeleton loading state, and login wall (`"Lưu tiến độ học tập"` modal -> `/login`).
  - **ByeTOEIC (`byetoeic.com/mock-test`)**: Icon sidebar + breadcrumb + 13 category pills (`115 đề thi` vs sum `116`), clean Test Cards (`200 câu`, `120 phút`), UUID Test Detail with 5 exam rules (*"Audio sẽ tự phát trong phần Listening, không thể nghe lại"*), `"Chọn chế độ"` modal (`Luyện thi` with Full Test / Part selection / custom `Tự đặt` timer vs. `Luyện tập` with Part selection, no timer, instant-feedback notice), unauthenticated `HTTP 401` on `POST /rest/v1/rpc/mock_test_structure` without retry button, and pre-hydration empty-state flash.
  - **ETS L&R Scale**: `5–495` per section, `10–990` total (multiples of 5), statistical equating per form (no universal table).
- **Blocked by Login Gate (`NOT VERIFIED`)**:
  - Live post-login Exam Room (7-Part UI, Audio Player, Timer ticks, Auto-save), Result/Review screens, History tables, and Analytics dashboards on both sites (per PO decision `D-T02.1-01`, we did not log in or bypass auth).
- **Private Systems (`NOT AVAILABLE`)**:
  - Admin, Import, and Content Management backends on both sites.

---

## 2. Core Strategic Takeaways for `TOEIC-PRACTICE`

1. **Zero-Friction Guest Entry (`D-T02.1-01`)**: Unlike both reference sites, allow Guests to configure and take `DEMO` / public tests immediately without forced login, backed by `IndexedDB` persistence and optional account sync.
2. **One Unified Engine (`M07`–`M11`)**: Execute `Full Test`, `Mini Test`, `Practice (1–N Parts)`, and `Wrong-Answer Retry` through a single parameterized `TestEngine` + `SessionEngine`.
3. **Strict Data-Driven & Versioned Content (`CR-01`)**: Zero hardcoded tests, questions, media, or explanations. Immutable `TestVersion` and `ScoreConversionVersion` protect all historical results and reviews when Admin edits content later.
4. **Graceful Incomplete-Data & Error Handling**: Publish tests even before explanations/transcripts/translations/conversion tables are authored; show safe placeholders, explicit Retry buttons, and never flash Empty State during Loading.
