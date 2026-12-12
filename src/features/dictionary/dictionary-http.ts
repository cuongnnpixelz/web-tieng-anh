import { body, failure, output, rejectMutation } from "@/features/reading/http";
import {
  DictionaryFault,
  lookupDictionary,
  mutateVocabulary,
  parseDictionaryLookup,
  parseDictionaryScope,
  vocabularyData,
} from "./dictionary-service";

const messages: Record<string, string> = {
  INVALID_REQUEST: "Yêu cầu tra từ không hợp lệ.",
  NOT_FOUND: "Không tìm thấy nguồn hoặc mục từ của bạn.",
  TEXT_OUTSIDE_SOURCE:
    "Phần chữ đã chọn không thuộc nguồn đang xem. Hãy chọn lại.",
  AMBIGUOUS_SOURCE:
    "Có nhiều đoạn trùng từ đã chọn. Hãy chọn thêm ngữ cảnh để tra đúng nghĩa.",
  DICTIONARY_BLOCKED_DURING_MOCK:
    "Tra từ và sổ từ vựng đang tắt trong lúc thi thử nghiêm túc.",
  DICTIONARY_IDENTITY_UNAVAILABLE: "Hồ sơ cá nhân chưa sẵn sàng.",
  PROVIDER_DISABLED:
    "AI chưa được bật hoặc tài khoản chưa được cấu hình hạn mức miễn phí. Bạn vẫn có thể lưu nghĩa cá nhân.",
  RATE_LIMIT: "Đã đạt hạn mức tra cứu. Hãy thử lại sau.",
  QUOTA: "Nhà cung cấp đã hết hạn mức. Không chuyển sang dịch vụ trả phí.",
  LOOKUP_RUNNING: "Lượt tra này đang được xử lý. Hãy thử lại sau ít giây.",
  REVISION_CONFLICT: "Mục từ đã thay đổi. Hãy tải lại trước khi ôn hoặc sửa.",
  INVALID_JSON: "Chưa nhận được dữ liệu từ điển hợp lệ. Hãy thử lại.",
  INVALID_KEY: "Cấu hình AI chưa hợp lệ.",
  TIMEOUT: "Tra từ quá thời gian chờ. Hãy thử lại.",
  NETWORK_ERROR: "Chưa kết nối được dịch vụ tra từ.",
};
export function dictionaryFailure(error: unknown) {
  const code = error instanceof Error ? error.message : "";
  if (error instanceof DictionaryFault)
    return failure(
      error.status,
      error.code,
      messages[error.code] ?? "Chưa xử lý được yêu cầu từ điển.",
    );
  const status =
    code === "DICTIONARY_BLOCKED_DURING_MOCK"
      ? 403
      : code === "DICTIONARY_IDENTITY_UNAVAILABLE"
        ? 503
        : ["QUOTA", "RATE_LIMIT", "DICTIONARY_RATE_LIMITED"].includes(code)
          ? 429
          : code === "LOOKUP_RUNNING"
            ? 409
            : 503;
  const safeCode = Object.hasOwn(messages, code)
    ? code
    : "DICTIONARY_UNAVAILABLE";
  return failure(
    status,
    safeCode,
    messages[code] ?? "Từ điển tạm thời chưa sẵn sàng. Hãy thử lại.",
  );
}
export async function dictionaryLookupRoute(request: Request) {
  const rejected = await rejectMutation(request);
  if (rejected) return rejected;
  try {
    return output(
      await lookupDictionary(parseDictionaryLookup(await body(request))),
    );
  } catch (error) {
    return dictionaryFailure(error);
  }
}
export async function vocabularyRoute(request: Request) {
  try {
    if (request.method === "GET") {
      const params = new URL(request.url).searchParams;
      const scope = parseDictionaryScope({
        scope: params.get("scope") ?? "library",
        ...(params.has("id") ? { id: params.get("id") } : {}),
        ...(params.has("position")
          ? { position: Number(params.get("position")) }
          : {}),
      });
      return output(await vocabularyData(scope, Object.fromEntries(params)));
    }
    const rejected = await rejectMutation(request);
    if (rejected) return rejected;
    const input = await body(request);
    if (!input)
      return failure(400, "INVALID_REQUEST", messages.INVALID_REQUEST);
    return output(
      await mutateVocabulary(
        input,
        request.headers.get("idempotency-key") ?? "",
      ),
    );
  } catch (error) {
    return dictionaryFailure(error);
  }
}
