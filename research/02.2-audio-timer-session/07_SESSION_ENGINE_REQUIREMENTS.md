# 07 — Session Engine Requirements (`M10`)

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`  
> **Target Module**: `M10 – Session Persistence & Recovery`  
> **Key Decision**: Supports both **Guest / No-login (`D-T02.1-01`)** and **Authenticated** users.

---

## 1. Session State Payload (Non-Sensitive Client Snapshot)

| Field | Type | Purpose |
| :--- | :--- | :--- |
| `session_id` | `string` (UUID) | Unique attempt identifier. |
| `user_id` | `string \| null` | Authenticated user ID (`null` in Guest mode). |
| `guest_session_token` | `string \| null` | Local anonymous token (`D-T02.1-01`) for Guest persistence & optional login merge. |
| `test_id` | `string` | Reference to `Test`. |
| `test_version_id` | `string` | **Immutable** snapshot version (`CR-01` — protects history when test is edited later). |
| `exam_mode` | `enum` | `full_test` \| `mini_test` \| `practice` |
| `selected_parts` | `number[]` | e.g., `[1,2,3,4,5,6,7]` or `[5,6]`. |
| `started_at` | `ISO-8601` | Session start timestamp. |
| `deadline_at` | `ISO-8601 \| null` | Authoritative expiry timestamp (`null` for untimed Practice). |
| `current_question_id` | `string` | Last active question for resume. |
| `current_part` | `number` | Last active Part (`1..7`). |
| `user_answers` | `Record<question_id, option_key \| null>` | Selected answers (`A–D` or `A–C`). |
| `flagged_questions` | `string[]` | Bookmarked question IDs. |
| `audio_progress` | `{ track_id, position_ms, completed_tracks[] }` | Last audio position & completed tracks. |
| `session_status` | `enum` | `Created` \| `InProgress` \| `Interrupted` \| `Resumable` \| `Expired` \| `Submitting` \| `Submitted` \| `Abandoned` |
| `last_saved_at` | `ISO-8601` | Timestamp of last successful save. |
| `revision` | `number` | Monotonic integer incremented on every state mutation to prevent stale overwrites. |

> **Security Rule**: `correct_option`, `explanation`, `transcript`, and `translation` are **NEVER** stored in frontend session state during `full_test` or `mini_test`.

---

## 2. Session Lifecycle State Diagram

```mermaid
stateDiagram-v2
    [*] --> Created: initSession(config)
    Created --> InProgress: questions & timer ready

    InProgress --> Interrupted: tab close / network drop / browser exit
    Interrupted --> Resumable: session detected on return (deadline valid or Practice)
    Resumable --> InProgress: user clicks Resume

    InProgress --> Expired: deadline_at reached
    Interrupted --> Expired: deadline_at passed while offline/away
    Resumable --> Expired: deadline_at passed before resume

    InProgress --> Submitting: user confirms Submit
    Expired --> Submitting: auto-submit triggered (1x)
    Submitting --> Submitted: server/local scoring complete [LOCKED]
    Submitting --> Interrupted: submit network failure (retry queued)

    InProgress --> Abandoned: user explicitly discards draft
    Resumable --> Abandoned: user chooses Start Fresh

    Submitted --> [*]
    Abandoned --> [*]
```

- **Terminal Immutable States**: `Submitted` and `Abandoned` permanently lock answer edits. Attempting to reopen a `Submitted` session routes directly to the **Review / Result** screen (`M12`).
