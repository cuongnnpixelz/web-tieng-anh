# 04 — Sitemap và User Flow

Inventory TASK 03 là danh mục sản phẩm. Prototype bao phủ đường chính và các điểm vào bên dưới; Auth, quản lý tài khoản thật và các thao tác vận hành bổ sung thuộc triển khai theo PRD.

| Nhóm | Tuyến prototype | Inventory |
| --- | --- | --- |
| Public | Home → Kho đề → Chi tiết → Cấu hình | PUB-01, PUB-05/06, LR-02 |
| Learner | Phòng thi → Kết quả → Chữa đề; lịch sử, thống kê, tổng quan tài khoản, sổ câu sai và sổ từ vựng | LR-01/03–10 |
| Admin DEMO | Dashboard → Test Editor → Question/Passage Editor → Validation → Preview; Import Center | AD-01/02–05/07–08 |
| Điểm rơi | Kho trống, tải/lỗi, 404, chưa có attempt, lỗi nộp và trạng thái enrichment thiếu | FR-01/04/11/13/17 |

```mermaid
flowchart LR
  H[Home hoặc hồ sơ] --> L[Kho Reading]
  L --> D[Chi tiết đề]
  D --> C{Full / Practice / Mini}
  C -->|Thiếu Part| C
  C --> E[Phòng thi Part 5–7]
  E -->|Thoát và quay lại| E
  E -->|Tự nộp hoặc xác nhận| S[Nộp và khóa]
  S -->|Lỗi gửi| S
  S --> R[Kết quả thô]
  R --> V[Review và dẫn chứng]
  V --> N[Sổ ôn và báo lỗi]
  R --> Y[Lịch sử và Analytics]
  R -->|Có câu sai| E
```

```mermaid
flowchart LR
  A[Quản trị DEMO] --> D[Soạn bản nháp]
  A --> I[Chọn gói và ánh xạ]
  I --> X{Dry-run}
  X -->|Lỗi chặn| I
  X -->|Hợp lệ hoặc cảnh báo| P[Xem trước gói]
  P --> D
  D --> V{Validation}
  V -->|Lỗi chặn| D
  V -->|Ready đúng revision| W[Preview và xuất bản mô phỏng]
  W --> L[Kho đề Reading]
```
