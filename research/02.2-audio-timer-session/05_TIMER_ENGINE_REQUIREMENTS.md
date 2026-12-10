# 05 — Timer Engine Requirements (`M09`)

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`  
> **Target Module**: `M09 – Timer Engine`

---

## 1. Observable Reference Behavior (`VERIFIED` / `NOT VERIFIED`)

- **Đậu English (`EV-01`)**: Publicly states `120 phút` (`45 / 75 phút` Listening/Reading) for Full Test and *"không giới hạn thời gian"* for Practice. Live countdown behavior is `NOT VERIFIED (Blocked by Login Gate)`.
- **ByeTOEIC (`EV-03`, `EV-04`)**: `Luyện thi` modal provides recommended duration or custom `Tự đặt` (minutes spinbutton); `Luyện tập` tab has no timer control. Live countdown behavior is `NOT VERIFIED (Blocked by Login Gate)`.

---

## 2. Timer Policy Matrix (`TOEIC-PRACTICE`)

| Mode | Timer Type | Default Limit | Pause Allowed? | Warning Threshold | On `00:00` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`full_test`** | Countdown | `120` min (or `45m` L + `75m` R) | **No** *(clock keeps running against `deadline`)* | `<= 5 min` (amber/red pulse) | **Auto-submit once** |
| **`mini_test`** | Countdown | Proportional (e.g. `60` min) | **No** | `<= 3 min` | **Auto-submit once** |
| **`practice` (Timed)** | Countdown | User-configured (`Tự đặt` minutes) | **Yes** *(shifts `deadline` on resume)* | `<= 1 min` | **Auto-submit or Prompt Stop** |
| **`practice` (Untimed)** | Elapsed (Count-up) | `null` (Unlimited) | **Yes** | None | Never auto-submits |

---

## 3. Timer Accuracy & Anti-Drift Architecture

1. **Deadline-Based Source of Truth (NOT `setInterval` Accumulation)**:
   - Never decrement `remainingSeconds--` inside `setInterval`.
   - Store `deadline_at` (UTC epoch ms) for timed exams (or `accumulated_elapsed_ms + (now - resumed_at)` for untimed/pausable Practice).
   - Every UI tick (`250ms`–`1000ms`) computes `remaining = Math.max(0, deadline_at - serverNow())`.
2. **Background Tab / Sleep Resilience**:
   - Because `remaining` is derived from timestamps, browser throttling of `setInterval` in background tabs or laptop sleep/wake causes **zero drift** — the UI snaps immediately to exact remaining time on `visibilitychange`.
3. **Reload (`F5`) & Device Clock-Skew Mitigation**:
   - `deadline_at` is persisted in `SessionEngine` (local for Guest, server-authoritative for Authenticated).
   - For Authenticated timed sessions, compute `clock_offset_ms = server_time_ms - client_time_ms` from API response headers/payload so local clock tampering or timezone drift cannot extend `deadline_at`.
4. **Single-Fire Expiry & Answer Lock**:
   - When `remaining === 0`, `TimerEngine` sets an idempotent `expiry_triggered` guard, immediately locks answer inputs in `TestEngine`, and invokes `SessionEngine.submit('auto_timeout')` **exactly once**.
