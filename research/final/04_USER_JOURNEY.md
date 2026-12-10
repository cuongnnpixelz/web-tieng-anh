# 04 — Consolidated Journeys & Lifecycles

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`

---

## 1. End-to-End Learner Journey

```mermaid
journey
    title TOEIC-PRACTICE Learner Journey (Guest & Authenticated)
    section Discovery
      Browse Test Library & Filter: 5: Learner
      Inspect Test Detail (7-Part Structure): 5: Learner
    section Exam Setup & Execution
      Configure Mode (Full / Mini / Practice) & Timer: 5: Learner
      Answer P1-P7, Play Audio, Flag Questions (Auto-Saved): 5: Learner
    section Submission & Review
      Submit & View Score / Part Analysis: 5: Learner
      Review Answers, Transcript, Explanations & Save Words: 4: Learner
      Retry Wrong Answers & Track Progress: 5: Learner
```

---

## 2. Exam Lifecycle (Unified Across Modes)

```mermaid
stateDiagram-v2
    [*] --> Configured: TestConfiguration
    Configured --> InProgress: Create/Resume Session (Guest or Auth)
    InProgress --> Interrupted: Network drop / Tab close
    Interrupted --> InProgress: Resume via IndexedDB / Server
    InProgress --> Submitting: Manual Submit OR Timer 00:00
    Submitting --> Completed: Idempotent Score & Lock
    Completed --> Reviewing: Result Analyzer & Review Engine
    Reviewing --> [*]: Saved to History & Wrong Notebook
```

---

## 3. Content Lifecycle (Framework First – Zero Code Onboarding)

```mermaid
stateDiagram-v2
    [*] --> Draft: Admin Author or Excel/JSON Import
    Draft --> Validating: Run Data Validation Engine
    Validating --> Draft: Blocking Errors (Missing Keys/Media/Structure)
    Validating --> Ready: Pass (Optional Explanation Warnings OK)
    Ready --> Published: Publish TestVersion v(N) -> Live in Library
    Published --> Draft: Clone to TestVersion v(N+1) for Updates
    Published --> Archived: Retire TestVersion
    Archived --> [*]
```
