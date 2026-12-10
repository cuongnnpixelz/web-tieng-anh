# 20 — Điểm mở rộng Listening

| Sau Reading | Điểm tiếp nối |
| --- | --- |
| Section Listening và Part 1–4 | `sections.code`/Part taxonomy đã có miền mở rộng, Phase 1 validator/API chỉ cấp Reading. Phase 2 thêm policy dung lượng/options, Audio Group và playlist. Giữ keys/version Reading. |
| Audio Core | Mở media_kind sang audio bằng migration, lưu duration/order, quyền riêng và signed/streaming adapter. Audio clock riêng, đồng bộ mốc Section qua Session, không dùng playback position làm nguồn thời gian thi. |
| Transcript và Review | Mở projection transcript/translations, chỉ trả sau kết thúc phạm vi có quyền. Tách asset origin/egress và quyền xem đọc/nghe. |
| Full TOEIC 200 câu | Mode mới có thứ tự Section và chuyển mốc, kế thừa manifest, revisions, snapshot, idempotency. Rà cap 100 câu, cursor và OpenAPI enum trước migration tương thích; giữ full_reading là mode riêng. |
| Quy đổi L/R | Mở bảng theo section, giữ version Reading và thêm tổng hợp 990 chỉ cho mode L&R đầy đủ có dữ liệu. Không thay điểm thô/Reading đã cấp. |

Thứ tự Phase 2: ADR thay đổi → migration additive → test v1/v2 → renderer và audio policies → worker/media tải lớn → benchmark egress → feature rollout. Không tạo Audio Engine giả trong Phase 1. [Backlog Listening](../product/LISTENING_PHASE_2_BACKLOG.md).
