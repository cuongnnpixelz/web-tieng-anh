# 10 — Edge-Case Test Matrix (Future QA for `TOEIC-PRACTICE`)

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`  
> **Scope**: Test cases designed for `TOEIC-PRACTICE` (`TASK 09` E2E & Integration Testing); **NOT** executed against reference websites.

| ID | Edge Case | Precondition | Expected Behavior (`TOEIC-PRACTICE`) | Target Engine(s) |
| :--- | :--- | :--- | :--- | :--- |
| `EC-01` | Audio chưa tải xong nhưng người dùng chuyển câu | Audio `Q1` in `Loading` | Abort `Q1` fetch immediately; transition to `Idle` -> `Loading` `Q2`; `Q1` never plays. | `AudioEngine`, `TestEngine` |
| `EC-02` | Audio phát trùng hai đoạn | Rapidly clicking `Next` / Part tabs | `AudioController` enforces single active track (`stop & dispose` before `loadTrack`). | `AudioEngine` |
| `EC-03` | Audio bị ngắt khi chuyển Part | `Part 3` audio playing; user switches to `Part 5` | Audio stops immediately; `AudioProgressManager` saves position (if Practice). | `AudioEngine`, `SessionEngine` |
| `EC-04` | Mất mạng khi đang nghe | `Playing` state; network disconnects | Enter `Buffering`, bounded retry (`3x`), show offline notice; `full_test` deadline keeps running. | `AudioEngine`, `TimerEngine` |
| `EC-05` | `F5` khi đang trả lời | `InProgress` with 45 answered | `IndexedDB` restores all 45 answers, flags, current question; timer resumes from `deadline_at`. | `SessionEngine`, `TimerEngine` |
| `EC-06` | `F5` khi audio đang phát | Listening `Playing` at `00:18` | In `practice`: restores track & `00:18` paused ready to play. In `full_test`: follows strict exam recovery policy without overlapping audio. | `AudioEngine`, `SessionEngine` |
| `EC-07` | Chuyển tab trong thời gian dài | Timed exam; user away 15 min | `deadline_at - now()` snaps immediately on `visibilitychange`; zero timer drift. | `TimerEngine` |
| `EC-08` | Máy tính sleep rồi mở lại | Laptop sleeps 30 min during timed test | If `now >= deadline_at`, triggers `Expired` -> locks inputs -> auto-submits once. | `TimerEngine`, `SessionEngine` |
| `EC-09` | Đồng hồ hết giờ khi đang lưu đáp án | `remaining == 0` during debounced save | Flush pending local answer first, then execute `submit('auto_timeout')` once. | `TimerEngine`, `SessionEngine` |
| `EC-10` | Nộp bài nhiều lần | Double-click `Submit` or retry on slow 3G | UI disables `Submit` + backend checks `submit_idempotency_key`; scored exactly once. | `SessionEngine`, `ScoringEngine` |
| `EC-11` | Mở nhiều tab cùng lúc | Same `session_id` opened in Tab A & Tab B | `BroadcastChannel` detects duplicate tab; secondary tab shows lock warning & blocks writes. | `SessionEngine` |
| `EC-12` | Xung đột dữ liệu local và server | Offline edits on Device A vs Server | Higher `revision` / server authority resolves cleanly; stale `revision` never overwrites newer data. | `SessionEngine` |
| `EC-13` | Đề thi được cập nhật khi user đang làm | Admin publishes `TestVersion v2` | Active session stays bound to `test_version_id = v1`; scoring & review remain 100% consistent. | `SessionEngine`, `TestVersion` |
| `EC-14` | Phiên thi hết hạn trong lúc mất kết nối | Offline at `deadline_at` | `TimerEngine` locks inputs immediately; `SessionEngine` queues `auto_timeout` submit until online. | `TimerEngine`, `SessionEngine` |
