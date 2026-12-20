# Đậu English và TOEIC Practice — Chữa lỗi, ôn từ và mở lại câu gốc

Nghiên cứu ngày 20/12/2026 theo [kế hoạch](DAU_ENGLISH_READING_REVIEW_RESEARCH_PLAN.md). Phần local dùng Chrome ở 1366 px và 390 px, máy chủ thử cổng 3160, PostgreSQL DEMO riêng và provider mô phỏng.

## Kết quả đối chiếu

| Ca | Đậu English | TOEIC Practice |
| --- | --- | --- |
| Ghi nguyên nhân khi chữa | **Quan sát trực tiếp:** màn Practice Part 5 có nút **Ghi chú PRO** và công cụ ghi chú riêng. **Tài liệu:** hướng dẫn đề xuất phân loại nguyên nhân, mô tả nút ghi chú theo câu và nơi tập hợp câu có ghi chú. **Chưa xác minh:** nhãn riêng, sửa sau tải lại và lọc theo nguyên nhân trong tài khoản, gồm ca Part 6 bỏ trống và Part 7 sai. Điều khiển cửa sổ Chrome bị ngắt khi thử mở nút. [Hướng dẫn chữa đề](https://dauenglish.com/tai-lieu-toeic/cach-chua-de-toeic) | **DEMO:** Review mở được ca Part 6 bỏ trống và lọc Part 7 sai. Ghi chú tự do ở câu trong Review lưu qua tải lại tại hai kích thước. Sổ câu sai có lọc Part, tình trạng ôn và tần suất, chưa có trường lý do hay bộ lọc lý do. Ghi chú ôn tập trên trình duyệt và ghi chú báo nội dung đề cần sửa phục vụ hai việc khác nhau. [Review](../src/features/reading/review-controller.tsx) · [Bộ lọc Sổ câu sai](../src/features/learning/components.tsx) |
| Lưu từ và mở ngữ cảnh | **Tài liệu:** từ gặp trong bài được đưa vào giỏ theo học phần và có câu ví dụ. **Chưa xác minh:** nút từ flashcard về đúng câu gốc, cách chọn nhiều lần xuất hiện và đường quay lại lượt ôn. [Hướng dẫn học từ vựng](https://dauenglish.com/tai-lieu-toeic/quy-trinh-hoc-tu-vung-toeic) | **DEMO:** từ danh sách Giỏ từ, một lần bấm **Về nguồn đã lưu** mở đúng câu Part 7 đang hoạt động và nhóm đoạn đi kèm ở 1366 px và 390 px. Sau khi xuất bản phiên bản DEMO kế nhiệm, liên kết vẫn mở câu gốc trong phiên bản đã ghim. Flashcard 390 px thiếu lối về nguồn cả trước và sau khi lật. [Giỏ từ](../src/features/dictionary/vocabulary-basket.tsx) |
| Một mục từ có nhiều nơi gặp hoặc thiếu nguồn | **Chưa xác minh:** cùng một từ được chọn lại từ hai câu có bao nhiêu đích quay về. | **DEMO:** cùng một từ xuất hiện ở ba nhóm đề/Part và dùng chung một thẻ ôn. Đọc mã xác nhận bảng nhóm chỉ giữ đề và Part, còn đích chính xác trên thẻ lấy từ `source` của lần tạo đầu. Nếu lần đầu nhập tay thì đích đó có thể trống dù từ về sau xuất hiện trong nhóm có nguồn. Ca từ nhập tay hiện diện trong nhóm **Không rõ nguồn** đã được kiểm tra. [Logic lưu nguồn](../src/features/dictionary/dictionary-service.ts) |

## Hai luồng đề xuất

**Chữa lỗi theo nguyên nhân.** Nộp bài → mở Review đã lọc sai hoặc bỏ trống → chọn một nguyên nhân tùy chọn cạnh lời giải → Sổ câu sai lọc theo nguyên nhân → luyện lại. Thử trước các nhóm từ vựng, ngữ pháp, bỏ sót dẫn chứng, bẫy diễn đạt lại và thiếu thời gian. Kiểm thử nguyên mẫu xem người học có nhận ra nơi gắn nhãn, hiểu các lựa chọn và quay lại đúng câu trong Sổ câu sai hay không. Mốc thử là lưu trong tối đa hai thao tác từ câu đang chữa, sửa được và lọc lại được.

**Ôn từ cùng câu gốc.** Mở flashcard → lật thẻ → **Xem câu gốc** → mở câu hoặc nhóm đoạn đã lưu → quay lại cùng thẻ ôn. Trong lượt đầu, chỉ hiển thị liên kết khi thẻ có đích chính xác đã xác minh. Một lượt thử đạt khi đích mở đúng vị trí trong tối đa hai thao tác từ mặt trước của thẻ và tiến độ ôn được giữ sau khi quay lại. Giữ thông tin đề/Part làm ngữ cảnh cho các thẻ chưa có đích câu. Nhóm đề/Part không cung cấp dữ liệu để suy ra một vị trí câu cụ thể.

## Thứ tự đề xuất

1. **Đưa lối về câu gốc vào flashcard trước.** Nguồn đã lưu và đường dẫn Review có thể dùng lại. Chỉ hiện sau khi lật thẻ để người học tự nhớ trước khi xem ngữ cảnh. Thử việc quay lại lượt ôn và cách hiển thị cho thẻ thiếu nguồn. Nếu cần chọn từng lần gặp của một từ, đánh giá riêng việc lưu tọa độ câu hoặc đoạn cho mỗi nguồn.
2. **Thử nhãn nguyên nhân sai sau.** Dùng Review và Sổ câu sai hiện có để thử nhãn tùy chọn. Chốt danh sách nhãn và khả năng lọc qua một nguyên mẫu trước khi quyết định lưu nhãn ở đâu và triển khai rộng. Các hướng dẫn Đậu English hỗ trợ phương pháp chữa theo nguyên nhân, còn giao diện nhãn có cấu trúc chưa được kiểm chứng trong tài khoản.

Sáu ca Chromium chọn lọc đạt, gồm ghi chú qua tải lại, Review nhóm, ôn flashcard, một từ nhiều nguồn, chọn cụm trong Review và hiển thị ghi chú ở 390 px. Các ca bổ sung xác nhận liên kết nguồn một lần bấm, vị trí mở sau khi xuất bản kế nhiệm, thiếu nút nguồn trong flashcard và trường hợp từ nhập tay. Báo cáo dùng kết quả để đề xuất sản phẩm. Việc triển khai hai luồng cần quyết định riêng của PO.
