# CR-07 — Chi phí và ngân sách

Ngân sách mặc định là 0 USD. Provider cần được bật riêng. Tài khoản trả phí cần ngân sách dương và cả hai đơn giá trước khi backend cho phép gửi nội dung. Không có đường chuyển provider tự động. Hàng đợi tạm dừng khi request thất bại, gồm cả quota và ngân sách.

Mức dự phòng mỗi yêu cầu dùng số byte UTF-8 của prompt cộng phần dự phòng giao thức, trần token đầu ra và số token suy luận bổ sung theo cấu hình provider. Claim tính tổng chi phí tháng và số tiền các yêu cầu đang giữ trước khi gửi. Khi provider trả token, backend tính ước lượng theo đơn giá cấu hình. Token cache được ghi riêng. Ước lượng dùng giá đầu vào đầy đủ để tránh giả định chiết khấu. Cột chi phí thực tế để trống khi API chỉ trả usage.

Studio tổng hợp theo ngày và tháng theo Asia/Ho_Chi_Minh. Số liệu gồm provider/model, token vào/ra/cache, hit, miss, lỗi, số lần thử lại và chi phí ước tính.

Mock gửi 0 yêu cầu tới provider và chi phí bên ngoài bằng 0. Mẫu 10 câu Part 5, 4 câu Part 6 cùng nhóm và 6 câu Part 7 chờ môi trường có API key, quyền xử lý nội dung và ngân sách đã xác nhận. Chất lượng, độ trễ và chi phí thực tế của ba provider chưa được đo.

Giá và các model được hỗ trợ thay đổi theo nhà cung cấp. [Groq models và giá](https://console.groq.com/docs/models) · [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing) · [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing)
