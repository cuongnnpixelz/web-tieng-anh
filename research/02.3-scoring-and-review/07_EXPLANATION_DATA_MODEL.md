# 07 — Explanation Data Model

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Principle**: Zero hardcoded explanations; supports incremental enrichment via Admin (`M19`/`M21`).

---

## 1. Flexible Explanation Structure

| Field | Type | Required? | Description |
| :--- | :--- | :-: | :--- |
| `id` | `string` (UUID) | Yes | Primary identifier. |
| `question_id` | `string` | Yes | Linked `Question` (or `group_id` for shared transcript/translation). |
| `explanation_language` | `string` (`vi`, `en`) | Yes | Supports localized explanations (default `vi`). |
| `correct_answer_explanation` | `rich_text \| null` | No | Why the correct option is right. |
| `incorrect_option_explanations` | `Record<option_key, rich_text> \| null` | No | Per-distractor rationale (`A`, `B`, `C`, `D`). |
| `grammar_explanation` | `rich_text \| null` | No | Grammar rule tags/notes (especially Part 5–6). |
| `vocabulary_explanation` | `Array<{ word, ipa?, meaning, note? }> \| null` | No | Key vocabulary in the question. |
| `translation` | `rich_text \| null` | No | Vietnamese translation of stem/options or passage. |
| `transcript` | `rich_text \| null` | No | Listening script (stored at `Question` for P1–P2 or `QuestionGroup` for P3–P4). |
| `evidence_reference` | `{ passage_index?, quote_text?, highlight_span? } \| null` | No | Exact clue location in Part 6–7 passage or Listening transcript. |
| `explanation_version` | `number` | Yes | Tracks editorial updates independently of exam scoring keys. |
| `updated_at` | `ISO-8601` | Yes | Last editorial update timestamp. |
