# 06 — Timer State Machine

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`

---

## 1. Timer Lifecycle State Diagram

```mermaid
stateDiagram-v2
    [*] --> NotStarted
    NotStarted --> Running: start(config, deadline_at)

    Running --> Warning: remaining <= warning_threshold
    Running --> Paused: pause() [Practice only]
    Running --> Expired: remaining == 0 [Timed only]
    Running --> Submitted: user confirms Submit
    Running --> Cancelled: user abandons / discards session

    Warning --> Paused: pause() [Timed Practice only]
    Warning --> Expired: remaining == 0
    Warning --> Submitted: user confirms Submit
    Warning --> Cancelled: user abandons session

    Paused --> Running: resume() [recomputes deadline_at]
    Paused --> Warning: resume() [if remaining <= threshold]
    Paused --> Submitted: user submits while paused
    Paused --> Cancelled: user abandons session

    Expired --> Submitted: SessionEngine auto-submit completes
    Submitted --> [*]
    Cancelled --> [*]
```

---

## 2. Coordination with `SessionEngine`

- **Display vs. Authority**: `TimerEngine` owns the UI clock display; `SessionEngine` (and backend for authenticated timed exams) owns the authoritative `deadline_at` and `status`.
- **Expired During Offline**: If `now() >= deadline_at` while offline, `TimerEngine` transitions to `Expired` immediately, locks further answer edits, and queues `auto_timeout` submission in `SessionEngine` to flush as soon as connectivity returns (or scores locally for Guest).
