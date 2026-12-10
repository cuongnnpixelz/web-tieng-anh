# 05 — Cấu trúc project đề xuất cho 06R

```text
src/
  app/                         pages, layouts, api/v1 route handlers
  features/
    shell/ identity/ profile/ dashboard/ library/
    reading/ configuration/ exam/ timer/ sessions/
    submission/ scoring/ review/ history/ analytics/
    wrong-answers/ vocabulary/ reports/
    admin/ content/ imports/ validation/ media/
  shared/
    ui/ tokens/ contracts/ utilities/
  server/
    db/ auth/ storage/ jobs/ observability/
database/                      DDL, migrations khi được mở, seed scripts
contracts/                     OpenAPI và import schema thiết kế
templates/                     dữ liệu DEMO hợp lệ theo schema
tests/
  unit/ integration/ contract/ database/ e2e/ accessibility/ performance/
```

Mỗi feature giữ `domain.ts` nếu có behavior thuần, `application/` cho use case, `server/` cho persistence và `ui/` cho trình bày. Không sinh thư mục con rỗng. Pages và routes là adapter mỏng. Shared types là DTO công khai và primitive chung, các loại chứa answer key ở server-only. Cấm re-export server entry từ barrel dùng ở client; dùng import boundary/linters ở 06R. Đặt tên thư mục và route kebab-case, operation/camelCase, bảng snake_case, DTO PascalCase. ID công khai UUID; identifier trong import là string cục bộ phạm vi gói, map sang UUID ở transaction. Tech stack và toolchain chờ ADR-001.
