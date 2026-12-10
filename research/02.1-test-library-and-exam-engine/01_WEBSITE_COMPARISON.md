# 01 — Website Comparison (Đậu English vs. ByeTOEIC)

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Scope**: Publicly accessible Test Library, Test Detail, Exam Configuration, and observable UI/UX only (unauthenticated per PO decision `D-T02.1-01`).  
> **Evidence Tagging**: Every observation is tagged `VERIFIED`, `INFERRED`, or `NOT VERIFIED (Blocked by Login Gate)`.

---

## 1. Executive Summary

| Dimension | Đậu English (`dauenglish.com/mock-test`) | ByeTOEIC (`byetoeic.com/mock-test`) |
| :--- | :--- | :--- |
| **Access Model (`VERIFIED`)** | Public Library & Test Detail; clicking `Thi thử` / `Luyện tập` triggers `"Lưu tiến độ học tập"` modal -> `/login`. | Public Library, Test Detail, and `"Chọn chế độ"` modal; `Bắt đầu` is disabled and `POST /rest/v1/rpc/mock_test_structure` returns `HTTP 401`. |
| **Library Hierarchy (`VERIFIED`)** | 3 skill tabs (`Nghe Đọc`, `Nói Viết`, `Tiến độ`) + 6 set pills (`Pass TOEIC 1–2`, `Max TOEIC 1–2`, `Crack TOEIC 1–2`, 10 tests each). | Left icon rail + breadcrumb `ByeTOEIC / Luyện đề LR` + total counter (`115 đề thi`) + 13 category pills. |
| **Search / Filter / Sort (`VERIFIED`)** | `0` search inputs, `0` status filters, `0` difficulty filters, `0` sort controls. | `0` search inputs, `0` status filters, `0` sort controls (category pill filter only). |
| **Test Card Density (`VERIFIED`)** | High density: `PRO` badge, title link, 5 quick-action icons, difficulty (`Vừa`), `Điểm số`, status (`Chưa luyện tập`), `Thi thử` + `Luyện tập`. | Low-medium density: title, `200 câu`, `120 phút`, status (`Chưa luyện tập`), `Thi thử` + `Luyện tập`. |
| **Test Detail Page (`VERIFIED`)** | Rich SEO/info page (`/de-thi-thu/<slug>`): `Miễn phí`, `Độ khó: Vừa`, `200 câu`, `120 phút`, `45 / 75 phút`, 7-part `"Cấu trúc đề"` table, sibling test links. | Minimal UUID page (`/mock-test/<uuid>`): `Quay lại`, `Bắt đầu thi`, `Luyện tập`, `200 câu`, `120 phút`, 5-bullet `Hướng dẫn làm bài`. |
| **Exam Configuration UI (`VERIFIED`)** | No Part-selection UI visible pre-login; mode passed via URL query (`?mode=test` or `?mode=practice`). | Rich `"Chọn chế độ"` modal with 2 tabs (`Luyện thi` vs `Luyện tập`), Part 1–7 checkboxes, and custom timer (`Tự đặt` minutes) on `Luyện thi`. |
| **Live Exam Room (`NOT VERIFIED`)** | Blocked by login gate (`"Lưu tiến độ học tập"`). | Blocked by unauthenticated `HTTP 401` / disabled `Bắt đầu` button. |

---

## 2. Feature-by-Feature Comparison

