# 07 — Conceptual Data Model (13 Core Entities)

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Scope**: Conceptual Entity-Relationship Model only (NOT final SQL/Database Schema; DB technology deferred to `TASK 07 / ADR-001`).  
> **Design Principle**: Framework First, Data-Driven, Zero Hardcoding, Exam Versioning.

---

## 1. Conceptual Entity-Relationship Diagram

```mermaid
erDiagram
    TEST_COLLECTION ||--o{ TEST : "contains"
    TEST ||--o{ TEST_VERSION : "versions"
    TEST_VERSION ||--o{ SECTION : "contains (L/R)"
    SECTION ||--o{ PART : "contains (1..7)"
    PART ||--o{ QUESTION_GROUP : "groups (optional)"
    PART ||--o{ QUESTION : "contains"
    QUESTION_GROUP ||--o{ QUESTION : "shares stimulus"
    QUESTION ||--|{ ANSWER_OPTION : "has 3 or 4"
    MEDIA_ASSET }o--o| QUESTION_GROUP : "attached to group"
    MEDIA_ASSET }o--o| QUESTION : "attached to question"
    TEST_VERSION ||--o{ EXAM_SESSION : "instantiates"
    TEST_CONFIGURATION ||--|| EXAM_SESSION : "configures"
    EXAM_SESSION ||--o{ USER_ANSWER : "records"
    EXAM_SESSION ||--o{ QUESTION_FLAG : "bookmarks"
    QUESTION ||--o{ USER_ANSWER : "answered in"
    QUESTION ||--o{ QUESTION_FLAG : "flagged in"
```

---

## 2. Entity Definitions & Relationships

| # | Entity | Purpose & Key Conceptual Attributes |
| :--- | :--- | :--- |
| 1 | **Test Collection** | Logical grouping (e.g., `ETS 2024`, `DEMO Bộ đề mẫu`). Attributes: `id`, `slug`, `title`, `description`, `sort_order`, `is_published`. |
| 2 | **Test** | A single mock exam in the library. Attributes: `id`, `collection_id`, `slug`, `title`, `test_type` (`full_test`, `mini_test`), `difficulty`, `is_demo`, `status` (`draft`, `published`, `archived`). |
| 3 | **Test Version** | Immutable published snapshot (`version_number`, `total_questions`, `duration_minutes`, `is_active`, `published_at`). **Protects historical `ExamSession` scores when questions are later edited.** |
| 4 | **Section** | `Listening` (`45m`) or `Reading` (`75m`) inside a `Test Version`. |
| 5 | **Part** | `part_number` (`1..7`), `title`, `directions`, `question_count`. |
| 6 | **Question Group** | Shared stimulus container for Part 3, 4, 6, 7 (and optional Part audio). Attributes: `id`, `part_id`, `group_order`, `passage_blocks` (1–3 passages for Part 7), `transcript`, `translation`. |
| 7 | **Question** | Individual numbered item (`question_number` `1..200`, `part_id`, optional `group_id`, `stem`, `correct_option_key` *(server-only during exam)*, `explanation`). **Supports both standalone (`group_id = null`, Part 1/2/5) and grouped (`group_id != null`, Part 3/4/6/7).** |
| 8 | **Answer Option** | `id`, `question_id`, `option_key` (`A`, `B`, `C`, or `D`), `content`. Supports **3 options** (Part 2) or **4 options** (Part 1, 3–7). |
| 9 | **Media Asset** | Externalized audio/image metadata (`id`, `asset_type`: `audio`/`image`, `url`, `mime_type`, `duration_seconds`, `alt_text`), linked to `Question` (Part 1 image/audio, Part 2 audio) or `Question Group` (Part 3/4 audio + chart, Part 7 inline image). |
| 10 | **Test Configuration** | User-selected parameters (`mode`: `full_test`/`mini_test`/`practice`, `selected_parts[]`, `time_limit_minutes` nullable, `instant_feedback`). |
| 11 | **Exam Session** | Runtime attempt (`id`, `test_version_id`, `user_id` nullable for **Guest mode**, `guest_session_token`, `status`: `in_progress`/`completed`/`abandoned`, `started_at`, `submitted_at`, `remaining_seconds`). |
| 12 | **User Answer** | Recorded choice (`session_id`, `question_id`, `selected_option_key` nullable, `updated_at`). |
| 13 | **Question Flag** | Bookmark marker (`session_id`, `question_id`, `created_at`). |

---

## 3. Extensibility Verification
- **Zero Code Change for New Tests**: Adding a new `Test` + `TestVersion` + `Questions` via Admin/Import immediately populates Library, Test Detail 7-Part table, Exam Config, and Test Engine.
- **Demo Data Readiness**: Supports self-authored `DEMO` Full Test (200q), Mini Test, and Practice sets with 3/4 options, images, audio, and multi-passage groups.
