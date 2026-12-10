# 07 — MVP Scope Proposal & Phase Roadmap

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`  
> **Guiding Principle**: MVP delivers the complete **Choose -> Exam -> Submit -> Score -> Review** learner loop (including Guest mode `D-T02.1-01`) **plus** Admin/Import capability so PO can add tests with zero code changes (`CR-01`).

| Tier | Modules & Capabilities Included | Rationale |
| :--- | :--- | :--- |
| **MUST HAVE — MVP** | - `M00` `DEMO` Dataset (Full 200q, Mini, Practice)<br>- `M01`–`M03` Shell, Design System, Auth + **Guest Mode**<br>- `M05`–`M10` Dynamic Library (search/filter), Config, Unified Test Engine (Part 1–7), Audio Engine, Timer Engine (`deadline_at`), Session Persistence (`IndexedDB` + Server)<br>- `M11`–`M12` Idempotent Submit, Rule-based Scoring + Versioned Conversion (with Raw fallback), Result Summary, Review Part 1–7 (with missing-content placeholders)<br>- `M13`–`M15`, `M23` Wrong Answer Notebook & Retry, Exam-scoped Vocab Bookmark, Question Reporting, Test History<br>- `M17`–`M22`, `M24` Admin Test/Question/Media Mgmt, Import Engine, Data Validation (`Draft -> Published`, `TestVersion`), Security/RBAC | Satisfies 100% of PO's core `CR-01` acceptance criteria: full exam workflow with `DEMO` data and zero-code onboarding of real tests later. |
| **SHOULD HAVE — PHASE 2** | - `M04`, `M16` Full Personal Dashboard charts, 14-metric Analytics, Progress Tracker trends, Rule-based Recommendation Engine<br>- Keyboard shortcuts (`A–D`, arrows, `F`) & Reading font-size toggle (`S/M/L`)<br>- Transcript/Passage evidence highlighting & tag-based analytics | High value for learner retention once test history accumulates, without blocking MVP launch. |
| **COULD HAVE — PHASE 3** | - Full offline PWA exam mode<br>- Spaced-repetition reminders for Wrong Answers / Saved Vocabulary | Nice-to-have optimizations after MVP stability is proven. |
