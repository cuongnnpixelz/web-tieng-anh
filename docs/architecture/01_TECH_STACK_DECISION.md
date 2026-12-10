# 01 — Tech Stack Decision

**05R · 2026-12-09 · Đề xuất chờ PO duyệt.** Gateway 06R chưa mở. Căn cứ gồm PRD CR-02, [bàn giao prototype](../design/reading/11_DEVELOPMENT_HANDOFF.md), ràng buộc 50 USD/tháng chưa tính tên miền và các giới hạn tải ở [18](18_DEPLOYMENT_AND_COST.md).

| Tiêu chí                                    | Trọng số | A · Next.js/Supabase | B · Vite/NestJS/PG | C · Nuxt/Supabase |
| ------------------------------------------- | -------: | -------------------: | -----------------: | ----------------: |
| Phát triển, bảo trì và bàn giao từng module |      25% |                    5 |                  3 |                 4 |
| Bảo mật, auth, timer, session               |      25% |                    4 |                  5 |                 4 |
| Hiệu năng giao diện Reading và SEO kho      |      15% |                    5 |                  3 |                 5 |
| PostgreSQL, import và media                 |      15% |                    4 |                  5 |                 4 |
| Chi phí và độ phức tạp vận hành             |      15% |                    4 |                  3 |                 4 |
| Mở rộng Listening và chuyển host            |       5% |                    4 |                  5 |                 4 |
| **Tổng có trọng số /5**                     | **100%** |             **4,40** |           **3,90** |          **4,15** |

Chấm 1 là cần nhiều công việc ghép nối, 3 đáp ứng sau cấu hình, 5 phù hợp trực tiếp. Đây là đánh giá kiến trúc, chưa đo benchmark. A dùng route handlers Node và một origin cho SSR kho đề, form Admin, cookie và BFF; câu hỏi đã tải vẫn do client điều hướng. C có SSR/Nitro và mức vận hành tương tự, nhưng A tận dụng hệ sinh thái React/Radix và đường bàn giao TypeScript/React đã định hướng. Lợi thế của A trước C phụ thuộc năng lực đội, chưa có ứng dụng production React hay Vue để hưởng tái sử dụng. B có worker/queue thuận tiện, nhưng tăng dự án triển khai, quy trình cấu hình xác thực/API và việc dựng SEO. Cả ba có thể dùng PostgreSQL, quyền theo chủ sở hữu, khóa giao dịch và object storage. Timer chính xác và không nộp trùng phụ thuộc hợp đồng DB, không phụ thuộc frontend.

**Khuyến nghị A.** Next.js App Router Node runtime + TypeScript strict; Supabase Auth, PostgreSQL và Storage; Vercel Pro cho web tham chiếu. Xuất bản/ghi đáp án qua transaction PostgreSQL bằng kết nối pool có role chuyên biệt. Lưu job bền trước khi trả response. Chạy import nặng trong worker Node riêng khi vượt giới hạn, giữ đường chạy Node/Docker thay Vercel ở [18](18_DEPLOYMENT_AND_COST.md). Dùng token CSS từ 04R; thư viện editor và import chỉ thêm sau spike.

**Mốc phiên bản quan sát 09/12/2026, không phải lockfile.** [Next.js v16.5.0](https://github.com/vercel/next.js/releases/tag/v16.5.0), [Vite v8.4.2](https://github.com/vitejs/vite/releases/tag/v8.4.2), [NestJS v12.6.3](https://github.com/nestjs/nest/releases/tag/v12.6.3), [Nuxt v4.7.1](https://github.com/nuxt/nuxt/releases/tag/v4.7.1). Supabase hosted là dịch vụ, không đồng nhất phiên bản dự án với tag [supabase v1.26.08](https://github.com/supabase/supabase/releases/tag/v1.26.08). DDL yêu cầu PostgreSQL 15+ vì dùng NULLS NOT DISTINCT. 06R chốt bản vá được hỗ trợ và kiểm peer dependencies, Node LTS trên host, TypeScript, driver pool và PostgreSQL thực của project trước pin. [Next.js installation](https://nextjs.org/docs/app/getting-started/installation) · [Nuxt installation](https://nuxt.com/docs/4.x/getting-started/installation) · [Supabase PostgreSQL upgrades](https://supabase.com/docs/guides/platform/upgrading).

Runtime đối chiếu manifest gắn tag: A Node ≥20.9 và React peer ^18.2 hoặc ^19; B Vite Node ^20.19 hoặc ≥22.12, Nest Node ≥20; C Nuxt Node ^22.22.3 hoặc ^24.15 hoặc ≥26. Đề xuất Node 24 LTS **≥24.15** làm miền chung cho spike, nhưng xác nhận version LTS và host trước khi pin 06R. [Next manifest](https://github.com/vercel/next.js/blob/v16.5.0/packages/next/package.json) · [Vite manifest](https://github.com/vitejs/vite/blob/v8.4.2/packages/vite/package.json) · [Nest manifest](https://github.com/nestjs/nest/blob/v12.6.3/package.json) · [Nuxt manifest](https://github.com/nuxt/nuxt/blob/v4.7.1/packages/nuxt/package.json).
