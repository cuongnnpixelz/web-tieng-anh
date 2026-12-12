# CR-07 — Kiểm thử

Bộ kiểm thử dùng dữ liệu DEMO và PostgreSQL loopback tách riêng. Mock được bật bằng môi trường thử. Mọi lần xác minh tài liệu provider chỉ đọc tài liệu công khai.

- Unit bao phủ JSON lỗi, cache key theo phiên bản và nội dung, giới hạn ngân sách, quota, thứ tự phương án, mâu thuẫn đáp án và offset NFC.
- Playwright có ca Practice trước Kiểm tra, lời giải biên soạn, hai yêu cầu đồng thời, reload, tạo hàng đợi, duyệt và làm lại. Ca kiểm thử cũng xác nhận Mock đang làm chưa có quyền Review AI.
- Typecheck, ESLint, production build và quét 22 client asset đã chạy và đạt.
- Vitest đạt **72/72** ca, gồm integration PostgreSQL native, HTTP và benchmark nhập nội dung.
- Playwright đạt **12 ca riêng biệt** trên bản build cuối qua hai lượt. Lượt hồi quy đầu đạt 10 ca. Ca Full 78/17/5 chạm giới hạn số phiên mới của actor DEMO trong lượt gộp và đạt khi chạy riêng. Ca quota bổ sung xác nhận người học tiếp tục chọn đáp án và nộp bài sau lỗi AI. Lượt này bỏ qua benchmark chấm 30 lượt Full.
- Đợt đánh giá 20 câu với API thật chưa được chạy.

Ảnh Playwright lưu tại [artifacts/CR07](../../artifacts/CR07/).