| Chức năng quan sát được | Đậu English | ByeTOEIC | Ưu điểm | Nhược điểm | Bằng chứng | Giải pháp đề xuất cho TOEIC-PRACTICE |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Loading State** (`VERIFIED`) | Mascot + `"Meo meo... Đậu đang tải bí kíp TOEIC cho bạn..."` + 6-card skeleton grid (4+2). | `"Loading": ByeTOEIC` + brief empty state `"Chưa có bộ đề nào"` before data hydration. | Đậu English prevents layout shift with card skeletons. | ByeTOEIC flashes `"Chưa có bộ đề nào"` before hydration, confusing users on slow networks. | Browser Agent snapshots; `01_dauenglish_test_detail.png` | Use explicit `loading` -> `empty` -> `ready` -> `error` state machine with skeleton cards matching card grid. |
| **Collection / Category Navigation** (`VERIFIED`) | Horizontal set pills (`Pass/Max/Crack TOEIC 1–2`) under `Nghe Đọc` tab. | 13 category pills + `115 đề thi` counter. | Both allow quick switching across sets. | ByeTOEIC counter (`115`) mismatches sum of category counts (`116`) (`VERIFIED`). | Browser Agent snapshots (`3b182a5e`, `53b052bc`) | Compute collection counts dynamically from published `Test` records in DB; zero hardcoded totals. |
| **Search, Status Filter & Sort** (`VERIFIED`) | Not present (`0` search/filter/sort inputs). | Not present (`0` search/status/sort inputs). | Simple UI for small catalogs. | Poor discoverability once catalog grows (50–200+ tests). | Browser Agent DOM audit | Provide dynamic search by title/code, status filter (`Chưa làm`, `Đang làm`, `Đã hoàn thành`), difficulty filter, and sort. |
| **Test Card Quick Actions** (`VERIFIED`) | 5 inline icons on card (`Xoá lịch sử`, `Lịch sử`, `Làm lại câu sai`, `Ghi chú`, `Từ vựng`). | Clean card with only `Thi thử` and `Luyện tập` buttons. | Đậu offers fast access to review tools; ByeTOEIC keeps cards uncluttered. | 5 small icons on every Đậu card increase visual clutter and touch-target crowding on mobile. | `research/screenshots/01`–`04` | Keep Test Card clean (title, metadata, status/score, `Thi thử` + `Luyện tập`); place history/wrong-answers/notes on Test Detail or overflow menu. |
| **Test Detail & 7-Part Structure** (`VERIFIED`) | Human-readable slug (`/de-thi-thu/max-toeic-1-test-1`), 7-Part table (`Part 1`–`7` counts), sibling links. | UUID route (`/mock-test/<uuid>`), 5-bullet instructions, no 7-Part breakdown on page. | Đậu's slug + 7-Part table gives clear expectation before starting. | ByeTOEIC's UUID URL is opaque; structure modal fails with `HTTP 401` (`"Không tải được cấu trúc đề. Hãy thử lại."`) without retry button. | `01_dauenglish_test_detail.png`, `03_byetoeic_test_detail.png`, `04_byetoeic_mode_modal.png` | Use readable slugs, display dynamic 7-Part breakdown from `TestVersion`, and include an explicit Retry button on error. |
| **Exam Mode & Part Configuration** (`VERIFIED`) | URL query `?mode=test` / `?mode=practice`; no pre-login Part picker observed. | `"Chọn chế độ"` modal: `Luyện thi` (`Full Test (200 câu)` vs `Thi theo Part`, custom `Tự đặt` timer) & `Luyện tập` (instant feedback, no timer). | ByeTOEIC clearly separates timed Exam vs untimed Practice with Part 1–7 selection. | ByeTOEIC `Luyện thi` lacks an explicit untimed option; `Luyện tập` lacks optional timer. | `04_byetoeic_mode_modal.png` | Unified Exam Config modal supporting `Full Test`, `Mini Test`, and `Custom Practice` (1–N Parts + optional timer + Guest mode). |
| **Guest / Unauthenticated Access** (`VERIFIED`) | Blocked at start CTA (`"Lưu tiến độ học tập"` -> `/login`). | Blocked via disabled `Bắt đầu` + `HTTP 401` RPC. | Protects user-bound progress in DB. | High friction for first-time visitors wanting to try a test immediately. | `02_dauenglish_login_gate.png`, `04_byetoeic_mode_modal.png` | **PO Decision `D-T02.1-01`**: Support **Guest / No-login exam mode** (local session persistence + optional login sync) for `DEMO` and public tests. |
| **Live Exam Room (`Test Engine`, `Part 1–7 Renderer`, `Audio`, `Timer`)** | `NOT VERIFIED (Blocked by Login Gate)` | `NOT VERIFIED (Blocked by Login Gate)` | — | — | Login Gate & `HTTP 401` | Design clean Data-Driven `Test Engine` and `Question Renderer (Part 1–7)` in `04_TEST_ENGINE_REQUIREMENTS.md` and `05_QUESTION_RENDERER_REQUIREMENTS.md`. |
