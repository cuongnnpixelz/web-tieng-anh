# 09 — Task, Skill & MCP Orchestration Matrix (`v0.2 — CR-01`)

> Quản lý quan hệ ánh xạ lịch sử giữa từng giai đoạn Stage-Gate (`TASK 00` → `TASK 10`, `04R` → `15R`) với hệ sinh thái **Skill**, **MCP Server** và **CLI/Framework**.
> **Định tuyến Skill hiện hành (Single Source of Truth)**: Mọi nhiệm vụ trên mã nguồn hiện tại sử dụng 7 Skills project-local tại `.agents/skills/` theo bảng định tuyến duy nhất trong [SKILL_ACTIVATION_POLICY.md](tools/SKILL_ACTIVATION_POLICY.md), kết hợp [WORKSPACE_AGENT_BRIEF.md](tools/WORKSPACE_AGENT_BRIEF.md) và [TOKEN_OPTIMIZATION_POLICY.md](tools/TOKEN_OPTIMIZATION_POLICY.md).

---

## 1. Nguyên tắc vận hành

1. **Đúng giai đoạn — Đúng công cụ**: Chỉ đọc `SKILL.md` của cột **Primary Skills**; chỉ nạp **Supporting Skills** khi gặp bài toán chuyên biệt.
2. **Ưu tiên CLI / Built-in trước MCP nặng**: Dùng `webanalyze.exe`, `playwright-cli`, `chrome-devtools` CLI, `codegraph` CLI cho thao tác đơn lẻ; dùng Browser Agent (`Model: "flash"`) cho luồng duyệt UI nhiều bước.
3. **Không chồng chéo**: Không gọi đồng thời `playwright` MCP và `chrome-devtools` MCP cho cùng một thao tác.
4. **Công cụ đã loại trừ (`D-PRE-02`)**: Không gọi `craft-anything` (dùng `rea`) hoặc `SoduWork` (dùng `invoke_subagent` / `run_workflow`); không bao giờ nạp `vercel-react-native-skills`.

---

## 2. Ma trận áp dụng cho CR-02 và Reading

| Giai đoạn | Mục tiêu | Công cụ theo phạm vi |
| --- | --- | --- |
| CR-02 | Phạm vi, yêu cầu, kế hoạch | Đọc/ghi Markdown, kiểm tham chiếu và tính nhất quán. |
| 04R | UI/UX Reading | UI/UX Pro Max; công cụ design/prototype và Playwright khi kiểm tra bản dựng. |
| 05R | Kiến trúc và ADR-001 | Công cụ nghiên cứu khi có câu hỏi cần kiểm chứng; stack skills sau khi PO duyệt lựa chọn. |
| 06R–12R | Triển khai và Admin pipeline | Tool theo ADR-001, code graph khi có mã nguồn và kiểm thử module. |
| 13R–15R | Kiểm thử, nội dung và vận hành | Test runner/E2E, công cụ dữ liệu và vận hành theo stack được duyệt. |
| Phase 2 | Listening | Mở theo quyết định PO. |

## 3. Công cụ kế hoạch CR-01 (lịch sử)

Các dòng TASK 04–10 phía dưới là tham chiếu công cụ cũ. Task Reading hiện hành theo bảng 04R–15R ở trên.

| Giai đoạn cũ | Mục tiêu | Primary | Supporting | MCP | Tool | Loại trừ |
| --- | --- | --- | --- | --- | --- | --- |

| **TASK 04**<br>*(3 subtasks)* | Repo OSS về schema đa hình, versioning & import | `brainstorming` | `supabase-postgres-best-practices`, `vercel-composition-patterns`, `writing-guidelines` | `codegraph` *(chỉ nếu phân tích repo ngoài workspace)* | `search_web`, `gh` CLI, `research` subagent | `playwright`, `chrome-devtools`, `rea`, `figma` |
| **TASK 05** | Mốc PRD cũ chuyển vào TASK 03 | Chờ PO xác định phạm vi sau G4 | — | — | — | — |
| **TASK 06** | UI/UX 24 modules (Learner + Admin) | `ui-ux-pro-max` | `frontend-design`, `ui-styling`, `web-design-guidelines`, `figma-*` *(nếu `D-PO-11`)* | `figma` *(tùy chọn)*, `playwright` *(xem prototype)* | Python 3.12 + `search.py`, `browser` subagent | `rea`, `supabase*`, `codegraph` |
| **TASK 07** | Tech Stack (`ADR-001`), ERD Versioning, Engines, Import Format | `brainstorming`, `writing-plans` | `supabase`*, `supabase-postgres-best-practices`*, `vercel-react-best-practices`*, `vercel-composition-patterns`* | *Không bắt buộc* | `search_web`, `write_file` | `rea`, `figma`, `webapp-testing` |
| **TASK 08**<br>*(5 Waves / 24 Modules)* | Lập trình độc lập `M00` + `M01`–`M24` (Zero Hardcode) | `writing-plans`, `test-driven-development`, `subagent-driven-development` / `executing-plans` | Stack skills theo `ADR-001`*, `frontend-design`, `requesting-code-review`, `verification-before-completion` | `codegraph` *(bật từ `M01`)*, `playwright` *(kiểm tra UI cục bộ)* | `codegraph` CLI, test runner, `@playwright/test`, `invoke_subagent` | `rea`, `webanalyze.exe` |
| **TASK 09** | Unit/Integration/E2E/CWV/Security & **Zero-Code Onboarding E2E** | `test-driven-development`, `webapp-testing`, `verification-before-completion` | `systematic-debugging`, stack perf skills*, `web-design-guidelines` | `codegraph`, `chrome-devtools` *(CWV/Network payload)*, `playwright` | `@playwright/test`, Python 3.12 `with_server.py` | `rea`, `figma`, `brainstorming` |
| **TASK 10** | Deploy, Domain, Backup Drill, Monitoring & Runbook | `verification-before-completion` | `deploy-to-vercel`*, `vercel-cli-with-tokens`*, `vercel-optimize`*, `supabase`* | `chrome-devtools` *(prod smoke check)* | Hosting/DB CLI theo `ADR-001`, `git` | `rea`, `ui-ux-pro-max`, `figma` |

*\* Chỉ kích hoạt nếu công nghệ tương ứng được PO duyệt tại `TASK 07.01 (ADR-001)`.*
