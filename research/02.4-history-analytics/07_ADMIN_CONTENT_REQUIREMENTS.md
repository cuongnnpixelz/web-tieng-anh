# 07 — Admin & Content Management Requirements (`M17`–`M22`)

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`  
> **Note**: Reference Admin UIs are `NOT AVAILABLE` (internal systems); requirements below are derived from `CR-01` (*Framework First – Content Later*) and `TASK 02.1`–`02.3` data contracts.

---

## 1. Content Management Scope (`M18`–`M20`)

Admin (`Editor`/`Admin` RBAC via `M24`) manages all 16 content entities without touching source code:
- `Test Collections`, `Tests`, `Test Versions`, `Sections`, `Parts`, `Question Groups`, `Questions`, `Answer Options`, `Answer Keys`, `Audio Assets`, `Image Assets`, `Passages` (1–3 per Part 7 group), `Transcripts`, `Translations`, `Explanations`, `Score Conversion Tables`.

---

## 2. Import Engine (`M21`)

- **Formats**: Support structured **Excel (`.xlsx`)** and **JSON** imports (final schema locked in `TASK 07`), plus bulk **Audio & Image Media Upload/Linking** by filename or asset key.
- **Workflow**: Upload -> Parse -> **Preview parsed Parts/Groups/Questions** -> Row/Field-level error report -> Duplicate check (by question order/hash) -> Save directly into `Draft` `TestVersion` (never auto-publish).

---

## 3. Data Validation Engine (`M22`)

| Severity | Rules Checked Before `Published` | Behavior |
| :--- | :--- | :--- |
| **Blocking Error** (Must fix to publish) | - Question count & sequential numbering (`1..200` for Full Test)<br>- Valid Part `1..7` mapping<br>- Option count (`3` for Part 2; `4` for Part 1, 3–7)<br>- Valid `correct_option_key` in options<br>- `QuestionGroup` integrity (non-empty child questions)<br>- Mandatory `Audio` (P1–P4), mandatory `Image` (P1), mandatory `Passage` (P6–P7)<br>- Zero broken/missing `MediaAsset` references | Blocks transition to `Published`; highlights exact Part/Question/Field to fix. |
| **Non-Blocking Warning** (Allowed to publish) | - Missing `explanation`<br>- Missing `transcript`<br>- Missing `translation`<br>- Missing custom `ScoreConversionTable` | Allows publishing (`CR-01` incremental enrichment); Review & Scoring handle missing fields gracefully. |

---

## 4. Content Lifecycle State Diagram

```mermaid
stateDiagram-v2
    [*] --> Draft: Create Test or Import
    Draft --> Validating: Run Data Validation Engine
    Validating --> Draft: Blocking Errors Found
    Validating --> Ready: 0 Blocking Errors (Warnings OK)
    Ready --> Published: Admin Publishes TestVersion v(N)
    Published --> Archived: Unpublish / Replace with v(N+1)
    Published --> Draft: Clone into New TestVersion v(N+1) for Edits
    Archived --> [*]
```

- **Version Isolation Rule**: If `TestVersion v1` has any `ExamSession` / `TestResult`, `v1` is **immutable**. Editing creates `TestVersion v2` (`Draft` -> `Published`), leaving all historical scores and reviews on `v1` intact.
