# 03 — Exam Configuration Module Requirements

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Target Module**: `M06 – Exam Configuration`

---

## 1. Observed Reference Capabilities vs. Proposed System

| Capability | Đậu English (`VERIFIED`) | ByeTOEIC (`VERIFIED`) | TOEIC-PRACTICE Proposal |
| :--- | :--- | :--- | :--- |
| **Full Test (200q, 120m)** | Link `?mode=test` on Detail & Card. | `Luyện thi` tab -> `Full Test (200 câu)` radio. | Supported (`Full Test`, standard 45m Listening + 75m Reading or 120m total). |
| **Practice by Part(s)** | Link `?mode=practice` (no pre-login Part picker). | Both `Luyện thi` (`Thi theo Part`) & `Luyện tập` have Part 1–7 checkboxes. | Supported: select 1 or multiple Parts (`Part 1`–`7`), showing dynamic question count per Part from `TestVersion`. |
| **Mini Test** | Not observed. | Not observed. | Supported via `Test` metadata (`test_type = 'mini_test'`) or proportional Part subset preset. |
| **Timed vs. Untimed** | Detail mentions untimed Practice & 120m Full Test. | `Luyện thi`: recommended or custom `Tự đặt` (minutes); `Luyện tập`: no timer control. | `Full Test`: timed (120m default, configurable in Practice). `Practice`: untimed by default OR optional custom timer (`Tự đặt`). |
| **Resume In-Progress** | Card mentions status (`Chưa luyện tập`); resume post-login `NOT VERIFIED`. | Card mentions status; `Luyện tập` banner notes saved partial progress. | Supported for both Guest (local persistence) and Authenticated users (`Resume` vs `Làm lại từ đầu`). |
| **Guest / No-Login Start** | Blocked (`"Lưu tiến độ học tập"` modal). | Blocked (`Bắt đầu` disabled + `HTTP 401`). | **Required (`D-T02.1-01`)**: Guests can configure and start `DEMO` / public tests without logging in. |

---

## 2. Mode Rules Matrix (Unified Configuration Contract)

Every exam start produces a normalized `TestConfiguration` object passed to the single shared `TestEngine`:

| Mode | `mode` | Part Selection | Timer Behavior | Feedback Timing | Audio Replay |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Full Test** | `full_test` | Locked to all available Parts (standard 200q: P1–P7) | Countdown (`120` min default, auto-submit on `00:00`) | After submission only | Single-play / exam-realistic (or configurable in DEMO) |
| **Mini Test** | `mini_test` | Preset subset defined by `TestVersion` | Countdown (proportional, e.g. `60` min, auto-submit) | After submission only | Single-play / exam-realistic |
| **Practice (Part-based)** | `practice` | User selects 1 to 7 Parts (`selected_parts[]`) | Untimed (`null`) OR optional custom countdown (`custom_minutes`) | Configurable: after submission OR instant check (`check_immediately`) | Free replay / seek allowed |

---

## 3. Functional Rules & Guardrails
1. **Validation**: `Start` button is disabled if `selected_parts.length === 0` or if custom timer is enabled with invalid minutes (`<= 0` or `> 300`).
2. **Active Session Conflict**: If an `in_progress` session already exists for the same `test_version_id` and `mode`, prompt the user with two choices: `Tiếp tục bài đang làm` (Resume) or `Bắt đầu lại` (Discard/archive old draft & start fresh).
3. **Graceful Structure Loading**: Part question counts in the modal are read dynamically from `TestVersion`; if loading fails, display an error message with a `Thử lại` button (unlike ByeTOEIC's dead-end alert).
4. **Security Rule**: `TestConfiguration` never requests or receives `correct_option` / `explanation` payloads when `mode` is `full_test` or `mini_test`.
