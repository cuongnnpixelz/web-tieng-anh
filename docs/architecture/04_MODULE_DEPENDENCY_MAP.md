# 04 — Module Dependency Map

```mermaid
flowchart LR
  A[Identity + shell] --> L[Library / Config]
  C[CMS Import Validation Publish] --> L
  L --> E[Session / Runner / Timer]
  E --> S[Submission / Scoring]
  S --> R[Review]
  S --> H[History / Analytics]
  R --> N[Notebook / Reports]
  C --> P[Content version ports]
  E --> P
  S --> P
  R --> P
```

M01–M03/M24 cấp shell và actor guard, không tự biết schema đáp án. M05/M06 đọc projection Published từ M18–M22 và tạo session qua M10. M07/M09 gọi application session dùng cùng version và deadline, không đọc bảng key. M11 sở hữu lock/result, đọc key qua server port. M12 đọc result và Review DTO; listener/use case M13/M14/M23 thao tác bằng result owner và ID nguồn. M04/M15/M16 đọc projection kết quả, không gọi renderer. M08 thuộc Phase 2. M00 và repository ports định nghĩa hợp đồng phục vụ seed/demo, không cho phép hardcode đề trong runner.

Chiều dependency được kiểm ở 06R bằng boundary rules: module dùng public facade, domain không nhập framework/db, UI không nhập server adapters. CMS và Exam chia sẻ định danh version và chính sách nội dung, mỗi bên có use case riêng. Worker gọi application use case, không gọi route HTTP của UI.
