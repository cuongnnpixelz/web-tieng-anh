# 11 — Evidence Index (`TASK 02.2`)

> **Task**: `TASK 02.2 – AUDIO ENGINE, TIMER ENGINE & SESSION ENGINE RESEARCH`  
> **Classification**: `VERIFIED` | `INFERRED` | `NOT VERIFIED` | `NOT AVAILABLE`

---

## 1. Collected Public Evidence

| ID | Source | Observation | Classification |
| :--- | :--- | :--- | :--- |
| `EV-2.2-01` | Playwright `browser_evaluate` on `dauenglish.com/de-thi-thu/max-toeic-1-test-1` | `localStorage` contains only UI/cache keys (`dau-toeic-sound-enabled`, `rq:last-good:["platform-modules"]`, `vocab-catalog-cache-v2`, `dict-auto-lookup-enabled`); `sessionStorage` is empty (`[]`). Zero Guest exam-session keys exist. | `VERIFIED` |
| `EV-2.2-02` | Playwright `browser_evaluate` on `byetoeic.com/mock-test/9584128e-74ae-5cbd-8345-08d87211b5be` | `localStorage` contains only UI/analytics keys (`byetoeic.analytics.anon`, `byetoeic.lang`, `byetoeic.branding`, `byetoeic.fontScale`, `byetoeic.popup.dismissed...`); `sessionStorage` has `byetoeic_fp`. Zero Guest exam-session keys exist. | `VERIFIED` |
| `EV-01`, `EV-03`, `EV-04` | Screenshots & Snapshots from `TASK 02.1` | Đậu English Detail shows `120 phút` (`45 / 75 phút`); ByeTOEIC Detail states *"Audio sẽ tự phát trong phần Listening, không thể nghe lại"* and *"120 phút (Listening 45p + Reading 75p)"*; ByeTOEIC `Chọn chế độ` shows `Tự đặt` minutes in `Luyện thi` and no timer + partial-save note in `Luyện tập`. | `VERIFIED` |
| `EV-02`, `EV-04` | Unauthenticated Login Gate & `HTTP 401` | Live Audio Player controls, live countdown timer ticks, and live auto-save network calls inside the exam room are blocked behind login on both websites. | `NOT VERIFIED (Blocked by Login Gate)` |
| `02`–`10` docs | `TOEIC-PRACTICE` Engine Specifications | `AudioController`, `AudioTrackSpec`, `TimerEngine` (`deadline_at`), `SessionEngine` (`IndexedDB` + Hybrid sync + `D-T02.1-01` Guest mode), Mermaid State/Sequence diagrams, and 14 Edge Cases. | `INFERRED / DESIGNED` |
