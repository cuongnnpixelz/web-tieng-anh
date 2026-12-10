# 08 — Consolidated Risks & Open PO Decisions

> **Task**: `TASK 02.4 – HISTORY, ANALYTICS & RESEARCH CONSOLIDATION`

---

## 1. Consolidated High-Priority Risks

1. **Unverified Post-Login Reference UIs (`R-11`)**: Live exam/review/history layouts on Đậu English and ByeTOEIC were not observed due to `D-T02.1-01`. Mitigated by thorough first-principles UI/UX design in `TASK 06` and E2E testing on `DEMO` data in `TASK 09`.
2. **Audio Bandwidth & Mobile Autoplay (`R-02`, `R-18`)**: Large audio assets + mobile `NotAllowedError`. Mitigated via lazy + `N+1` lookahead loading, immutable caching, and visible play fallback.
3. **Answer-Key Leakage & Version Drift (`R-05`, `R-15`)**: Mitigated via server-side DTO sanitization during active exams and immutable `TestVersion` + `ScoreConversionVersion`.
4. **Incomplete Enrichment Data on Launch (`R-20`)**: Missing explanations/transcripts/conversion tables handled gracefully via non-blocking warnings and UI placeholders.
5. **Guest Local Storage Loss & Analytics Distortion (`R-19`, `R-21`)**: Mitigated via `BroadcastChannel` multi-tab lock, clear Guest persistence notices, and strict mode separation (never mixing Practice with Full Test `990` scores).

---

## 2. Open Product Owner Decisions (For `TASK 05` / `TASK 06` / `TASK 07`)

| ID | Decision Question | Recommended Option | Needed Before |
| :-: | :--- | :--- | :-: |
| `D-PO-01` | Final product name & domain | Keep working name `TOEIC Practice` until `TASK 06`/`10`. | `TASK 06` / `10` |
| `D-PO-03` | Business model (`free` vs `freemium`) | Keep `access_tier` metadata ready; no payment gateway in MVP. | `TASK 05` |
| `D-PO-04` | Monthly infrastructure budget cap | Target `$0–$50/month` low-egress architecture. | **`TASK 07`** |
| `D-PO-08` | Auth providers (`M03`) | Email/Password + Google OAuth (alongside Guest Mode `D-T02.1-01`). | `TASK 05` / `07` |
| `D-PO-10` | Local `git init` in `D:\TOEIC-PRACTICE` | **Recommended: YES** before coding begins. | **Before `TASK 08`** |
| `D-PO-11` | `TASK 06` design deliverable format | **Recommended: HTML Prototype + Design Tokens** in `design/`. | `TASK 06` |
