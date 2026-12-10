# 05 — Question Renderer Requirements (Part 1 to Part 7)

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Target Module**: `M07 – Test Engine (Question Renderer)`  
> **Verification Note**: Reference live exam room UI is `NOT VERIFIED (Blocked by Login Gate)`. Requirements below are grounded in standard TOEIC L&R 7-Part structure (`VERIFIED` in `01_dauenglish_test_detail.png`) and Data-Driven component design.

---

## 1. Data-Driven Renderer Principle

The renderer MUST NOT contain `if (testId === ...)` or hardcoded Part layouts tied to specific tests. Instead, it selects a **template layout** from `Part.part_number` (1–7) and `QuestionGroup` / `Question` metadata:
- `media_assets[]` (`image`, `audio`)
- `passage_content` / `passage_blocks[]` (single, double, triple passages)
- `options[]` (3 options `A–C` or 4 options `A–D`)

---

## 2. Part-by-Part Rendering Specifications

| Part | TOEIC Type (`VERIFIED` on Đậu) | Grouping | Media / Stimulus | Options | Exam Mode Visibility Rule |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Part 1** | Mô tả tranh (6q) | Standalone (`Question` + image) | 1 Image + Audio (per question or Part audio) | 4 (`A, B, C, D`), text hidden or audio-only label (`A/B/C/D`) | Hide transcript, translation & explanation during `full_test`/`mini_test`. |
| **Part 2** | Hỏi – đáp (25q) | Standalone | Audio only (no image, no printed question stem in real test) | **3 (`A, B, C`)** | Render 3 radio options cleanly; hide transcript & explanation. |
| **Part 3** | Đoạn hội thoại (39q) | `QuestionGroup` (typically 3 questions/group) | Shared Conversation Audio + optional shared Image/Chart (`media_assets`) | 4 (`A, B, C, D`) per question | Show shared image/chart on left/top + 3 questions side-by-side/stacked; hide transcript. |
| **Part 4** | Bài nói ngắn (30q) | `QuestionGroup` (typically 3 questions/group) | Shared Talk Audio + optional shared Image/Chart | 4 (`A, B, C, D`) per question | Same split/grouped layout as Part 3; hide transcript. |
| **Part 5** | Hoàn thành câu (30q) | Standalone | Text stem with blank (`______`) | 4 (`A, B, C, D`) | Single-column centered card for fast scanning. |
| **Part 6** | Hoàn thành đoạn văn (16q) | `QuestionGroup` (typically 4 questions/passage) | Shared Passage with numbered blanks `[131]..[134]` | 4 (`A, B, C, D`), including full-sentence insertion | Split-pane (Desktop): Passage left (independently scrollable), Questions right. |
| **Part 7** | Đọc hiểu (54q) | `QuestionGroup` (2–5 questions/set) | **Single (1), Double (2), or Triple (3)** rich-text/HTML passages (email, table, chat, ad, article) | 4 (`A, B, C, D`) | Split-pane (Desktop) with independent scroll + optional passage tabs on mobile/narrow viewports. |

---

## 3. Responsive Layout Rules (Desktop / Tablet / Mobile)

- **Desktop (`>= 1024px`)**:
  - **Standalone (Part 1, 2, 5)**: Centered single content column (`max-w-3xl`) + sticky right `Question Navigator` sidebar.
  - **Grouped Split-Pane (Part 3/4 with visual, Part 6, Part 7)**: 2-column split (`50% / 50%` or `55% / 45%`) with **independent vertical scrolling** for Passage/Visual (left) and Questions (right), plus collapsible `Question Navigator` drawer/rail.
- **Tablet (`768px–1023px`)**:
  - Split-pane when width permits, or stacked Passage (top, max-height `45vh` scrollable) + Questions (bottom), with slide-over `Question Navigator` drawer.
- **Mobile (`< 768px`)**:
  - Single-column stacked layout; for Part 7 Double/Triple passages, provide Passage 1 / 2 / 3 tabs or collapsible accordion above Questions so users don't lose scroll position.
  - Sticky bottom bar with `Câu trước`, `Navigator` drawer trigger (`12/200`), and `Câu tiếp`.

---

## 4. Exam Security & Clean Content Guardrails
- **No Spoilers in Exam Mode**: Transcripts, Vietnamese translations, `correct_option`, and `explanation` MUST NOT be rendered (and MUST NOT be sent in `full_test`/`mini_test` API responses).
- **Rich Passage Formatting**: Support structured blocks (headings, tables, chat bubbles, email headers) via sanitized HTML/Markdown rather than raw plain text.
