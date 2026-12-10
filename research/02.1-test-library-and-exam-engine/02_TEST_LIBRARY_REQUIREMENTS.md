# 02 — Test Library Module Requirements

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Target Module**: `M05 – Test Library` (Framework First, Data-Driven)

---

## 1. Observed Reference Patterns (`VERIFIED`)

- **Đậu English**:
  - Skill tabs (`Nghe Đọc`, `Nói Viết`, `Tiến độ`), horizontal collection pills (`Pass/Max/Crack TOEIC 1–2`), 4-column desktop card grid.
  - Card states: `PRO` badge + gold border, difficulty (`Vừa`), status (`Chưa luyện tập`), `Thi thử` + `Luyện tập` CTAs.
  - Loading state: mascot + message + 6-card skeleton grid.
  - Unauthenticated `Tiến độ` tab: `"Đăng nhập để xem tiến độ"`.
- **ByeTOEIC**:
  - Breadcrumb (`ByeTOEIC / Luyện đề LR`), total count badge (`115 đề thi`), 13 collection pills, 3-column card grid.
  - Card states: title, `200 câu`, `120 phút`, status (`Chưa luyện tập`), `Thi thử` + `Luyện tập` CTAs.
  - Bug/Quirk observed: brief `"Chưa có bộ đề nào"` empty state flashed before hydration; total counter (`115`) differed from sum of category pill counts (`116`).

---

## 2. Dynamic Test Library Requirements (`TOEIC-PRACTICE`)

### 2.1 Zero-Hardcoding & Dynamic Rendering Rules
1. **No hardcoded test lists or collections**: All `TestCollection` pills and `Test` cards MUST be fetched dynamically from backend/data store where `status = 'published'`.
2. **Dynamic Counters**: Collection counts and total counts MUST be computed from the active published dataset (never static text).
3. **Admin-to-Library Propagation**: Any new `Test` + `TestVersion` validated and published via Admin (`M18`/`M22`) MUST automatically appear in the Test Library without code changes.
4. **Access Tiering**: Support `free` / `demo` (accessible in Guest mode without login per `D-T02.1-01`) and optional `restricted` badge metadata without hardcoding test IDs.

### 2.2 Layout & Components
- **Header & Breadcrumb**: Clear navigation (`Trang chủ / Kho đề TOEIC L&R`) + Guest/Authenticated user indicator.
- **Collection Filter Bar**: Horizontal scrollable pills (`Tất cả`, plus dynamic `TestCollection` names with live counts).
- **Search, Filter & Sort Toolbar** *(Improvement over both reference sites)*:
  - Search input (by test title or collection name, debounced).
  - Filter by status (`Tất cả`, `Chưa làm`, `Đang làm dở`, `Đã hoàn thành`) — for Guest users, read `Đang làm dở` / `Đã hoàn thành` from local session storage; for logged-in users, from server.
  - Filter by difficulty (`Tất cả`, `Cơ bản`, `Vừa`, `Khó`).
  - Sort (`Mới nhất`, `Tên A-Z`, `Chưa làm trước`).
- **Test Card (`TestCard`)**:
  - Badge: `DEMO` (when `is_demo = true`), difficulty tag.
  - Title & Collection subtitle.
  - Dynamic metadata from active `TestVersion`: `{total_questions} câu`, `{duration_minutes} phút`.
  - User progress badge: `Chưa làm` / `Đang làm ({answered}/{total})` / `Đã hoàn thành ({latest_score})`.
  - Two primary actions: `Thi thử` (opens Exam Config or starts Full Test) and `Luyện tập` (opens Exam Config in Practice mode), plus link to Test Detail page.
- **Test Detail Page (`/mock-test/:slug`)**:
  - Readable slug URL (like Đậu English).
  - Summary metrics (`Số câu`, `Thời gian`, `Nghe / Đọc`).
  - Dynamic 7-Part breakdown table generated from `TestVersion` Parts/Questions (Part 1–7, skill, question type, question count).
  - Exam rules / instructions + action buttons (`Thi thử`, `Luyện tập`, and `Tiếp tục làm bài` if an `in_progress` session exists).

### 2.3 Required UI States
- **Loading State**: Skeleton grid matching desktop (3–4 cols) / tablet (2 cols) / mobile (1 col) card layout; NEVER flash Empty State while `isLoading === true`.
- **Empty State**: Shown only when `isLoading === false && !error && tests.length === 0` (distinct messages for "no tests published yet" vs. "no tests match current search/filter" with a `Xoá bộ lọc` button).
- **Error State**: Explicit error banner with `Thử lại` (Retry) button (fixing ByeTOEIC's dead-end error alert).
