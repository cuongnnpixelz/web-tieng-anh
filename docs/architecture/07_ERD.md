# 07 — ERD

Sơ đồ phân nhỏ theo bounded module. PK/FK composite và kiểu đầy đủ xem [DDL](../../database/schema-draft.sql).

```mermaid
erDiagram
 TEST_COLLECTIONS ||--o{ TESTS : contains
 TESTS ||--o{ TEST_VERSIONS : releases
 TEST_VERSIONS ||--o{ SECTIONS : has
 SECTIONS ||--o{ PARTS : has
 PARTS ||--o{ QUESTION_GROUPS : groups
 PARTS ||--o{ QUESTIONS : orders
 QUESTION_GROUPS o|--o{ QUESTIONS : contexts
 QUESTION_GROUPS ||--o{ PASSAGES : contains
 QUESTIONS ||--|{ ANSWER_OPTIONS : offers
 ANSWER_OPTIONS ||--o| ANSWER_KEYS : correct
 QUESTIONS ||--o| QUESTION_EXPLANATIONS : explains
 ANSWER_OPTIONS ||--o| OPTION_EXPLANATIONS : explains
 PASSAGES ||--o| PASSAGE_TRANSLATIONS : translation
 QUESTIONS ||--o{ EVIDENCE_REFS : references
 PASSAGES ||--o{ EVIDENCE_REFS : anchored
 QUESTIONS ||--o{ VOCABULARY_ENTRIES : source
 TEST_VERSIONS ||--o{ VERSION_ASSETS : retains
 MEDIA_ASSETS ||--o{ VERSION_ASSETS : linked
 TEST_VERSIONS ||--o{ MINI_PRESETS : offers
 MINI_PRESETS ||--|{ MINI_PRESET_QUESTIONS : selects
 QUESTIONS ||--o{ MINI_PRESET_QUESTIONS : selected
```
```mermaid
erDiagram
 ACTORS ||--o| PROFILES : profile
 ACTORS ||--o{ EXAM_SESSIONS : owns
 TEST_VERSIONS ||--o{ EXAM_SESSIONS : pinned
 EXAM_SESSIONS ||--|{ SESSION_QUESTIONS : snapshots
 QUESTIONS ||--o{ SESSION_QUESTIONS : source
 SESSION_QUESTIONS ||--o| USER_ANSWERS : may_answer
 SESSION_QUESTIONS ||--o| QUESTION_FLAGS : may_flag
 EXAM_SESSIONS ||--o| EXAM_SUBMISSIONS : locks
 EXAM_SUBMISSIONS ||--o| EXAM_RESULTS : scores
 EXAM_RESULTS ||--o{ PART_RESULTS : aggregates
 EXAM_RESULTS ||--|{ QUESTION_RESULTS : details
 SESSION_QUESTIONS ||--o| QUESTION_RESULTS : graded
 CONVERSION_TABLES ||--o{ CONVERSION_VERSIONS : versions
 CONVERSION_VERSIONS ||--|{ CONVERSION_POINTS : mapping
 CONVERSION_VERSIONS o|--o{ EXAM_SUBMISSIONS : pinned
 EXAM_RESULTS ||--o{ WRONG_ANSWER_RECORDS : updates
 ACTORS ||--o{ WRONG_ANSWER_RECORDS : owns
 ACTORS ||--o{ SAVED_QUESTIONS : owns
 ACTORS ||--o{ USER_VOCABULARY : owns
 EXAM_RESULTS ||--o{ QUESTION_REPORTS : context
 EXAM_RESULTS o|--o{ EXAM_SESSIONS : retry_source
```
```mermaid
erDiagram
 ACTORS ||--o{ IMPORT_JOBS : starts
 IMPORT_JOBS ||--o{ IMPORT_ISSUES : reports
 TESTS ||--o{ IMPORT_JOBS : targets
 TEST_VERSIONS ||--o{ VALIDATION_REPORTS : checked
 VALIDATION_REPORTS ||--o{ VALIDATION_ISSUES : reports
 VALIDATION_REPORTS ||--o{ PUBLISHING_EVENTS : gates
 ACTORS o|--o{ AUDIT_EVENTS : attribution
 ACTORS ||--o{ IDEMPOTENCY_RECORDS : retries
```

Một version chỉ trở thành Published nếu validator xác thực số lượng quan hệ không thể mô tả chỉ bằng cardinality ERD. Guest có actor với digest, tài khoản có auth_subject; cả hai chia sẻ khóa owner nhưng không có thao tác hợp nhất ở MVP.
