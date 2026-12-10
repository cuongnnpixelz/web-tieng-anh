# 09 — Vocabulary Bookmark (`M14`) & Question Reporting (`M23`)

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`  
> **Target Modules**: `M14 – Vocabulary Bookmark`, `M23 – Reporting System`

---

## 1. Vocabulary Bookmark (`M14`) — Exam-Scoped Only

- **Strict Scope**: Focused strictly on vocabulary encountered inside mock tests & review (NOT a standalone spaced-repetition language course platform).
- **Capture Flow**:
  1. In **Review Mode**, user selects/highlights a word or phrase in a question stem, option, passage, or transcript (or clicks a curated `VocabularyEntry` chip if provided).
  2. Quick popover lets user save `UserVocabulary` with: `word`, `meaning_vi`, `ipa` (optional), `example_sentence` (auto-filled from source sentence context), `personal_note`, `source_test_id`, and `source_question_id`.
- **Management**: List/filter saved words by Test or Part, search word/meaning, edit personal note, or delete. Does NOT depend on paid external dictionary/AI APIs.

---

## 2. Question Reporting (`M23`)

- **Trigger**: `Báo lỗi câu hỏi` button available inside **Review Mode** (and optionally Exam Header/Navigator without disrupting timer).
- **8 Standard Error Categories**:
  1. `wrong_answer_key` (Sai đáp án đúng)
  2. `wrong_question_content` (Sai nội dung câu hỏi / chính tả)
  3. `wrong_explanation` (Sai lời giải)
  4. `wrong_translation` (Sai bản dịch)
  5. `missing_or_broken_image` (Thiếu / lỗi hình ảnh)
  6. `broken_audio` (Audio bị lỗi / không phát được)
  7. `transcript_mismatch` (Transcript không khớp audio)
  8. `formatting_error` (Lỗi hiển thị / định dạng bảng, đoạn văn)
- **Payload & Traceability**: Automatically attaches `question_id`, `test_id`, `test_version_id`, `part_number`, `reporter_user_id` (nullable for Guest), `category`, `description`, and `status` (`open` | `in_review` | `resolved` | `dismissed`) for Admin triage.
