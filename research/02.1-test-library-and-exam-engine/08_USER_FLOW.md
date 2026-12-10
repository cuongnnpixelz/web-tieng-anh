# 08 — User Flows (Library -> Config -> Exam Room -> Submit)

> **Task**: `TASK 02.1 – TEST LIBRARY & EXAM ENGINE RESEARCH`  
> **Key Decision**: Incorporates **PO Decision `D-T02.1-01`** — Guest / No-login exam mode is supported directly without a forced login gate.

---

## 1. End-to-End Discovery, Configuration & Exam Flow

```mermaid
flowchart TD
    A[User opens /mock-test] --> B{Loading State}
    B -->|API Error| C[Error Banner + Retry Button]
    C -->|Click Retry| B
    B -->|0 Tests| D[Empty State + Clear Filters]
    B -->|Tests Loaded| E[Test Library Grid]

    E --> F[Search / Filter Collection / Status / Difficulty]
    F --> E
    E -->|Click Test Card| G[Test Detail /mock-test/:slug]
    E -->|Click Thi thử / Luyện tập| H[Exam Configuration Modal]
    G -->|Click Thi thử / Luyện tập / Tiếp tục| H

    H --> I{Existing In-Progress Session?}
    I -->|Yes| J[Prompt: Resume or Start Fresh]
    J -->|Resume| L[Load Exam Room]
    J -->|Start Fresh| K[Select Mode: Full / Mini / Practice + Parts + Timer]
    I -->|No| K

    K --> M{User Authenticated?}
    M -->|Guest / No Login| N[Create Local Guest ExamSession]
    M -->|Logged In| O[Create Server ExamSession]
    N --> L[Enter Unified Test Engine]
    O --> L

    L --> P[Answer / Flag / Navigate P1-P7 / Audio / Timer]
    P -->|Auto-save| P
    P -->|Timer 00:00 or Confirm Submit| Q[Submit & Score Session]
    Q --> R[Result & Review Screen]
```

---

## 2. Reference Site Flow Comparison (`VERIFIED`)

```mermaid
flowchart LR
    subgraph DauEnglish [Đậu English - Verified]
        D1[/mock-test] --> D2[/de-thi-thu/:slug]
        D2 -->|Click Thi thử / Luyện tập| D3[Modal: Lưu tiến độ học tập]
        D3 -->|Blocked| D4[/login]
    end

    subgraph ByeTOEIC [ByeTOEIC - Verified]
        B1[/mock-test] --> B2[/mock-test/:uuid]
        B2 -->|Click Bắt đầu / Luyện tập| B3[Modal: Chọn chế độ]
        B3 -->|Luyện thi: HTTP 401| B4[Error: Không tải được cấu trúc đề]
        B3 -->|Luyện tập: Unauth| B5[Button Bắt đầu Disabled]
    end
```
