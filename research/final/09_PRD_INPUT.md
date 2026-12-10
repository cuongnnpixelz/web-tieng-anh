# 09 — Structured PRD Input (`TASK 05` Handoff)

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`  
> **Ready for**: `TASK 05 – PRD`, `TASK 06 – UI/UX Design`, and `TASK 07 – Software Architecture (ADR-001)`.

1. **Product Positioning**: Focused TOEIC Listening & Reading practice & mock-test platform (`CR-01` Framework First – Content Later; zero non-L&R bloat).
2. **User Personas**:
   - **Guest Learner (`D-T02.1-01`)**: Takes `DEMO`/public tests immediately without login; local `IndexedDB` persistence.
   - **Authenticated Learner**: Cross-device history, analytics, progress tracking, wrong-answer notebook, vocabulary bookmarks, question reports.
   - **Admin / Content Editor**: Manages collections, tests, immutable `TestVersion`s, Excel/JSON/media imports, data validation, and question reports.
3. **Core Architectural Contracts**:
   - `1` unified `TestEngine` + `QuestionRenderer` (`Part 1–7`) + `AudioEngine` (`AudioTrackSpec`) + `TimerEngine` (`deadline_at`) + `SessionEngine` (`IndexedDB` + `revision` sync).
   - `RawScoreCalculator` (deterministic, zero AI) + `ScoreConversionVersion` (`5–495` / `10–990`, raw fallback).
   - `ReviewEngine` (reuses `QuestionRenderer`, safe missing-content placeholders) + isolated `WrongAnswerNotebook` retry.
   - `AnalyticsEngine` (14 formal metrics, min 15q sample for weak-Part flag, strict Full vs Practice isolation) + 8-rule `RecommendationEngine`.
4. **Non-Functional Targets**:
   - Zero hardcoded exam data; zero `correct_option` leakage during active exams; `LCP <= 2.5s`, `INP <= 200ms`; WCAG 2.2 AA baseline on exam flow.
