# 03 — Scoring Engine Requirements (`M11`)

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Target Module**: `M11 – Scoring Engine`  
> **Rule**: Deterministic rule-based grading ONLY — never use AI to decide right/wrong answers.

---

## 1. Raw Score Calculator

### Inputs
- `test_version_id`
- `exam_mode` (`full_test` | `mini_test` | `practice`)
- `selected_parts[]` (e.g. `[1..7]` or `[5, 6]`)
- `user_answers[]` (`question_id`, `selected_option_key | null`)
- `answer_keys[]` (server-side `question_id`, `correct_option_key`)

### Per-Question Classification
1. **Out of Scope (`Not Applicable`)**: If `question.part_number` is NOT in `selected_parts[]`, exclude completely from totals, accuracy, and score.
2. **`Correct`**: `selected_option_key !== null && selected_option_key === correct_option_key`.
3. **`Incorrect`**: `selected_option_key !== null && selected_option_key !== correct_option_key`.
4. **`Unanswered`**: `selected_option_key === null` (or invalid/missing key).

### Mathematical Invariant
$$\text{Total In-Scope Questions} = \text{Correct} + \text{Incorrect} + \text{Unanswered}$$
$$\text{Accuracy (\%)} = \frac{\text{Correct}}{\text{Total In-Scope Questions}} \times 100$$

---

## 2. Scoring Rules by Mode

| Mode | Scope | Listening & Reading Split | TOEIC Scaled Score (`10–990`) |
| :--- | :--- | :--- | :--- |
| **`full_test`** | All 200 questions (`P1–P7`) | Separate Listening (`0–100` raw) & Reading (`0–100` raw) | **Yes** — computed if `ScoreConversionVersion` exists (or clearly labeled fallback estimator). |
| **`practice`** | Only `selected_parts[]` | Only selected Parts/Sections | **No** — show Raw Score (`Correct / Total`) & Accuracy `%` ONLY; never extrapolate 1 Part into a `990` score. |
| **`mini_test`** | Subset defined by `TestVersion` | Skill breakdown (`Listening` / `Reading` raw & `%`) | **No official equivalence** — display raw + `%` (optional proportional indicator clearly labeled *"Không tương đương Full Test"*). |

---

## 3. Scoring Security Requirements
1. **Server-Side Grading (Authenticated)**: `AnswerKey` (`correct_option_key`) never leaves the server during `full_test`/`mini_test`.
2. **Ownership Check**: `GET /results/:sessionId` verifies `session.user_id === current_user.id` (prevents IDOR).
3. **Immutable Snapshots**: Results store `test_version_id`, `score_conversion_version_id`, and frozen `QuestionResult` rows so later edits to a test or conversion table NEVER alter historical scores.
4. **No Client Score Tampering**: Scores are computed strictly from stored answers + answer keys, never accepted from client payloads.
5. **Guest Mode (`D-T02.1-01`)**: For `DEMO`/public tests without login, scoring runs deterministically against the test's answer key only **after** `SubmissionManager` locks the Guest session (and `full_test` client payload never pre-bundles `correct_option_key` before submit).
