# 03 — System Architecture

| Phương án | Ưu/nhược điểm trong Reading MVP | Quyết định |
| --- | --- | --- |
| Monolith ít ranh giới | Khởi động nhanh, nhưng dễ dùng chung key trong query/UI và xuyên module | Tách domain/policy và repository. |
| Modular monolith | Một origin, một nơi sở hữu transaction, module có contract riêng | Đề xuất. |
| Microservices | Scale riêng nhưng tăng xác thực liên dịch vụ, lỗi phân tán và chi phí đội nhỏ | Xem lại khi có số liệu chỉ ra bottleneck độc lập. |
| Serverless | Là kiểu triển khai web phù hợp lưu lượng biến động; timeout, pool và tác vụ dài phải có thiết kế | Web stateless; job bền nằm ngoài request, worker tùy tải. |

**Context**.
```mermaid
flowchart LR
  L[Guest và Learner] --> S[TOEIC Reading]
  A[Administrator] --> S
  S --> I[Identity và email provider]
  S --> M[Object storage]
```
**Containers**.
```mermaid
flowchart LR
  B[Browser + IndexedDB] --> W[Next.js UI và REST BFF]
  W --> A[Supabase Auth]
  W --> D[(PostgreSQL)]
  W --> S[Private Storage]
  J[Scheduled worker hoặc Node runner] --> D
  J --> S
```
**Components**.
```mermaid
flowchart TD
  R[Route / page] --> P[Request actor + validation]
  P --> U[Application use cases]
  U --> D[Domain mode policy / lifecycle / scoring]
  U --> Q[Repository ports]
  Q --> T[PostgreSQL transaction adapter]
  U --> I[Auth / Storage / Queue adapters]
```
**Deployment**.
```mermaid
flowchart LR
  U[Browser] --> H[Vercel Node / portable Node host]
  H --> P[Pooler near DB]
  P --> D[(Supabase PostgreSQL)]
  H --> S[Supabase Auth + Storage]
  C[Authenticated schedule / worker] --> P
  C --> S
```
**Luồng dữ liệu**.
```mermaid
flowchart LR
  F[Excel / JSON] --> Q[Quarantine / normalize]
  Q --> V[Validate + preview]
  V --> D[Draft]
  D --> P[Published snapshot]
  P --> E[Session ghim version và danh sách câu]
  E --> A[Revisioned answers]
  A --> X[Locked submission]
  X --> R[Result snapshot]
  R --> Y[Review / History / Analytics]
```

Presentation chỉ dùng projection an toàn và trạng thái UI. Application xác thực actor, điều phối transaction và kiểm phân quyền use case. Domain giữ mode, validation theo Part, scoring và lifecycle thuần. Data Access thực thi truy vấn tham số hóa và SQL constraints. Infrastructure quản lý kết nối, Auth, Storage, clock, job runner và telemetry. Không xây lớp trung gian nếu một hàm domain hoặc repository theo feature là đủ. Sơ đồ phụ thuộc module thứ sáu ở [04](04_MODULE_DEPENDENCY_MAP.md).

## CR09 — Smart Dictionary extension (2026-12-12)

The existing React/Next.js/PostgreSQL stack now includes a reusable selection popup and personal vocabulary module under `src/features/dictionary`. It reuses content projections, personal identity, CSRF and provider configuration. Dictionary prompts and three caches are separate from answer-bearing explanations. Nine additive RLS tables preserve existing exam/history/imported vocabulary data. Practice, Wrong Answer Practice and completed Review expose lookup; unexpired serious Mock disables assistance through API/SQL guards, including another library tab. The vocabulary dashboard keeps legacy entries alongside arbitrary personal saves, collections and persisted flashcard progress.

[Actual architecture, flow and limitations](../../research/CR09-smart-dictionary/06_SYSTEM_ARCHITECTURE.md) · [API contract](10_API_SPECIFICATION.md) · [Validation evidence](../../research/CR09-smart-dictionary/09_TEST_REPORT.md). No offline dataset, trusted new IPA/CEFR source or Listening scope is added.

## CR10 — Reading parity (2026-12-13)

The same Reading engine now presents Part6/7 groups together with per-question or sequential group checks. Display numbering is mapped to101–200 without changing source ordinals, manifests, scoring or persistence. Practice feedback remains acknowledged and immutable; Mock assistance is guarded across learner and author HTTP projections.

Device-local study notes and anchored highlights/underlines live separately from versioned content and server notebooks. AI keeps the existing provider/cache architecture, adds a fresh-generation completeness gate, and passes verified table-cell evidence anchors to the structured renderer. Existing valid legacy cache content stays reusable.

Content corrections still use backup, restored-copy validation and versioned Admin publication. Test acceptance isolates a frozen compiled app from the shared `.next` directory; it uses a separate native PostgreSQL database and mock providers, checking source/artifact/baseline hashes across both final rounds. No stack change or database migration is required. [Implementation and current acceptance](../implementation/CR10_FEATURE_PARITY_REPORT.md).
