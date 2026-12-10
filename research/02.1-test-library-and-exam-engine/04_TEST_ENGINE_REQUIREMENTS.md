# 04 — Test Engine Requirements

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Target Module**: `M07 – Test Engine`  
> **Verification Note**: Live exam rooms on both Đậu English and ByeTOEIC are `NOT VERIFIED (Blocked by Login Gate)`. Requirements below are derived from publicly verified Test Detail instructions (`01_dauenglish_test_detail.png`, `03_byetoeic_test_detail.png`), standard TOEIC L&R exam workflows, and CR-01 Data-Driven principles.

---

## 1. Core Architectural Principle: Single Unified Test Engine

Instead of building separate engines for Full Test, Mini Test, and Practice, **one `TestEngine` state machine** executes any `ExamSession` parameterized by `TestConfiguration`:
- Input: `ExamSession` + `TestVersion` snapshot (filtered to `selected_parts[]`, stripped of `correct_option` in `full_test`/`mini_test`).
- Output: `UserAnswer[]`, `QuestionFlag[]`, `time_spent_seconds`, and final `submitted` payload.

---

## 2. Exam Session State Diagram

```mermaid
stateDiagram-v2
    [*] --> Initializing: Start / Resume from Config
    Initializing --> InProgress: Load TestVersion + Local/Server Draft
    Initializing --> ErrorState: Load Failed (Retry available)
    ErrorState --> Initializing: User clicks Retry

    state InProgress {
        [*] --> ActiveQuestion
        ActiveQuestion --> ActiveQuestion: Select / Change / Clear Answer
        ActiveQuestion --> ActiveQuestion: Toggle Flag
        ActiveQuestion --> ActiveQuestion: Navigate (Prev / Next / Jump / Part Switch)
        ActiveQuestion --> AutoSaving: Debounced Change or Interval
        AutoSaving --> ActiveQuestion: Saved (Guest Local / Server)
    }

    InProgress --> Paused: Exit / Tab Close (Practice or Draft Saved)
    Paused --> InProgress: Resume Session
    InProgress --> ConfirmSubmit: User clicks Submit
    ConfirmSubmit --> InProgress: Cancel Submit
    ConfirmSubmit --> Submitting: Confirm Submit
    InProgress --> Submitting: Timer Reaches 00:00 (Auto-Submit)
    Submitting --> Completed: Scoring Complete -> Redirect to Result/Review
    Submitting --> SubmitError: Network Failure (Draft Preserved)
    SubmitError --> Submitting: Retry Submit
```

---

## 3. Functional Requirements

### 3.1 Question & Group Navigation
- **Linear Navigation**: `Câu trước` (Previous) and `Câu tiếp` (Next) buttons; disabled cleanly at first/last question of the active session.
- **Direct Jump**: Clicking any number in the `Question Navigator` jumps directly to that question (and switches active `QuestionGroup` / `Part` automatically).
- **Part Switching**: Quick Part tabs/pills showing only Parts included in `TestConfiguration.selected_parts[]`.
- **Group Handling**: When navigating to a question inside a `QuestionGroup` (Part 3, 4, 6, 7), the engine activates the parent group so shared passage/images/audio remain visible alongside all child questions in that group.

### 3.2 Answer & Flag Operations
- **Select Answer**: Single-choice selection (`A`, `B`, `C`, `D`, or `A`, `B`, `C` for Part 2).
- **Change Answer**: Clicking another option immediately updates `UserAnswer` and triggers debounced persistence.
- **Clear Answer (`Bỏ chọn`)**: Clicking the already-selected option (or a small clear action in Practice/Test) clears the selection back to `unanswered` (configurable, helpful when users want to leave a question blank).
- **Flag Question (`Đánh dấu`)**: Toggle `QuestionFlag` per question; reflected immediately in Question Navigator.

### 3.3 Question States in Navigator
Every question in the navigator displays one of 4 visual states:
1. `unanswered` (default neutral)
2. `answered` (filled primary/accent)
3. `flagged` (marker/bookmark badge; can combine with `unanswered` or `answered`)
4. `current` (active focus ring)

### 3.4 Progress, Persistence & Submission
- **Progress Indicator**: `{answered_count} / {total_session_questions}` + percentage bar.
- **Persistence**:
  - **Guest Mode (`D-T02.1-01`)**: Auto-save `answers`, `flags`, `current_question_index`, and `remaining_seconds` to browser `localStorage`/`IndexedDB` keyed by `session_id`.
  - **Authenticated Mode**: Auto-save locally + sync incremental deltas to backend API.
- **Submission Guard**: Clicking `Nộp bài` opens a confirmation modal summarizing `Đã làm`, `Chưa làm`, and `Đã đánh dấu` counts before finalizing. On `Timer = 00:00` in timed mode, auto-submit executes immediately.
