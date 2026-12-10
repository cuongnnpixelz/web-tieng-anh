# 06 — Review Engine Requirements (`M12`)

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Target Module**: `M12 – Review Engine`

---

## 1. Review Capabilities & Filters

- **Quick Filter Tabs**: `Tất cả` | `Câu đúng` | `Câu sai` | `Bỏ trống` | `Đã đánh dấu (Flag)` + **Part Filter** (`Part 1`–`7`).
- **Navigation**: `Câu trước`, `Câu tiếp`, and direct jump from `Question Navigator`.
- **Per-Question Actions**:
  - Replay audio (full seek/speed controls unlocked even if `full_test`).
  - Save/Bookmark to `Wrong Answer Notebook` (auto-saved on wrong, manual toggle allowed).
  - Highlight/Save word to `Vocabulary Bookmark`.
  - `Báo lỗi câu hỏi` (`Question Reporting`).

---

## 2. Part 1–7 Review Renderer (Reusing `QuestionRenderer`)

Instead of duplicating UI code, **Review Mode** wraps `QuestionRenderer` (`TASK 02.1`) with `mode = 'review'`:
- **Option Styling**: Clearly marks `user_selected_option` (red if wrong, green if correct) and `correct_option` (green highlight/check) + `Chưa trả lời` badge if blank.
- **Part 1**: Image + Audio Player (replayable) + collapsible/tabbed **Transcript**, **Bản dịch**, and **Giải thích các lựa chọn (A–D)**.
- **Part 2**: Audio Player + Question/Option Transcript + **Bản dịch** + **Giải thích đáp án**.
- **Part 3 & Part 4**: Shared Audio Player + shared Image/Chart + shared **Transcript** (with speaker labels) & **Bản dịch** + per-question **Giải thích**.
- **Part 5**: Sentence stem + options + **Giải thích ngữ pháp & từ vựng** + **Bản dịch**.
- **Part 6**: Split-pane Passage (left) with numbered blanks + Questions & **Giải thích theo ngữ cảnh** + **Bản dịch** (right).
- **Part 7**: Split-pane Single/Double/Triple Passages (left) + Questions, **Dẫn chứng (Evidence Reference)**, **Giải thích**, and **Bản dịch** (right).

---

## 3. Graceful Handling of Incomplete Content (`CR-01` Requirement)

Because `TOEIC-PRACTICE` launches the framework before all explanations/transcripts are authored, `ReviewEngine` MUST **never crash** or fabricate AI text when fields are `null`:

| Missing Field | Required UI Behavior |
| :--- | :--- |
| **Missing `explanation`** | Show neutral placeholder: *"Chưa có giải thích chi tiết cho câu hỏi này."* (Still show `Đáp án đúng` vs `Đáp án của bạn`). |
| **Missing `incorrect_option_explanations`** | Render `correct_explanation` only without empty bullet boxes. |
| **Missing `transcript`** | Show *"Chưa có transcript cho phần nghe này."* |
| **Missing `translation`** | Hide or show *"Chưa có bản dịch tiếng Việt."* |
| **Missing `vocabulary_notes`** | Hide vocabulary hints section; user can still manually bookmark words. |

- **Publish vs. Review Separation**: Only `Question`, `Options`, `Correct Answer Key`, and required `MediaAsset` (image/audio) are **mandatory** to publish a test; `Explanation`, `Transcript`, and `Translation` are **optional enrichment fields** editable anytime via Admin without breaking scoring.
