# 06 — Module Dependency Map

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`

```mermaid
flowchart TD
    M00[M00 DEMO Dataset & Media] --> M18[M18-M22 Admin, Content, Import & Validation]
    M01[M01-M02 App Shell & Design System] --> M05[M05 Test Library]
    M01 --> M03[M03 Auth + Guest Token]
    M18 --> M05
    M05 --> M06[M06 Exam Configuration]
    M06 --> M07[M07 Test Engine + Renderer]
    M07 --> M08[M08 Audio Engine]
    M07 --> M09[M09 Timer Engine]
    M07 --> M10[M10 Session Engine]
    M10 --> M11[M11 Submission & Scoring + Conversion]
    M09 --> M11
    M11 --> M12[M12 Result & Review Engine]
    M12 --> M13[M13 Wrong Answer Notebook]
    M12 --> M14[M14 Vocabulary Bookmark]
    M12 --> M23[M23 Question Reporting]
    M11 --> M15[M15 Test History]
    M15 --> M16[M16 Analytics, Progress & Recommendations]
    M16 --> M04[M04 Personal Dashboard]
    M24[M24 Security & RBAC] --> M18
    M24 --> M11
```

## Build Wave Order
- **Wave 0**: `M00` (`DEMO` 200-question Full Test + Mini Test + Practice dataset contract) + `M01`–`M02` (Shell & Design System) + `M24` (Security baseline).
- **Wave 1 (Core Exam Loop — Runnable Early)**: `M03` (Auth + Guest Mode) + `M05` (Library) + `M06` (Config) + `M07`–`M10` (Test/Audio/Timer/Session Engines).
- **Wave 2 (Scoring, Review & Study Tools)**: `M11` (Submission/Scoring/Conversion) + `M12` (Review) + `M13` (Wrong Answers) + `M14` (Vocab) + `M23` (Reporting).
- **Wave 3 (History, Analytics & Admin)**: `M15` (History) + `M16` (Analytics/Progress/Recs) + `M04` (Dashboard) + `M17`–`M22` (Admin CMS, Import & Validation).
