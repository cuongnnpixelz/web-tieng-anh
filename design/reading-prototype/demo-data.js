"use strict";

// Original short-form DEMO content. Exam blueprint positions are separate from scored items.
const DEMO = {
  parts: [
    { id: 5, title: "Hoàn thành câu", english: "Incomplete Sentences", first: 101, count: 30 },
    { id: 6, title: "Hoàn thành đoạn văn", english: "Text Completion", first: 131, count: 16 },
    { id: 7, title: "Đọc hiểu văn bản", english: "Reading Comprehension", first: 147, count: 54 }
  ],
  collections: [
    { id: "studio", title: "Reading Studio", description: "Luyện Part 5–7 với tình huống công việc và đời sống." }
  ],
  tests: [
    { id: "reading-01", collection: "studio", title: "Reading Set 01", description: "Từ câu hoàn thành đến nhóm văn bản công việc.", difficulty: "Trung bình", minutes: 75, version: 1, full: true,
      mini: { minutes: 12, ids: [101, 102, 131, 132, 133, 134, 147, 148] },
      groups: {
        "harbor": { part: 6, passages: [
          { kind: "Thông báo", title: "Harbor Library · Volunteer orientation",
            blocks: ["Thank you for signing up for our weekend volunteer program. The next orientation will take place [[131]] Saturday morning in Meeting Room B.", "Please arrive fifteen minutes early so the coordinator can [[132]] your contact details.", "[[133]] New volunteers will then practice shelving books with a staff member.", "If you cannot attend, please contact the library [[134]] Thursday so we can offer your place to another volunteer."],
            translation: "Buổi định hướng diễn ra sáng thứ Bảy. Tình nguyện viên cần đến sớm, xác nhận thông tin và thực hành xếp sách." }
        ] },
        "market": { part: 7, passages: [
          { kind: "Thông báo", title: "North Quay Market · Summer opening hours", blocks: ["Beginning June 8, North Quay Market will open an hour earlier on Saturdays. The new hours are 8:00 A.M. to 2:00 P.M. Sunday hours will remain unchanged.", "Vendors using the east entrance should arrive before 7:30 A.M. to unload. Visitors can use the main entrance next to the bus stop.", "Reusable bags are available at the information desk. The desk is staffed throughout the market day."],
            translation: "Từ ngày 8 tháng 6, chợ mở sớm hơn vào thứ Bảy. Giờ Chủ nhật giữ nguyên." }
        ] },
        "print": { part: 7, passages: [
          { kind: "Email", title: "Request for workshop materials", blocks: ["To: Eastbank Print Studio\nFrom: Minh Tran\nSubject: Workshop materials", "We need forty copies of a two-page instruction sheet for our July 16 workshop. Could we collect them on the afternoon of July 15? Please use recycled paper if it is available."] },
          { kind: "Email", title: "Re: Request for workshop materials", blocks: ["The recycled stock will arrive next week. We can prepare the order on regular paper by 3 P.M. on July 15, or use recycled paper for pickup on July 18.", "Please reply before noon tomorrow so we can reserve a production slot."] }
        ] },
        "training": { part: 7, passages: [
          { kind: "Email", title: "Cedar Design · Training day", blocks: ["To: Project staff\nFrom: Lila Morgan\nSubject: June 20 training", "Our training day will take place at the River Annex. Everyone should register for one morning session and one afternoon session before June 16.", "Bring a laptop if you are attending a session marked as a practical workshop. The annex has a small number of loan devices, but requests must be made in advance.", "The morning reception desk will be in the east lobby. Please collect your name badge before going to the training room. Coffee and water are available beside the desk.", "Staff arriving by bicycle may use the racks near the south entrance. The entrance beside the courtyard will remain closed until the afternoon."] },
          { kind: "Lịch trình", title: "June 20 · Session schedule", blocks: ["Select one session from each time slot."], table: { headers: ["Time", "Session", "Room"], rows: [["9:00 A.M.", "Project planning", "201"], ["9:00 A.M.", "Spreadsheet lab", "204"], ["1:30 P.M.", "Client briefings", "201"], ["1:30 P.M.", "Accessible documents", "204"]] } },
          { kind: "Thông báo", title: "Room change · 19 June", blocks: ["The spreadsheet lab has moved to Room 206 because Room 204 is being repainted. The afternoon schedule has not changed.", "Loan laptops can be collected at the reception desk from 8:30 A.M."] }
        ] }
      },
      questions: [
        { id: 101, part: 5, prompt: "The reservations team responded _____ to all requests submitted before noon.", options: ["prompt", "promptly", "promptness", "prompted"], key: 1, explanation: "Trạng từ promptly bổ nghĩa cho động từ responded.", translation: "Nhóm đặt chỗ phản hồi nhanh chóng mọi yêu cầu gửi trước buổi trưa.", vocabulary: { word: "promptly", meaning: "nhanh chóng, kịp thời" }, rationales: ["Tính từ, không bổ nghĩa cho động từ ở đây.", "Trạng từ, mô tả cách phản hồi.", "Danh từ, sai chức năng từ loại.", "Quá khứ phân từ, sai cấu trúc."] },
        { id: 102, part: 5, prompt: "Please send the signed form _____ the reception desk by Friday.", options: ["for", "during", "to", "among"], key: 2, explanation: "Send something to a place chỉ đích đến của vật được gửi.", translation: "Vui lòng gửi biểu mẫu đã ký đến quầy lễ tân trước thứ Sáu." },
        { id: 131, part: 6, group: "harbor", prompt: "Chọn từ phù hợp cho chỗ trống 131.", options: ["at", "on", "in", "through"], key: 1, explanation: "Dùng on trước ngày cụ thể, kể cả khi có morning." },
        { id: 132, part: 6, group: "harbor", prompt: "Chọn từ phù hợp cho chỗ trống 132.", options: ["confirm", "confirms", "confirmed", "confirming"], key: 0, explanation: "Sau động từ khuyết thiếu can dùng động từ nguyên mẫu." },
        { id: 133, part: 6, group: "harbor", prompt: "Chọn câu phù hợp cho chỗ trống 133.", options: ["The catalog was closed last month.", "The coordinator will explain the shelving system first.", "The cafeteria serves dinner at six.", "You can purchase a new library card online."], key: 1, explanation: "Câu về việc giới thiệu hệ thống xếp sách nối tự nhiên với phần thực hành ngay sau đó." },
        { id: 134, part: 6, group: "harbor", prompt: "Chọn cụm phù hợp cho chỗ trống 134.", options: ["apart from", "regardless of", "no later than", "as far as"], key: 2, explanation: "No later than nêu thời hạn muộn nhất." },
        { id: 147, part: 7, group: "market", prompt: "What change will take effect on June 8?", options: ["The market will open earlier on Saturdays.", "Vendors will use the main entrance.", "The market will close on Sundays.", "The information desk will move."], key: 0, explanation: "Thông báo nêu giờ mở cửa thứ Bảy sớm hơn một tiếng.", evidence: [0, 0], translation: "Điều gì sẽ thay đổi từ ngày 8 tháng 6?" },
        { id: 148, part: 7, group: "market", prompt: "Where can visitors get reusable bags?", options: ["At the east entrance", "At the bus stop", "At the information desk", "At the vendor loading area"], key: 2, explanation: "Túi tái sử dụng có tại quầy thông tin.", evidence: [0, 2] },
        { id: 149, part: 7, group: "print", prompt: "Why does Minh contact the print studio?", options: ["To return an order", "To request copies for a workshop", "To update a mailing address", "To reserve a meeting room"], key: 1, explanation: "Email đầu yêu cầu in bốn mươi bản tài liệu cho buổi workshop.", evidence: [0, 1] },
        { id: 150, part: 7, group: "print", prompt: "What paper is available for pickup on July 15?", options: ["Regular paper", "Recycled paper", "Colored paper", "Card stock"], key: 0, explanation: "Email trả lời xác nhận giấy thường có thể lấy chiều 15 tháng 7.", evidence: [1, 0] },
        { id: 151, part: 7, group: "training", prompt: "Where will the 9:00 A.M. spreadsheet lab take place?", options: ["In Room 201", "In Room 204", "In Room 206", "At the reception desk"], key: 2, explanation: "Lịch gốc ghi phòng 204. Thông báo ngày 19/6 chuyển lớp sang 206.", evidence: [2, 0], translation: "Lớp thực hành bảng tính lúc 9 giờ sẽ diễn ra ở đâu?" },
        { id: 152, part: 7, group: "training", prompt: "By what date should project staff register?", options: ["June 15", "June 16", "June 19", "June 20"], key: 1 }
      ]
    }
  ],
  importSample: {
    title: "Reading Set · Import DEMO", collection: "studio", difficulty: "Cơ bản", minutes: 10,
    groups: { "memo": { part: 6, passages: [{ kind: "Thông báo", title: "Visitor desk", blocks: ["Please [[131]] at the visitor desk before entering the studio. [[132]] Staff will provide a badge. [[133]] Please return it [[134]] leaving."] }] } },
    questions: [
      { id: 101, part: 5, prompt: "The office will reopen _____ Monday.", options: ["on", "during", "since", "from within"], key: 0 },
      { id: 131, part: 6, group: "memo", prompt: "Chọn từ cho chỗ trống 131.", options: ["check in", "checked", "checking", "checks"], key: 0 },
      { id: 132, part: 6, group: "memo", prompt: "Chọn câu cho chỗ trống 132.", options: ["Show your confirmation email.", "The printer is blue.", "It rained yesterday.", "The rate changed last year."], key: 0 },
      { id: 133, part: 6, group: "memo", prompt: "Chọn câu cho chỗ trống 133.", options: ["Keep it visible during your visit.", "The shop sells umbrellas.", "Yesterday was sunny.", "We canceled the report."], key: 0 },
      { id: 134, part: 6, group: "memo", prompt: "Chọn từ cho chỗ trống 134.", options: ["before", "across", "onto", "toward"], key: 0 }
    ]
  }
};
