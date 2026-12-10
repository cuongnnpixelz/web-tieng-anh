# TASK 09R–10R — Kiểm thử, bảo mật và hiệu năng

## Nghiệm thu kỹ thuật

| Phạm vi | Kết quả |
| --- | --- |
| Next.js | Production build, typecheck và lint đạt. Kiểm Prettier trên các tệp sửa đạt. Fixture JSON Full Reading có sẵn vẫn dùng định dạng một dòng và được báo trong lượt Prettier toàn repo. |
| Vitest | 50 ca đạt, gồm unit, PostgreSQL 17.7 native và API HTTP thật. Chạy toàn bộ migration trên database mới. Hai migration 09R–10R cũng áp dụng trên bản sao riêng của database DEMO đã có dữ liệu 08R. |
| Chromium | 8 ca Reading Guest/PostgreSQL và 2 smoke test đạt. Ca hồi quy cố ý trì hoãn việc cấp quyền ghi khi tải lại trang và xác nhận vị trí vừa chuyển vẫn được lưu sau khi nhận lease. |
| Full Reading DEMO | 78 đúng, 17 sai, 5 bỏ trống, accuracy 78%. Phân bổ đúng theo Part 5/6/7 là 30/16/32. Kiểm cả lượt 100 câu bỏ trống và quy đổi DEMO đã duyệt, ghim version và giữ điểm sau khi retire. |
| Practice và Mini | Practice 20 câu cho 15 đúng, 3 sai, 2 bỏ trống, accuracy 75%. Kiểm 20/20, 0/20, Practice một/nhiều Part và mẫu số Mini từ preset. Tất cả dùng điểm thô. |
| Transaction và worker | Kiểm nộp chồng lên batch, nộp trùng, nhiều claim, timeout, late write, worker tiếp quản lease hết hạn, rollback kết quả khi cưỡng bức lỗi và khôi phục cùng submission. Lượt Full Reading đã đóng context được worker khóa/chấm. Runner `--once` xử lý một lượt Full Reading quá hạn với 100 câu bỏ trống, thời lượng 4.500.000 ms. |
| Data-driven | Gói DEMO mới đi qua Import → Validate → Publish bằng use case production, sau đó qua Library → Exam → Submit → Score → Review trên Chromium. Kiểm Part 5/lời giải, Part 6/chỗ trống, Part 7 đơn/kép/ba văn bản, bảng, bản dịch DB, dẫn chứng nhiều văn bản, lọc sai, làm lại và mobile 360 px. |
| Versioning và ôn tập | Sau publish v2, Review v1 vẫn đọc key/lời giải cũ. Sai được ghi đúng một lần cho tài khoản, câu trống giữ trạng thái riêng. SQL tạo lượt luyện sai mới đúng manifest và giữ kết quả gốc. |

## Bảo mật

- API của chủ khác và Review trước khi chấm trả 404. Kiểm response kết quả, giải thích và trạng thái, HTML, RSC của phòng thi/Review trước nộp, localStorage, sessionStorage và IndexedDB. Kiểm 20 client asset với dấu nhận diện cấu hình và truy vấn chỉ dùng phía máy chủ.
- PostgreSQL từ chối đọc key trực tiếp bằng app/worker role, sửa điểm bằng app role và gọi claim worker từ app role. CSRF và validation chặn request thiếu xác thực và payload tự gửi điểm. Các câu đến sau deadline bị từ chối, snapshot giữ phần đã xác nhận.
- Dẫn chứng render thành text và thẻ `mark` từ khoảng code point sau NFC. Unit test kiểm ký tự nhiều code unit, các khoảng chồng nhau, sai version, sai block và vượt biên. Bản dịch và lời giải đi qua renderer escape text.

## Hiệu năng Full Reading

Windows, Chromium, Next production build và PostgreSQL 17.7 loopback. Vòng đo HTTP dùng fixture 100 câu và 95 câu đã xác nhận, 30 lượt tuần tự, kết nối warm. Hai số Review UI đo 30 thao tác trên một nhóm DEMO đã nạp ở 1280×800. Những số này phản ánh máy thử local và dữ liệu DEMO.

| Phép đo | Giá trị |
| --- | ---: |
| HTTP nộp → Completed p95 | 21 ms |
| HTTP đọc kết quả p95 | 10 ms |
| HTTP tải một nhóm Review p95 | 15 ms |
| Nhóm Review Full Reading lớn nhất trong mẫu, gzip | 569 byte |
| Chromium xác nhận nộp → kết quả hiển thị | 918 ms, một lượt |
| Chuyển câu trong cùng nhóm Review đã nạp, p95 | 18 ms |
| Nhảy và focus dẫn chứng, p95 | 0,2 ms |

Ngân sách 05R cho nộp/chấm online là 3 giây ở p95 và hiển thị kết quả sau chấm trong 1 giây. Dữ liệu local đạt các mốc tương ứng trong phép đo trên. Ca tải đồng thời, cold mạng giới hạn và Safari/iOS thuộc vòng kiểm hạ tầng sau. Câu hỏi/kho dùng truy vấn projection theo manifest. Chấm batch key và kết quả theo session, Review cache cửa sổ nhóm trên trình duyệt.

## Ảnh Chromium

- [Xác nhận nộp](../../artifacts/09R-10R/screenshots/01-confirm-full-desktop.png) · [Kết quả 78/100](../../artifacts/09R-10R/screenshots/02-full-result-desktop.png)
- [Part 5](../../artifacts/09R-10R/screenshots/03-part5-review.png) · [Part 6 đã điền](../../artifacts/09R-10R/screenshots/04-part6-completed-passage.png)
- [Part 7 desktop](../../artifacts/09R-10R/screenshots/05-part7-evidence-desktop.png) · [Part 7 mobile](../../artifacts/09R-10R/screenshots/06-part7-evidence-mobile.png)
- [Kết quả sau timeout có bản nháp chưa xác nhận](../../artifacts/09R-10R/screenshots/07-timeout-with-local-draft.png)

## Điều kiện còn chờ

E2E Learner qua Supabase Auth/Storage **chưa chạy**. Supabase CLI local báo Docker và Podman vắng trên PATH. Suite Auth có thêm ca đăng nhập, submit, mở Review, luyện câu sai và xác minh quyền sau đăng xuất. SQL quyền Learner, việc lưu câu sai và tạo lượt luyện sai đã được kiểm trên PostgreSQL. Nghiệm thu còn chờ bằng chứng Auth Learner với stack local đầy đủ và quyết định của PO cho TASK 11R.
