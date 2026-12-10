# 09 — Engine Interaction & Coordination Architecture

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`

---

## 1. Central Orchestration Principle

**`TestEngine` + `SessionEngine` act as the single coordinator**:
- `AudioEngine`, `TimerEngine`, `AnswerManager`, and `QuestionRenderer` **never** maintain independent session truth or mutate persistence directly.
- Every state change flows through `SessionEngine` (which increments `revision`, writes to `LocalPersistence`, and schedules `BackendAPI` sync).

---

## 2. Core Interaction Sequence Diagram (Start -> Answer -> Disconnect -> Timeout -> Submit)

```mermaid
sequenceDiagram
    actor U as User (Guest / Auth)
    participant QR as QuestionRenderer
    participant TE as TestEngine
    participant AE as AudioEngine
    participant TM as TimerEngine
    participant SE as SessionEngine
    participant LP as LocalPersistence (IndexedDB)
    participant API as Backend API & Scoring

    Note over U,API: 1-2. Start Exam & Start Listening
    U->>TE: Start Exam (TestConfiguration)
    TE->>SE: createOrResumeSession(config)
    SE->>LP: Save/Load Session Snapshot (rev=1)
    opt Authenticated
        SE->>API: POST /sessions (get server_time + deadline_at)
    end
    TE->>TM: start(deadline_at)
    TE->>QR: render(Part 1, Q1)
    TE->>AE: loadTrack(Q1_audio, policy)
    AE-->>U: Play Audio

    Note over U,API: 3-5. Answer During Audio / Switch Question / Switch Part
    U->>QR: Select Option B (while audio plays)
    QR->>TE: onAnswer(Q1, "B")
    TE->>SE: recordAnswer(Q1, "B") [rev++]
    SE->>LP: Write immediately
    U->>TE: Jump to Q7 (Part 2)
    TE->>AE: stopPrevious() & loadTrack(Q7_audio)
    TE->>SE: updateCursor(Part 2, Q7)

    Note over U,API: 6-8. Network Drop -> Reconnect -> Page Reload (F5)
    U--xAPI: Network Offline
    U->>QR: Answer Q8 ("A")
    TE->>SE: recordAnswer(Q8, "A") [Offline queued]
    SE->>LP: Save locally (status: offline_dirty)
    U-->>API: Network Online
    SE->>API: Flush dirty delta (rev, idempotency_key)
    U->>TE: Browser Reload (F5)
    TE->>SE: restoreSession(session_id)
    SE->>LP: Read snapshot + deadline_at
    SE-->>TM: Resume from deadline_at (zero drift)
    SE-->>AE: Restore track & policy

    Note over U,API: 9-10. Time Expired & Idempotent Submit
    TM->>TE: onExpired() [single-fire guard]
    TE->>QR: Lock all inputs
    TE->>SE: submit("auto_timeout", idempotency_key)
    SE->>API: POST /submit (or Local Scorer if Guest)
    API-->>SE: Scored Result (status = Submitted)
    SE->>LP: Mark Submitted [LOCKED]
    TE-->>U: Navigate to Result & Review
```
