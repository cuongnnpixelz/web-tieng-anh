# 10 — Conceptual Data Model (`TASK 02.3`: 16 Entities)

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Scope**: Conceptual ERD extending `TASK 02.1` (no final SQL schema or DB engine lock-in).

---

## 1. Conceptual Entity-Relationship Diagram

```mermaid
erDiagram
    EXAM_SESSION ||--|| EXAM_SUBMISSION : "locks into"
    EXAM_SUBMISSION ||--|| TEST_RESULT : "produces"
    TEST_RESULT ||--|{ SECTION_RESULT : "breaks into (L/R)"
    SECTION_RESULT ||--|{ PART_RESULT : "breaks into (P1-P7)"
    TEST_RESULT ||--|{ QUESTION_RESULT : "grades each"
    SCORE_CONVERSION_TABLE ||--|{ SCORE_CONVERSION_VERSION : "versions"
    SCORE_CONVERSION_VERSION ||--o{ TEST_RESULT : "scales"

    QUESTION ||--|| ANSWER_KEY : "has server key"
    QUESTION ||--o{ QUESTION_EXPLANATION : "has"
    QUESTION ||--o| TRANSCRIPT : "has (P1-P2)"
    QUESTION_GROUP ||--o| TRANSCRIPT : "has (P3-P4)"
    QUESTION ||--o| TRANSLATION : "has"
    QUESTION_GROUP ||--o| TRANSLATION : "has"

    QUESTION ||--o{ VOCABULARY_ENTRY : "curates"
    VOCABULARY_ENTRY ||--o{ USER_VOCABULARY : "optional link"
    QUESTION ||--o{ USER_VOCABULARY : "sourced from"

    QUESTION ||--o{ WRONG_ANSWER_RECORD : "tracks"
    WRONG_ANSWER_RECORD ||--o{ PRACTICE_ATTEMPT : "retried via"
    QUESTION ||--o{ QUESTION_REPORT : "reported via"
```

---

## 2. Entity Specifications (16 Entities)

| # | Entity | Required vs. Optional | Access & Versioning Rules |
| :-: | :--- | :--- | :--- |
| 1 | **Exam Submission** | Required | Immutable snapshot (`session_id`, `submit_idempotency_key`, `submitted_at`, `trigger`: `manual`/`auto_timeout`). |
| 2 | **Test Result** | Required | Bound to `test_version_id` & `score_conversion_version_id`; owner-only read (`user_id` or `guest_session_token`). |
| 3 | **Section Result** | Required | `Listening` / `Reading` raw, accuracy, optional scaled score (`5–495`). |
| 4 | **Part Result** | Required | Per-Part (`1..7`) `correct`, `incorrect`, `unanswered`, `accuracy`. |
| 5 | **Question Result** | Required | Frozen `user_option`, `correct_option`, `status` (`correct`/`incorrect`/`unanswered`). |
| 6 | **Score Conversion Table** | Optional | Per-test/collection or `default` estimator table. |
| 7 | **Score Conversion Version** | Optional | Immutable mapping `(section, raw_0_100) -> scaled_5_495`. |
| 8 | **Answer Key** | Required (to publish) | Server-only during `full_test`/`mini_test`; exposed in `QuestionResult` only after `Completed`. |
| 9 | **Question Explanation** | Optional | Admin-editable (`correct_explanation`, `incorrect_option_explanations`, `grammar`, `evidence_ref`, `explanation_version`). |
| 10 | **Transcript** | Optional | Linked to `Question` (P1–P2) or `QuestionGroup` (P3–P4). |
| 11 | **Translation** | Optional | Vietnamese translation linked to `Question` or `QuestionGroup`. |
| 12 | **Vocabulary Entry** | Optional | Curated test vocabulary attached to a `Question`/`Group`. |
| 13 | **User Vocabulary** | User-created | `user_id` / Guest local, `word`, `meaning_vi`, `ipa`, `example`, `note`, `question_id`. |
| 14 | **Wrong Answer Record** | System/User-created | `question_id`, `test_version_id`, `wrong_count`, `last_wrong_at`, `is_mastered`. |
| 15 | **Practice Attempt** | User-created | Retry session for `WrongAnswerRecord`; never mutates original `TestResult`. |
| 16 | **Question Report** | User-created | `question_id`, `test_version_id`, `category`, `description`, `status` (`Admin` triage). |
