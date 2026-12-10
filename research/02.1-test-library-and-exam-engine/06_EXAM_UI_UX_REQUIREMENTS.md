# 06 — Exam Room UI/UX Requirements

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Target Modules**: `M02 – Design System`, `M07 – Test Engine`, `M08 – Audio Engine (Interface)`, `M09 – Timer Engine (Interface)`  
> **Verification Note**: Live exam room UI on both reference sites is `NOT VERIFIED (Blocked by Login Gate)`. Requirements below define the target UX for `TOEIC-PRACTICE` based on public Test Detail expectations and modern exam-room ergonomics.

---

## 1. Exam Room Component Inventory

| Component | Role & Behavior | Priority |
| :--- | :--- | :--- |
| **Header** | Distraction-free top bar: Exit/Pause button (with save confirmation), Test title + Part badge, Timer, and primary `Nộp bài` button. | MVP |
| **Timer** *(interface only)* | Displays `HH:MM:SS` countdown (or elapsed time in untimed Practice); warning color at `<= 5 min`; auto-submits at `00:00`. | MVP |
| **Audio Player** *(interface only)* | Listening Parts 1–4: Play/Pause, progress bar, volume, and mode-aware lock (in `full_test`, disable free scrubbing if exam-realistic; in `practice`, allow seek/replay/speed `0.8x–1.25x`). | MVP |
| **Passage / Visual Panel** | Left split-pane for Part 3/4 visuals, Part 6 passages, Part 7 single/double/triple passages; independent scroll + font-size toggle (`S/M/L`). | MVP |
| **Question Panel** | Displays question number, stem, answer options (`A–C` or `A–D`), and `Flag` toggle. | MVP |
| **Answer Options** | Full-row clickable cards with keyboard shortcut hints (`1–4` or `A–D`), clear selected ring, and minimum `44x44px` touch target. | MVP |
| **Question Navigator** | Grid of `1..200` (or selected Parts' questions) grouped by Part; color-coded states (`unanswered`, `answered`, `flagged`, `current`). | MVP |
| **Progress Indicator** | Compact `{answered}/{total}` counter + thin progress bar in Header/Navigator. | MVP |
| **Flag Button** | Per-question bookmark icon (`Đánh dấu`) + optional filter in Navigator (`Chỉ xem câu đã đánh dấu` / `Câu chưa làm`). | MVP |
| **Submit Button & Modal** | Opens confirmation dialog showing answered, unanswered, and flagged counts before final submission. | MVP |
| **Sidebar / Drawer** | Sticky right sidebar on Desktop (`>= 1024px`); slide-over drawer on Tablet/Mobile. | MVP |

---

## 2. Ergonomics & Accessibility Evaluation Goals

1. **Focus & Distraction Control**: Hide global marketing navbar and footer inside the Exam Room (unlike the public library) to maximize reading space.
2. **Long-Form Reading (Part 6–7)**: Independent scroll between Passage Panel and Question Panel prevents losing context when answering questions 4–5 of a triple passage.
3. **200-Question Navigation**: Group Navigator numbers under collapsible/tabbed `Part 1`–`Part 7` headers so users don't scroll a flat 200-button wall.
4. **Keyboard Usability**:
   - `A/B/C/D` or `1/2/3/4`: Select option for focused question.
   - `ArrowLeft` / `ArrowRight`: Previous / Next question.
   - `F`: Toggle Flag on current question.
5. **Mobile Experience**: Sticky bottom action bar (`Trước`, `Bảng câu hỏi`, `Tiếp`) + tabbed Passage 1/2/3 switcher for Part 7.
