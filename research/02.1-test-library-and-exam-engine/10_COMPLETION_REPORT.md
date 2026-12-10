# 10 — TASK 02.1 Completion Report

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Date**: `2026-12-09`  
> **Status**: **COMPLETED — Ready for Gate G2.1 PO Review**

---

## 1. Deliverables Created

All 10 required documents and 4 representative screenshots have been created in `research/02.1-test-library-and-exam-engine/`:
- `01_WEBSITE_COMPARISON.md`
- `02_TEST_LIBRARY_REQUIREMENTS.md`
- `03_EXAM_CONFIGURATION_REQUIREMENTS.md`
- `04_TEST_ENGINE_REQUIREMENTS.md` (with Mermaid State Diagram)
- `05_QUESTION_RENDERER_REQUIREMENTS.md`
- `06_EXAM_UI_UX_REQUIREMENTS.md`
- `07_CONCEPTUAL_DATA_MODEL.md` (with Mermaid ERD of 13 entities)
- `08_USER_FLOW.md` (with Mermaid Flowcharts incl. Guest mode)
- `09_EVIDENCE_INDEX.md`
- `10_COMPLETION_REPORT.md`
- `screenshots/01_dauenglish_test_detail.png` .. `04_byetoeic_mode_modal.png`

---

## 2. Key Findings & Product Decisions

1. **Both Reference Sites Gate Live Exam Rooms Behind Login (`VERIFIED`)**:
   - Đậu English displays `"Lưu tiến độ học tập"` modal -> `/login`.
   - ByeTOEIC displays `"Chọn chế độ"` modal publicly, but `Bắt đầu` is disabled and `POST /rest/v1/rpc/mock_test_structure` returns `HTTP 401`.
2. **Product Owner Decision (`D-T02.1-01`) — Guest / No-Login Exam Mode**:
   - PO confirmed TOEIC-PRACTICE **must support an unauthenticated / Guest exam mode** (`"không cần đăng nhập cài chế độ không cần đăng nhập"`), removing the friction observed on both reference sites.
3. **Key UX Improvements Identified for TOEIC-PRACTICE**:
   - Add dynamic Search, Status Filter, Difficulty Filter, and Sort (missing on both reference sites).
   - Never flash Empty State during Loading (fixing ByeTOEIC's pre-hydration flash).
   - Provide explicit Retry buttons on API errors (fixing ByeTOEIC's dead-end modal alert).
   - Compute collection/test counts dynamically (fixing ByeTOEIC's `115` vs `116` mismatch).

---

## 3. Acceptance Criteria Check

| Criterion | Status | Notes |
| :--- | :--- | :--- |
| Researched both websites within public access | **PASS** | Unauthenticated public Library, Detail, and Mode Config verified. |
| Test Library, Exam Config, Test Engine, 7-Part Renderer defined | **PASS** | Documented in `02`–`06` with zero-hardcoding rules. |
| Conceptual Data Model (13 entities) + Mermaid diagrams | **PASS** | Documented in `04`, `07`, `08`. |
| `VERIFIED` / `INFERRED` / `NOT VERIFIED` separated | **PASS** | Tagged across all docs and indexed in `09`. |
| Constraints respected (no coding, no DB, no tech lock-in, no scraping, no auth bypass) | **PASS** | `src/`, `design/`, `tests/` remain empty (`0` files). |

---

## 4. Next Step (Awaiting PO Approval)

- **Gate `G2.1`**: Product Owner reviews `TASK 02.1` deliverables and approves advancing to `TASK 02.2` (Timer, Audio, Scoring, Review, History & Analytics Research).
