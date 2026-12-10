# 08 — Auto-Save, Persistence, Recovery & Data Integrity

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`

---

## 1. Observed Reference Storage (`VERIFIED`)

- Both Đậu English and ByeTOEIC store **zero** unauthenticated exam-session keys in `localStorage` or `sessionStorage` (`EV-2.2-01`, `EV-2.2-02`). Only UI/analytics preferences (`dau-toeic-sound-enabled`, `byetoeic.fontScale`, etc.) exist pre-login.
- Post-login auto-save behavior on both sites is `NOT VERIFIED (Blocked by Login Gate)`.

---

## 2. Storage Strategy Comparison

| Storage Option | Capacity | Persistence | Offline Safety | Multi-Tab Risk | Verdict for `TOEIC-PRACTICE` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`localStorage`** | ~5 MB, sync | High (until cleared) | Good | Last-write-wins | Good for lightweight metadata / fallback; blocks main thread if large. |
| **`IndexedDB`** | Large (50+ MB), async | High | Excellent | Needs `revision` + `BroadcastChannel` | **Primary Local Store** for full session draft + offline answer queue. |
| **Server-Side Storage** | Unlimited | Cross-device | Requires network | Needs optimistic `revision` check | **Primary Source of Truth** for logged-in users. |
| **Hybrid (`IndexedDB` + Server)** | Best of both | Local + Cross-device | Resilient to drops | Coordinated via `revision` + `BroadcastChannel` | **Recommended Architecture** (Guest = `IndexedDB`; Logged-in = `IndexedDB` + debounced Server sync). |

---

## 3. Auto-Save Triggers & Debounce Policy

- **Immediate Local Write (`IndexedDB`)** on:
  - Select / change / clear answer
  - Toggle flag
  - Switch question / Switch Part
  - `visibilitychange` (`hidden`) / `pagehide` (do NOT rely solely on `beforeunload`)
- **Throttled / Debounced Server Sync** (Logged-in users):
  - Flush dirty delta every `5–10s` OR immediately on Part switch / `visibilitychange` (`hidden`) / Submit.
  - Audio progress synced every `5s` or on `pause`/`ended`.

---

## 4. Recovery Engine Rules (11 Scenarios)

| Scenario | `full_test` / `mini_test` | `practice` |
| :--- | :--- | :--- |
| **F5 / Tab Close / Browser Close** | Restore answers, flags, current question; **timer continues from `deadline_at`** (no extra time). | Restore answers, flags, current question, audio position; resume timer if timed. |
| **Network Drop -> Reconnect** | Continue answering locally (`Offline` badge); flush queued delta on `online`. **Never extend `deadline_at`.** | Continue locally; flush delta on `online`. |
| **Expired While Offline** | Lock inputs immediately at `deadline_at`; auto-submit queued payload when online (or score locally for Guest). | Not applicable (unless timed Practice expired -> lock & submit). |
| **Multi-Tab Same Session** | Use `BroadcastChannel` + `session_lock_tab_id`: warn `"Bài thi đang mở ở tab khác"` and disable edits in secondary tab. | Same tab-lock warning to prevent split-brain `revision`. |
| **Cross-Device Login** | Server `revision` wins; if local `revision > server` (offline edits), prompt or merge newer `updated_at` answers before `deadline_at`. | Same `revision`-based merge. |
| **Guest -> Login Transition** | Optional: offer to import local Guest `Submitted` / `InProgress` sessions into user account. | Same. |

---

## 5. Data Integrity & Offline Matrix

- **Monotonic `revision` + `idempotency_key`**: Every server save carries `(session_id, client_revision)`; stale revisions (`<= server_revision`) are rejected cleanly so old tabs cannot overwrite newer answers.
- **Idempotent Submit**: `POST /submit` includes `submit_idempotency_key = session_id`; repeated clicks or network retries return the same scored result without double-grading.
- **Offline vs. Online Boundary (MVP)**:
  - **Works Offline**: Selecting/changing answers, flagging, navigating loaded questions, local countdown against `deadline_at`, saving to `IndexedDB`.
  - **Requires Server**: Fetching uncached audio/images, server-verified `clock_offset`, server-side scoring for Authenticated users, cross-device sync.
  - **Sync Status Indicator**: Subtle badge in Exam Header (`Đã lưu` / `Đang lưu...` / `Ngoại tuyến — đã lưu trên máy`).
