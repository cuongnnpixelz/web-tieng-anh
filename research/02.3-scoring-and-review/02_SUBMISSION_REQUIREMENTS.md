# 02 — Submission Manager Requirements

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Target Modules**: `M07 – Test Engine`, `M10 – Session Engine`, `M11 – Scoring Engine`

---

## 1. Submission Flows & UX Requirements

1. **Manual Submit (`Nộp bài`)**:
   - Triggered from Exam Header CTA.
   - Displays **Confirmation Modal** summarizing: `Đã trả lời`, `Chưa trả lời` (warning highlight if `> 0`), and `Đã đánh dấu (Flag)`.
   - User can `Quay lại làm tiếp` (returns to exam) or `Xác nhận nộp bài`.
2. **Auto-Submit on Timeout (`00:00`)**:
   - Triggered once by `TimerEngine` single-fire guard; bypasses confirmation modal, locks all inputs immediately, flushes pending local answers, and submits.
3. **Partial Answers Allowed**:
   - Users MAY submit with unanswered questions; unanswered items are classified as `Unanswered` (0 points, no negative penalty).
4. **Loading, Success & Failure States**:
   - **Loading**: Modal/overlay shows `"Đang nộp bài và chấm điểm..."`; `Confirm` button disabled to prevent double-submit.
   - **Success**: Session locked (`Completed`), local draft marked `Submitted`, redirect to `/results/:sessionId`.
   - **Failure / Network Drop**: Show `"Nộp bài chưa thành công — dữ liệu bài làm vẫn được giữ an toàn"` + explicit `Thử nộp lại` button; queued in `IndexedDB` for automatic retry when online.

---

## 2. Submission Lifecycle State Diagram

```mermaid
stateDiagram-v2
    [*] --> InProgress
    InProgress --> Submitting: User confirms Submit OR Timer expires (00:00)

    Submitting --> SubmissionFailed: Network error / 5xx / Timeout
    SubmissionFailed --> Submitting: User clicks Retry OR Auto-retry on online

    Submitting --> Submitted: Server/Local accepts payload (Idempotent lock)
    Submitted --> Scoring: ScoringEngine triggered (bound to test_version_id)
    Scoring --> SubmissionFailed: Transient scoring error (safe retry)
    Scoring --> Completed: Result persisted & immutable

    Completed --> [*]
```

---

## 3. Integrity & Consistency Rules

1. **Idempotent Submission (`submit_idempotency_key = session_id`)**: Duplicate `POST /submit` requests return the existing `TestResult` without re-grading or creating duplicate records.
2. **Answer Immutability**: Once `Submitted` / `Completed`, any subsequent `PATCH /answers` returns `409 Conflict` (or is rejected locally for Guest).
3. **Browser Close During Submit**: Because `InProgress` answers are already saved in `IndexedDB` and `submit_idempotency_key` is deterministic, reopening the app detects `Submitting` / `Completed` and either resumes the retry or routes directly to the completed result.
4. **Session–Scoring Consistency**: `ScoringEngine` reads strictly from the locked `ExamSubmission` snapshot and its bound `test_version_id`.
