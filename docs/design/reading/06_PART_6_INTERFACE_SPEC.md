# 06 — Part 6 · Text Completion

Văn bản bên trái trên desktop, câu bên phải, cả hai có vùng cuộn riêng. Mobile xếp passage trước, câu hỏi sau, có nút đi đến và quay về đoạn văn. Vị trí 131–146 theo blueprint. Fixture dùng một nhóm bốn câu 131–134, có điền từ, cụm từ và câu hoàn chỉnh.

Marker trong dữ liệu mang số câu, ví dụ [[132]]. Renderer chỉ nhấn marker tương ứng câu đang xem bằng màu nền và viền, không tiết lộ lựa chọn đúng. Đổi câu trong cùng nhóm giữ vị trí cuộn của panel desktop. Review điền đáp án vào marker, nhấn vị trí liên quan, hiện giải thích theo ngữ cảnh và bản dịch khi có.

Admin nhập chung một passage cho các câu có cùng mã nhóm. Validation kiểm 1 văn bản, 4 câu và marker tương ứng để tránh orphan. [Ảnh Part 6](../../../design/reading-screenshots/05-exam-part6-laptop.png).
