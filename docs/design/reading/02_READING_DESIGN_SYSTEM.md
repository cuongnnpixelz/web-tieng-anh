# 02 — Reading Design System

CR-05 dùng token ngữ nghĩa của [Reading](../../../design/tokens/reading.css) và các quy tắc bố cục ứng dụng trong [workspace.css](../../../src/app/workspace.css). Giao diện tự theo chế độ sáng/tối của hệ điều hành.

| Thành phần | Quy tắc |
| --- | --- |
| Màu | Bản sáng dùng xanh lá #146653 cho hành động, chữ #182B3F, nền #F2F5F8 và giấy đọc #FAF9F4. Bản tối dùng xanh bạc hà #85DFBA cho hành động và nền xanh đen #121E2B. |
| Trạng thái | Thành công, cảnh báo, sai và đang chọn dùng token riêng. Số câu và đáp án đi kèm nhãn, ký hiệu, chữ hoặc trạng thái truy cập. Dẫn chứng dùng hổ phách với chữ tối. |
| Chữ | Segoe UI/system cho giao diện và tiếng Việt. Georgia cho đoạn văn và câu hỏi tiếng Anh. Đồng hồ dùng Cascadia Mono hoặc Consolas. Cỡ chữ đọc tăng khoảng 18% qua bộ chọn. |
| Nhịp | Đơn vị cơ sở 4 px, khoảng cách thường dùng 8–24 px. Bo góc 8/12/16 px. Shadow dành cho bề mặt nổi. |
| Nút / input / tab | Nút chính nổi bật. Nhãn đi cùng điều khiển. Outline bàn phím rõ. Nhóm chế độ dùng tab có phím mũi tên, Home và End. |
| Điều hướng | Header có điểm đang chọn, bộ lọc Part và link nhanh từng đề. Danh sách câu là sidebar ở desktop, hoặc hộp thoại có thể đóng bằng Escape. |
| Card / table / modal | Thẻ có viền mỏng và thứ tự đọc nhất quán. Bảng dài có vùng cuộn ngang riêng. Hộp thoại dùng native dialog với focus, Escape và trả focus. |
| Icon | Hệ nét đồng nhất trong [WorkspaceIcon](../../../src/components/workspace-icon.tsx). Icon trang trí ẩn khỏi trình đọc màn hình. |
| Passage và câu hỏi | Panel cuộn độc lập ở desktop/laptop và tablet từ 701 px trong phòng thi. Mobile xếp dọc và có link giữa hai vùng. Desktop có preset passage rộng và chế độ tập trung. |
