# 01 — Test History Requirements (`M15`)

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`  
> **Target Module**: `M15 – Test History`

---

## 1. Survey of Reference Sites (`VERIFIED` vs `NOT VERIFIED`)

- **Đậu English (`VERIFIED` public cues)**: Exposes `Lịch sử làm đề` and `Xoá lịch sử luyện tập` icons on every Test Card, plus `Điểm số` button and `Chưa luyện tập` status (`EV-01`, `research/screenshots/01`).
- **ByeTOEIC (`VERIFIED` public cues)**: Exposes `Chưa luyện tập` status on Test Cards (`EV-03`).
- **Post-login History Lists, Filters, Pagination, Detail Views (`NOT VERIFIED`)**: Blocked behind login gate on both websites (`D-T02.1-01`).

---

## 2. History Data Model (18 Fields, Version-Immutable)

| Field | Type | Notes |
| :--- | :--- | :--- |
| `user_id` | `string \| null` | Authenticated user ID (`null` for Guest). |
| `guest_session_token` | `string \| null` | Local Guest identifier (`D-T02.1-01`). |
| `exam_session_id` | `string` (UUID) | Primary link to `ExamSession`. |
| `test_id` | `string` | Reference to `Test`. |
| `test_version_id` | `string` | **Immutable** exam version used during attempt. |
| `exam_mode` | `enum` | `full_test` \| `mini_test` \| `practice` \| `wrong_retry` |
| `selected_parts` | `number[]` | e.g., `[1..7]` or `[5,6]`. |
| `started_at` | `ISO-8601` | Start timestamp. |
| `completed_at` | `ISO-8601 \| null` | Submission timestamp (`null` if `in_progress`). |
| `duration_seconds` | `number` | Actual elapsed time. |
| `correct_answers` | `number` | Graded `Correct` count. |
| `incorrect_answers` | `number` | Graded `Incorrect` count. |
| `unanswered_questions` | `number` | Graded `Unanswered` count. |
| `accuracy` | `number` | Percentage `0.0–100.0`. |
| `listening_score` | `number \| null` | `5–495` (`full_test` only). |
| `reading_score` | `number \| null` | `5–495` (`full_test` only). |
| `estimated_total_score` | `number \| null` | `10–990` (`full_test` only). |
| `result_status` | `enum` | `in_progress` \| `completed` \| `expired` \| `abandoned` |
| `score_conversion_version_id` | `string \| null` | **Immutable** conversion table version used at grading time. |

> **Immutability Rule**: Admin edits to questions (`TestVersion v2`) or conversion tables (`ScoreConversionVersion v2`) NEVER mutate historical rows.

---

## 3. Functional, Access & Retention Requirements

- **Lists & Views**: Separate tabs or filterable unified table for `Đã hoàn thành` and `Đang làm dở`.
- **Filters & Sort**: Filter by Date range, Collection/Test, Part (`1–7`), Mode (`Full`/`Mini`/`Practice`), and Status; Search by test title; Sort by newest/score; Pagination (`20/page`).
- **Row Actions**: `Xem kết quả` (`Result`), `Chữa đề` (`Review`), `Tiếp tục` (if `in_progress` & valid deadline), `Làm lại đề` (new session), and `Xóa lịch sử` (soft-delete personal attempt record only; **confirm modal required**, does NOT affect platform audit logs or Admin reports).
- **Access & Retention**: Strict owner-only read/delete (`user_id === auth.uid()` or matching local `guest_session_token`). Guest history persists in browser `IndexedDB` until cleared or merged on login.
