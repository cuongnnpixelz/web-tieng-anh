# 08 — Báo cáo Kiểm tra Khả năng Truy cập Hai Website Tham khảo

> Thực hiện kiểm tra độc lập trên từng website với phiên trình duyệt **chưa đăng nhập (unauthenticated)**, tuân thủ nghiêm ngặt nguyên tắc không vượt rào xác thực, không giải CAPTCHA, không trích xuất dữ liệu đề thi.

---

## 1. Bảng so sánh nhanh ranh giới truy cập

| Câu hỏi kiểm chứng | A. Đậu English (`dauenglish.com/mock-test`) | B. ByeTOEIC (`byetoeic.com/mock-test`) |
| :--- | :--- | :--- |
| **1. Có truy cập được công khai không?** | **CÓ** (`HTTP 200`, không gặp CAPTCHA hay chặn IP). | **CÓ** (`HTTP 200`, không gặp CAPTCHA; có 1 popup khuyến mãi đóng được bình thường). |
| **2. Có yêu cầu đăng nhập ngay khi vào `/mock-test` không?** | **KHÔNG** — xem tự do danh sách đề. | **KHÔNG** — xem tự do danh sách đề. |
| **3. Có thể xem kho đề công khai không?** | **CÓ** — hiển thị tab `Nghe Đọc`, `Nói Viết`, `Tiến độ`; dưới `Nghe Đọc` có 6 bộ đề × 10 đề (`Pass TOEIC 1–2`, `Max TOEIC 1–2`, `Crack TOEIC 1–2`), kèm độ khó (`Vừa`/`Khó`), trạng thái và nhãn `PRO` trên một số đề. | **CÓ** — hiển thị tổng `115 đề thi` chia theo 13 nhóm bộ lọc (`Kiểm tra năng lực đầu vào`, `Collection 1–2`, `2026`, `YBM 2025`, `2019–2024`, `Hacker 2–3`), mỗi thẻ hiện `200 câu`, `120 phút`, `Chưa luyện tập`. |
| **4. Có thể mở trang chi tiết đề không?** | **CÓ** — ví dụ `/de-thi-thu/max-toeic-1-test-1` mở công khai, hiển thị nhãn `Miễn phí`, `200 câu`, `120 phút (45 / 75 phút)`, 2 nút chế độ thi và bảng **Cấu trúc đề 7 Part**. | **CÓ** — ví dụ `/mock-test/5459ecfe-21f8-4ae3-9bc5-6252390b45e6` mở công khai, hiển thị `200 câu`, `120 phút`, 5 dòng **Hướng dẫn làm bài**, và mở được cả hộp thoại **Chọn chế độ** (`Luyện thi` / `Luyện tập` chọn từng Part 1–7). |
| **5. Có thể vào giao diện làm bài (phòng thi) khi chưa đăng nhập không?** | **KHÔNG** — ngay cả với đề `Miễn phí`, bấm *"Thi thử"* hoặc *"Luyện tập từng phần"* sẽ bật hộp thoại **"Lưu tiến độ học tập"** yêu cầu **Đăng nhập** hoặc **Đăng ký tài khoản mới**. Đã dừng đúng quy định. | **KHÔNG** — khi mở modal *"Chọn chế độ"* ở trạng thái chưa đăng nhập, lệnh `POST /rest/v1/rpc/mock_test_structure` trả về **`HTTP 401`**, khiến nút **"Bắt đầu"** bị vô hiệu hóa (`disabled`). Đã dừng đúng quy định. |
| **6. Có lỗi Frontend nào quan sát được không?** | **Không có lỗi runtime/HTTP**. Chỉ có 1 warning nhẹ về thẻ `<meta name="apple-mobile-web-app-capable">` deprecated và 2 chi tiết UI nhỏ (chuyển trang SPA thoáng chồng lớp ngắn; hàng pill bộ đề bị cắt mép phải trong vùng cuộn ngang). | **Có lỗi HTTP & UX rõ rệt khi chưa đăng nhập**: (1) Console báo 3 lỗi `HTTP 401` (`get_my_plan`, `arena_list_modes`) ngay khi mở trang; (2) Khi `mock_test_structure` lỗi `401` trong modal *"Chọn chế độ"*, tab *"Luyện thi"* báo *"Không tải được cấu trúc đề. Hãy thử lại."* còn tab *"Luyện tập"* giữ nút *"Bắt đầu"* xám mờ không giải thích lý do cần đăng nhập; (3) DevTools báo ảnh lazy-load thiếu kích thước tường minh (`CLS = 0.03`). |
| **7. Công cụ tương tác hoạt động tốt?** | **Browser Agent, Playwright MCP, Chrome DevTools MCP, REA** đều tương tác/quan sát tốt; **Webanalyze** hoạt động ở tầng HTTP header. | **Browser Agent, Playwright MCP, Chrome DevTools MCP, REA** đều tương tác/quan sát tốt; **Webanalyze** hoạt động ở tầng HTTP header. |

---

## 2. Ý nghĩa quan trọng đối với `TASK 02` & `TASK 03` (Cần Product Owner lưu ý)

1. **Phạm vi khảo sát không cần đăng nhập** (thực hiện được ngay 100%):
   - Subtask `.01` (Kho đề thi), `.02` (Lựa chọn chế độ luyện đề — toàn bộ trang chi tiết đề Đậu English và modal Chọn chế độ của ByeTOEIC), `.10` (Responsive & Hiệu năng trang công khai), `.11` (Tổng hợp kỹ thuật frontend/API công khai).
2. **Phạm vi nằm sau ranh giới đăng nhập** (Subtask `.03` Listening, `.04` Reading, `.05` Audio Engine, `.06` Đồng hồ & Auto-save, `.07` Nộp bài & Chấm điểm, `.08` Chữa đề, `.09` Lịch sử & Thống kê):
   - Cả hai website đều **bắt buộc đăng nhập tài khoản người dùng** để mở phòng làm bài (và một số đề trên Đậu English gắn nhãn `PRO`).
   - Theo đúng chỉ thị mục VI.B (*"Nếu yêu cầu đăng nhập, dừng tại bước đó và thông báo để người dùng đăng nhập thủ công. Không vượt qua cơ chế xác thực hoặc giới hạn quyền truy cập"*), trước hoặc trong khi thực hiện `TASK 02` và `TASK 03`, **Product Owner cần đăng nhập thủ công** trên trình duyệt Antigravity (với tài khoản miễn phí hợp lệ của chính PO) nếu muốn khảo sát trực tiếp bên trong phòng làm bài và màn hình chữa đề.
3. **Bài học UX đầu tiên rút ra ngay cho sản phẩm của chúng ta**:
   - Đậu English xử lý cổng đăng nhập rõ ràng (hiện hộp thoại *"Lưu tiến độ học tập"* mời đăng nhập ngay khi bấm làm bài), trong khi ByeTOEIC để API trả `401` và báo lỗi *"Không tải được cấu trúc đề"* gây hiểu lầm là hệ thống bị hỏng. Đây là bằng chứng thực tế rất giá trị cho thiết kế User Flow ở `TASK 05/06`.
