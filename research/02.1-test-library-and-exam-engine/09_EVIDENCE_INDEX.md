# 09 — Evidence Index (`TASK 02.1`)

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Rule**: Every claim is classified as `VERIFIED`, `INFERRED`, or `NOT VERIFIED`.

---

## 1. Screenshot Evidence

| ID | File | Target | What It Proves (`VERIFIED`) |
| :--- | :--- | :--- | :--- |
| `EV-01` | [01_dauenglish_test_detail.png](file:///d:/TOEIC-PRACTICE/research/02.1-test-library-and-exam-engine/screenshots/01_dauenglish_test_detail.png) | Đậu English (`/de-thi-thu/max-toeic-1-test-1`) | Slug URL, `Miễn phí`, `Độ khó: Vừa`, `200 câu`, `120 phút`, `45 / 75 phút`, 7-Part `"Cấu trúc đề"` table, `Thi thử như thật` & `Luyện tập từng phần` links. |
| `EV-02` | [02_dauenglish_login_gate.png](file:///d:/TOEIC-PRACTICE/research/02.1-test-library-and-exam-engine/screenshots/02_dauenglish_login_gate.png) | Đậu English (`?mode=practice`) | `"Lưu tiến độ học tập"` modal blocking unauthenticated entry to exam room and redirecting to `/login`. |
| `EV-03` | [03_byetoeic_test_detail.png](file:///d:/TOEIC-PRACTICE/research/02.1-test-library-and-exam-engine/screenshots/03_byetoeic_test_detail.png) | ByeTOEIC (`/mock-test/9584128e-74ae-5cbd-8345-08d87211b5be`) | UUID URL, `Quay lại`, `Bắt đầu thi`, `Luyện tập`, `200 câu`, `120 phút`, 5-bullet `Hướng dẫn làm bài`. |
| `EV-04` | [04_byetoeic_mode_modal.png](file:///d:/TOEIC-PRACTICE/research/02.1-test-library-and-exam-engine/screenshots/04_byetoeic_mode_modal.png) | ByeTOEIC (`"Chọn chế độ"` modal) | `Luyện thi` / `Luyện tập` tabs, Part 1–7 checkboxes, `Bắt đầu` disabled when unauthenticated. |
| `EV-T01` | `research/screenshots/01`–`06` (from `TASK 01`) | Đậu English & ByeTOEIC `/mock-test` | Desktop (`1440x900`) & Mobile (`390x844`) Test Library layouts. |

---

## 2. Classification Matrix

| Area | Status | Basis |
| :--- | :--- | :--- |
| **Test Library UI, Loading, Empty, Filters, Cards (Both Sites)** | `VERIFIED` | Direct Browser Agent (`3b182a5e`, `53b052bc`) & Playwright MCP (`EV-01`..`EV-04`) inspection. |
| **Test Detail & Pre-Login Exam Config Modals (Both Sites)** | `VERIFIED` | Direct Playwright MCP snapshots & screenshots (`EV-01`..`EV-04`); `HTTP 401` on `POST /rest/v1/rpc/mock_test_structure` observed on ByeTOEIC. |
| **Live Exam Room (`Test Engine`, `Part 1–7 Renderer`, `Audio`, `Timer`)** | `NOT VERIFIED (Blocked by Login Gate)` | Both sites require authentication; per PO decision `D-T02.1-01`, we did NOT log in or bypass auth. |
| **Unified `TestEngine`, `Part 1–7` Layout, `Conceptual Data Model`, `Guest Mode`** | `INFERRED / DESIGNED` | Synthesized from `VERIFIED` Test Detail rules, standard TOEIC L&R structure, `CR-01` Data-Driven rules, and PO decision `D-T02.1-01`. |
