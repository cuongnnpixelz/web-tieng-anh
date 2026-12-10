# 11 — Engine Interaction & Coordination (`TASK 02.3`)

> **Task**: `TASK 02.3 – SCORING ENGINE & REVIEW ENGINE RESEARCH`

---

## 1. Component Architecture Diagram

```mermaid
flowchart LR
    TE[Test Engine] --> SE[Session Engine]
    TM[Timer Engine] -->|Expired 00:00| SM[Submission Manager]
    TE -->|Manual Submit| SM
    SM -->|Lock & Validate| SE
    SM -->|Grade Answers| SC[Scoring Engine]
    SC -->|Scale Full Test| CV[Score Conversion Engine]
    SC --> RA[Result Analyzer]
    RA -->|Display| UI[Result & Review UI]
    UI --> RE[Review Engine]
    RE --> AE[Audio Engine]
    SC -->|Auto-save Incorrect| WN[Wrong Answer Notebook]
    RA --> AN[Analytics Engine]
```

---

## 2. End-to-End Sequence Diagram (Submit -> Score -> Review -> Retry Wrong)

```mermaid
sequenceDiagram
    actor U as User
    participant TE as TestEngine
    participant TM as TimerEngine
    participant SE as SessionEngine
    participant SM as SubmissionManager
    participant SC as ScoringEngine
    participant CV as ScoreConversion
    participant RA as ResultAnalyzer
    participant RE as ReviewEngine
    participant WN as WrongAnswerNotebook
    participant AE as AudioEngine
    participant AN as AnalyticsEngine

    Note over U,AN: 1-2. Manual Submit or Auto-Timeout (00:00)
    alt Manual Submit
        U->>TE: Click Nộp bài -> Confirm
        TE->>SM: submit(session_id, "manual", idempotency_key)
    else Auto Timeout
        TM->>SM: submit(session_id, "auto_timeout", idempotency_key)
    end

    Note over SM,AN: 3-6. Validate, Lock, Score & Persist Result
    SM->>SE: validateOwnershipAndLock(session_id)
    SE-->>SM: Locked ExamSubmission (test_version_id, answers)
    SM->>SC: grade(submission, test_version_id)
    SC->>SC: RawScoreCalculator (Correct/Incorrect/Unanswered)
    opt mode == full_test
        SC->>CV: convert(L_raw, R_raw, conversion_version_id)
        CV-->>SC: Scaled L (5-495), R (5-495), Total (10-990)
    end
    SC-->>RA: TestResult + SectionResult + PartResult + QuestionResult
    RA->>WN: autoRecordIncorrectQuestions(QuestionResults)
    RA->>AN: updateProgressMetrics(TestResult)
    RA-->>U: 7. Display Result Dashboard

    Note over U,AE: 8-10. Review, Bookmark & Retry Wrong Answers
    U->>RE: Open Review (Filter: Incorrect / Part)
    RE->>AE: loadAudio(track, full_controls=true)
    U->>WN: Click "Luyện lại câu sai"
    WN->>TE: Start PracticeAttempt (with QuestionGroup context)
    U->>TE: Answer correctly -> Update WrongAnswerRecord (Original TestResult unchanged)
```
