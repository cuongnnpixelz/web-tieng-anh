# CR-07 — AI Explanation Engine

## Cập nhật 12/12/2026 — Tự tạo sau Kiểm tra

Theo lựa chọn của PO, Practice Part 5–7 tự yêu cầu lời giải AI sau khi máy chủ xác nhận Kiểm tra, nếu câu chưa có lời giải biên soạn hoặc AI đã lưu. Kết quả đúng/sai hiện trước và độc lập với yêu cầu AI. Bản hợp lệ hiển thị ngay khi `AI_AUTO_APPROVE=1` (đã được cấu hình trên local); bản có vấn đề vẫn giữ trong Studio để rà soát.

Client đọc cache trước, chỉ tự tạo ở trạng thái `missing`, theo dõi tác vụ đang chạy và dùng lại kết quả khi quay lại câu. Lỗi tải/tạo hiển thị thông báo và nút thử lại, không tự lặp gọi provider. Hủy hiển thị kết quả cũ khi chuyển câu; việc tạo đã gửi vẫn có thể hoàn thành và được lưu phía server. Review giữ thao tác gọi AI thủ công. Nhãn kết quả là “Lời giải AI”, không hàm ý đã được con người duyệt.

Kiểm chứng: TypeScript đạt; bộ Vitest đạt 59 ca, 15 ca cần môi trường tích hợp bị bỏ qua. Chromium chạy component thật với API giả lập, trong React StrictMode: 10 kịch bản gồm tự tạo với ba vị trí đại diện, tải lại không tạo trùng, cache, official, quota/thử lại, needs_review, chạy nền/poll, lỗi poll và Review thủ công. Đã cập nhật các ca Playwright CR-07 theo trigger mới; chưa chạy lại toàn bộ native database E2E. Không gọi provider thật trong đợt kiểm thử này.

Production build, ESLint cho component AI và kiểm tra client bundle đạt. Đã khởi động lại website/worker qua launcher hiện có; website báo sẵn sàng tại `http://127.0.0.1:3000`.

Giới hạn nội dung giữ nguyên: adapter hiện dùng văn bản và metadata ảnh; đoạn chỉ có ảnh scan chưa có đủ văn bản không được xem là đã hỗ trợ giải bằng hình ảnh. Không tự chuyển ảnh hoặc tạo trước lời giải hàng loạt trong thay đổi này.

Practice chỉ mở tính năng AI sau **Kiểm tra**. Full và Mini mở trong Review sau khi máy chủ hoàn tất chấm điểm. Điểm và đáp án gốc vẫn do Reading Engine quyết định. API kiểm tra điều kiện này từ dữ liệu phiên đã lưu trước khi truy cập cache hoặc provider.

Trang **Studio lời giải AI** trong Quản lý ngân hàng đề hỗ trợ chọn đề, Part, câu, provider, model, nội dung bổ sung, xem trước, sửa JSON và duyệt. Review có thao tác xác nhận để tạo hàng đợi câu sai hoặc cả đề. Studio xử lý hàng đợi từng câu khi trang đang mở. Có thể đóng trang rồi mở lại để tiếp tục từ vị trí đã lưu.

## Cấu hình localhost

1. Áp dụng migration CR-07 sau CR-06.2.
2. Kiểm thử không gọi mạng với `AI_EXPLANATION_MOCK=1` và `AI_DEFAULT_PROVIDER=mock`.
3. Khi đã có quyền gửi tài liệu, bật `AI_ALLOW_CONTENT=1` và đặt biến `AI_<PROVIDER>_ENABLED=1`. Nhập API key và model vào môi trường server theo mẫu `.env.example`. Các ID bổ sung có thể được cấp qua `AI_<PROVIDER>_MODELS`.
4. Chỉ đánh dấu `FREE_PLAN=1` cho tài khoản có hạn mức miễn phí và không thể bị tính phí vượt hạn mức. Với tài khoản có tính phí, cấu hình giá theo triệu token và ngân sách tháng bằng USD. Đặt giá đủ bảo thủ cho mọi model trong danh sách được phép.
5. Khởi động lại ứng dụng khi đổi môi trường. Mở Studio và bấm **Kiểm tra kết nối**. Bước này chỉ kiểm kê model bằng API chính thức.

Groq là provider mặc định khi được cấu hình. DeepSeek và Gemini có cấu hình riêng. Các ID model lấy từ môi trường và chỉ được gửi tới host cố định. Đã đối chiếu danh sách model và chế độ JSON của từng provider. [Groq models](https://console.groq.com/docs/models) · [Groq structured outputs](https://console.groq.com/docs/structured-outputs) · [DeepSeek models and pricing](https://api-docs.deepseek.com/quick_start/pricing) · [DeepSeek JSON mode](https://api-docs.deepseek.com/guides/json_mode) · [Gemini models](https://ai.google.dev/gemini-api/docs/models) · [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output)

Chỉ truyền cấu trúc của ảnh có trong block, gồm metadata và văn bản thay thế. Ảnh gốc và tệp đính kèm cần quy trình đa phương thức riêng nếu câu hỏi phụ thuộc nội dung chỉ có trong ảnh.
