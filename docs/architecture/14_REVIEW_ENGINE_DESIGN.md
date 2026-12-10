# 14 — Review, lịch sử và học lại

Review provider yêu cầu Completed và result owner (Guest cùng token). Dựng lại passage đã ghim và toàn bộ context của nhóm, trả theo trang trọn nhóm kể cả sau publish v2. Projection Review ghép key, option đã chọn, correct/incorrect/unanswered, option rationale, giải thích, bản dịch optional, vocabulary và evidence. Evidence renderer validate block/offset, tô đúng substring hoặc hiển thị trạng thái thiếu dữ liệu. Câu sai và bỏ trống luôn xem được key hợp lệ từ bản Published; các enrichment thiếu có nhãn riêng.

Question Renderer và Passage Viewer dùng chung thành phần thi/chữa, DTO của Review là hợp đồng riêng. Bài exam không gọi/pretetch Review khi chưa nộp. Learner lưu câu/ghi chú từ theo owner + version + ID; retry dùng session mới từ sổ sai và giữ điểm gốc. Guest chỉ xem kết quả và chữa phiên của mình, không tạo Notebook tài khoản. Báo lỗi gắn actor, result và version/câu; Admin xử lý theo status rõ.

History đọc projection result bằng keyset cursor hoàn thành_desc + ID, bộ lọc mode và thời gian. Analytics tách bốn mode và không cộng series Full Reading ước tính với Practice; lấy đúng/sai/trống Part 5–7, tiến độ ước tính và active duration từ cùng nguồn. Bắt đầu aggregate SQL theo actor/date, chỉ thêm bảng tổng hợp khi số liệu đo yêu cầu.
