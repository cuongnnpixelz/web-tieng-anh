# 11 — Test Engine

Controller ghép Mode Policy, Question Provider, Renderer, Answer/Flag/Navigation Managers, Session Manager, Timer và Submission Manager. Một màn hình 04R dùng dispatcher theo `part` và nhóm. Không có ba engine riêng. Question Provider đọc projection server theo subject/session/version; trước hết lấy manifest vị trí và nhóm, sau đó tải nhóm hiện tại và tối đa hai nhóm kề. Không điều hướng ngoài manifest.

| Mode | Request và luật |
| --- | --- |
| Full Reading | `testId/versionId/mode` của bản full_reading Published; snapshot đúng 100 câu và deadline 75 phút, không tạm nghỉ. |
| Practice | Thêm `partNumbers` gồm 1–3 Part 5–7 không lặp, `durationMinutes` null hoặc 1–120 theo mặc định đề xuất. Server chọn trọn từng Part và nhóm. Untimed pause/resume; timed hết hạn tự khóa. |
| Mini Reading | Thêm đúng `presetId` của version; lấy thời lượng 1–75 và danh sách nhóm nguyên từ preset. |
| Wrong Retry | Chỉ Learner, sourceResult của mình và chọn subset `questionIds` từ sổ sai đã cấp quyền, dùng v gốc với passage ngữ cảnh. Untimed; câu cùng nhóm có thể chọn subset riêng vì đây là retry. |

Xác thực case fields theo mode, từ chối tổ hợp chéo, trùng ID và version mismatch. Section/Part là dữ liệu chiến lược renderer, không giả lập audio. DOM cập nhật vùng câu đang chọn, giãn/thu gọn palette không gọi server. Điều hướng, cờ và đáp án vào local draft rồi sync batch theo [12](12_TIMER_AND_SESSION_DESIGN.md). Preview câu hỏi dùng public renderer nhưng Admin không tạo lượt thật. Nộp tay hiển thị số chưa trả lời; trạng thái locked chỉ đọc.
