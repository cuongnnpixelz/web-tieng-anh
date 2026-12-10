# 05 — Conceptual System Architecture

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`  
> **Architecture Style**: Modular Monolith (simple, maintainable, zero premature microservices, no tech-stack lock-in prior to `TASK 07 / ADR-001`).

---

## 1. System Context Diagram

```mermaid
flowchart TB
    L[Learner: Guest or Authenticated] -->|Browse, Exam, Review, Analytics| FE[Web Frontend Shell & Engines]
    A[Admin / Content Editor] -->|Manage, Import, Validate, Publish| FE
    FE <-->|REST / RPC + Sanitized DTOs| BE[Backend Modular Monolith]
    FE <-->|Offline Drafts & Resume| IDB[(Browser IndexedDB)]
    FE -->|Stream Audio & Images| MS[(Object / Media Storage + CDN)]
    BE <-->|Persist Content, Sessions, Results| DB[(Relational Database)]
    BE -->|Upload / Manage Media| MS
```

---

## 2. Core Data Flow Diagram

```mermaid
flowchart LR
    Admin[Admin Import/Editor] -->|Validate & Publish| TV[Immutable TestVersion + AnswerKeys]
    TV -->|Sanitized Payload (No Keys)| TE[TestEngine + QuestionRenderer]
    TV -->|Media URLs| AE[AudioEngine]
    TE <-->|rev + delta| SE[SessionEngine + IndexedDB]
    TM[TimerEngine deadline_at] -->|Timeout| SM[SubmissionManager]
    TE -->|Manual Submit| SM
    SM -->|Locked Answers| SC[ScoringEngine + AnswerKeys]
    SC -->|TestResult| RA[ResultAnalyzer + Review + History + Analytics]
```
