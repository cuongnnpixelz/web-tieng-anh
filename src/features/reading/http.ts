import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { issueCsrfToken, validCsrf } from "@/features/identity/server/csrf";
import { ContentError } from "@/features/imports/content-service";
import { withLearning } from "@/features/learning/server";
import { isOption, isPosition, isUuid, parseStart } from "./contract";
import { resultBlockingMocks, resultData, scorePending } from "./result-server";
import {
  parseSync,
  type Ack,
  type CheckAnswerAck,
  type Writer,
} from "./sync-contract";
import {
  assertStudyAllowed,
  examCsrfCookie,
  examSecurity,
  examWindow,
  resumable,
  sessionData,
  withExam,
} from "./server";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export const output = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers });
export function failure(status: number, code: string, message: string) {
  return NextResponse.json(
    { code, message, requestId: randomUUID() },
    {
      status,
      headers: status === 429 ? { ...headers, "Retry-After": "60" } : headers,
    },
  );
}
export const notFound = () =>
  failure(404, "NOT_FOUND", "Không tìm thấy phiên hoặc nội dung.");
export const invalid = () =>
  failure(400, "INVALID_REQUEST", "Yêu cầu phiên thi không hợp lệ.");
const unavailable = () =>
  failure(503, "READING_UNAVAILABLE", "Phòng thi tạm thời chưa sẵn sàng.");
const errors: Record<string, { status: number; message: string }> = {
  AUTH_REQUIRED: {
    status: 503,
    message: "Hồ sơ cá nhân chưa sẵn sàng.",
  },
  NOT_FOUND: { status: 404, message: "Không tìm thấy phiên hoặc nội dung." },
  VERSION_CHANGED: {
    status: 409,
    message: "Đề đã có phiên bản mới. Hãy tải lại trang đề.",
  },
  IDEMPOTENCY_MISMATCH: {
    status: 409,
    message: "Khóa gửi lại đã được dùng cho một yêu cầu khác.",
  },
  SESSION_LOCKED: { status: 409, message: "Phiên đã khóa." },
  SESSION_EXPIRED: { status: 409, message: "Đã hết thời gian làm bài." },
  WRITER_CONFLICT: {
    status: 409,
    message: "Phiên này đang được điều khiển ở tab khác.",
  },
  REVISION_CONFLICT: {
    status: 409,
    message: "Phiên trên máy chủ đã có thay đổi.",
  },
  SESSION_PAUSED: {
    status: 409,
    message: "Hãy tiếp tục phiên trước khi trả lời.",
  },
  ANSWER_LOCKED: {
    status: 409,
    message: "Đáp án đã được kiểm tra và khóa trong lượt luyện này.",
  },
  CHECK_ONLY_IN_PRACTICE: {
    status: 403,
    message: "Chỉ chế độ Luyện tập mới hỗ trợ kiểm tra từng câu.",
  },
  INVALID_TRANSITION: {
    status: 409,
    message: "Không thể đổi trạng thái phiên theo yêu cầu này.",
  },
  MODE_CONFIGURATION_INVALID: {
    status: 422,
    message: "Cấu hình không phù hợp với đề đã xuất bản.",
  },
  INVALID_OPTION: {
    status: 422,
    message: "Phương án này không thuộc câu hỏi.",
  },
  QUESTION_OUTSIDE_MANIFEST: {
    status: 422,
    message: "Câu hỏi nằm ngoài cấu hình của phiên.",
  },
  RATE_LIMITED: {
    status: 429,
    message: "Đã mở nhiều lượt làm trong thời gian ngắn. Hãy thử lại sau.",
  },
  REPEAT_BLOCKED_DURING_MOCK: {
    status: 403,
    message: "Hãy nộp các lượt thi thử đang mở trước khi làm lại.",
  },
};
export function handle(error: unknown) {
  if (error instanceof ContentError)
    return failure(error.status, error.code, error.message);
  const pg = error as { code?: string; message?: string } | null;
  if (pg?.code === "P0903")
    return failure(
      403,
      "DICTIONARY_BLOCKED_DURING_MOCK",
      "Sổ từ vựng đang tắt trong lúc thi thử.",
    );
  const key = pg?.code?.startsWith("P07") ? pg.message : undefined;
  if (key && Object.hasOwn(errors, key))
    return failure(errors[key].status, key, errors[key].message);
  if (key) return invalid();
  console.error("Reading session operation failed", { code: pg?.code });
  return unavailable();
}

export async function examBootstrap() {
  const config = examSecurity();
  if (!config) return unavailable();
  const jar = await cookies();
  const existing = jar.get(examCsrfCookie)?.value;
  const existingToken = existing?.split(".")[0];
  const { token, cookie } =
    existing &&
    existingToken &&
    validCsrf(
      config.origin,
      config.origin,
      existingToken,
      existing,
      config.secret,
    )
      ? { token: existingToken, cookie: existing }
      : issueCsrfToken(config.secret);
  const response = output({ csrfToken: token });
  const options = {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: false,
    path: "/",
  };
  response.cookies.set(examCsrfCookie, cookie, { ...options, maxAge: 3600 });
  return response;
}

export async function body(request: Request) {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .match(/^application\/json\s*(?:;|$)/) ||
    Number(request.headers.get("content-length")) > 8192 ||
    !request.body
  )
    return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 8192) {
        await reader.cancel();
        return null;
      }
      chunks.push(chunk.value);
    }
    const data: unknown = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
    return data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function examRoute(request: Request, segments: string[]) {
  const [id, action, extra] = segments;
  if (request.method === "GET" && id === "csrf" && !action)
    return examBootstrap();
  if (request.method === "GET" && id === "resumable" && !action) {
    const testId = new URL(request.url).searchParams.get("testId");
    if (testId !== null && !isUuid(testId)) return invalid();
    try {
      return output({ items: await resumable(testId ?? undefined) });
    } catch (error) {
      return handle(error);
    }
  }
  if (
    (extra &&
      !(extra === "batch" && action === "answers" && segments.length === 3)) ||
    (id && !isUuid(id))
  )
    return notFound();
  try {
    if (request.method === "GET") {
      if (!id) return notFound();
      if (!action) {
        const session = await withExam((query) => sessionData(query, id));
        return session ? output(session) : notFound();
      }
      if (action === "submission" || action === "scoring") {
        const submission = await withExam((query) =>
          resultData(query, "submission", id),
        );
        return submission ? output(submission) : notFound();
      }
      if (action !== "content") return notFound();
      const raw = new URL(request.url).searchParams.get("position") ?? "";
      const position = Number(raw);
      if (!/^\d{1,3}$/.test(raw) || !isPosition(position)) return invalid();
      const content = await withExam((query) =>
        examWindow(query, id, position),
      );
      return content ? output(content) : notFound();
    }
    const rejected = await rejectMutation(request);
    if (rejected) return rejected;
    const input = await body(request);
    if (!input) return invalid();
    if (
      request.method === "POST" &&
      id &&
      action === "check-answer" &&
      !extra
    ) {
      const key = request.headers.get("idempotency-key") ?? "";
      const { writerId, baseRevision, position, option } = input;
      if (
        !isUuid(key) ||
        !isUuid(writerId) ||
        typeof baseRevision !== "number" ||
        !Number.isSafeInteger(baseRevision) ||
        baseRevision < 0 ||
        !isPosition(position) ||
        !isOption(option) ||
        Object.keys(input).length !== 4
      )
        return invalid();
      const {
        rows: [row],
      } = await withExam(async (query) => {
        await assertStudyAllowed(query);
        return query<{
          value: CheckAnswerAck | { error: string; revision?: number } | null;
        }>("SELECT reading.exam_check_answer($1,$2,$3,$4,$5,$6) AS value", [
          id,
          writerId,
          baseRevision,
          key.toLowerCase(),
          position,
          option,
        ]);
      });
      if (!row.value) return notFound();
      if ("error" in row.value) {
        const error = errors[row.value.error];
        return error
          ? output(
              {
                code: row.value.error,
                message: error.message,
                requestId: randomUUID(),
                ...(row.value.revision !== undefined
                  ? { currentRevision: row.value.revision }
                  : {}),
              },
              error.status,
            )
          : invalid();
      }
      return output(row.value);
    }
    if (request.method === "POST" && id && action === "submit" && !extra) {
      const key = request.headers.get("idempotency-key") ?? "";
      const { writerId, baseRevision } = input;
      if (
        !validKey(key) ||
        !isUuid(writerId) ||
        typeof baseRevision !== "number" ||
        !Number.isSafeInteger(baseRevision) ||
        baseRevision < 0 ||
        Object.keys(input).length !== 2
      )
        return invalid();
      const submitted = await withExam((query) =>
        query<{ value: unknown }>(
          "SELECT reading.exam_submit($1,$2,$3,$4) AS value",
          [id, writerId, baseRevision, key],
        ),
      );
      if (!submitted.rows[0].value) return notFound();
      const status = await scorePending(withExam, id);
      return status ? output(status, 202) : notFound();
    }
    if (request.method === "POST" && id && action === "scoring" && !extra) {
      if (
        Object.keys(input).length > 1 ||
        (Object.keys(input).length === 1 && typeof input.retry !== "boolean")
      )
        return invalid();
      const status = await scorePending(withExam, id, input.retry === true);
      return status ? output(status, 202) : notFound();
    }
    if (request.method === "POST" && !id) {
      const parsed = parseStart(input);
      const key = request.headers.get("idempotency-key") ?? "";
      if (!parsed || !/^[A-Za-z0-9._:-]{1,128}$/.test(key)) return invalid();
      const session = await withExam(async (query) => {
        const {
          rows: [row],
        } = await query<{ id: string }>(
          "SELECT reading.exam_start($1,$2) AS id",
          [JSON.stringify(parsed), key],
        );
        return sessionData(query, row.id);
      });
      return session ? output(session, 201) : notFound();
    }
    if (
      !id ||
      (request.method !== "PUT" &&
        !(
          request.method === "POST" &&
          (action === "pause" || action === "resume")
        ))
    )
      return notFound();
    if (action === "writer" && !extra) {
      if (
        !isUuid(input.writerId) ||
        Object.keys(input).length !== 2 ||
        typeof input.action !== "string" ||
        !["claim", "takeover", "release"].includes(input.action)
      )
        return invalid();
      const {
        rows: [row],
      } = await withExam((query) =>
        query<{ value: Writer | null }>(
          "SELECT reading.exam_writer($1,$2,$3) AS value",
          [id, input.writerId, input.action],
        ),
      );
      return row.value ? output(row.value) : notFound();
    }
    if (
      !action ||
      !["answers", "flags", "progress", "pause", "resume"].includes(action)
    )
      return notFound();
    const { writerId, baseRevision } = input;
    const common = { writerId, baseRevision };
    const source =
      extra === "batch"
        ? input
        : action === "progress" && Object.keys(input).length === 3
          ? { ...common, cursor: input.position }
          : action === "answers" && Object.keys(input).length === 4
            ? {
                ...common,
                changes: [{ position: input.position, option: input.option }],
              }
            : action === "flags" && Object.keys(input).length === 4
              ? {
                  ...common,
                  changes: [
                    { position: input.position, flagged: input.flagged },
                  ],
                }
              : (action === "pause" || action === "resume") &&
                  Object.keys(input).length === 2
                ? { ...common, transition: action }
                : null;
    const parsed = source && parseSync(source);
    const key = request.headers.get("idempotency-key");
    if (!parsed || !isUuid(key)) return invalid();
    const {
      rows: [row],
    } = await withExam((query) =>
      query<{ value: Ack | { error: string; revision?: number } | null }>(
        "SELECT reading.exam_sync($1,$2,$3,$4,$5) AS value",
        [
          id,
          parsed.writerId,
          parsed.baseRevision,
          key.toLowerCase(),
          JSON.stringify(parsed.patch),
        ],
      ),
    );
    if (!row.value) return notFound();
    if ("error" in row.value) {
      const error = errors[row.value.error];
      return error
        ? output(
            {
              code: row.value.error,
              message: error.message,
              requestId: randomUUID(),
              ...(row.value.revision !== undefined
                ? { currentRevision: row.value.revision }
                : {}),
            },
            error.status,
          )
        : invalid();
    }
    return output(row.value);
  } catch (error) {
    return handle(error);
  }
}

export const validKey = (key: string) => /^[A-Za-z0-9._:-]{1,128}$/.test(key);

export async function rejectMutation(request: Request) {
  const config = examSecurity();
  if (!config) return unavailable();
  const jar = await cookies();
  if (
    request.headers.get("host") !== new URL(config.origin).host ||
    !validCsrf(
      request.headers.get("origin"),
      config.origin,
      request.headers.get("x-csrf-token"),
      jar.get(examCsrfCookie)?.value,
      config.secret,
    )
  )
    return failure(403, "CSRF_FAILED", "Yêu cầu chưa được xác thực.");
  return null;
}

export async function resultRoute(request: Request, segments: string[]) {
  const [id, action, questionId, detail] = segments;
  if (!isUuid(id) || segments.length > 4) return notFound();
  try {
    if (
      action === "questions" &&
      detail === "error-cause" &&
      isUuid(questionId) &&
      request.method === "PUT"
    ) {
      const rejected = await rejectMutation(request);
      if (rejected) return rejected;
      const input = await body(request);
      if (!input || Object.keys(input).some((key) => key !== "cause"))
        return invalid();
      const cause = input.cause ?? null;
      const validCauses = [
        "vocab",
        "grammar",
        "missed_evidence",
        "paraphrase_trap",
        "time_pressure",
      ];
      if (
        cause !== null &&
        (typeof cause !== "string" || !validCauses.includes(cause))
      )
        return invalid();
      const response = await withLearning((query) =>
        query<{ value: { questionId: string; cause: string | null } | null }>(
          "SELECT reading.learning_set_error_cause($1,$2,$3) AS value",
          [id, questionId, cause],
        ),
      );
      const value = response?.rows[0].value;
      return value ? output({ accepted: true, ...value }) : notFound();
    }
    const kind =
      action === "questions" && detail === "saved"
        ? "saved-questions"
        : action === "vocabulary" && !detail
          ? "vocabulary"
          : null;
    if (
      kind &&
      isUuid(questionId) &&
      ["PUT", "PATCH", "DELETE"].includes(request.method)
    ) {
      const rejected = await rejectMutation(request);
      if (rejected) return rejected;
      const input = request.method === "DELETE" ? {} : await body(request);
      if (!input) return invalid();
      const { saved, note, studied } = input;
      const keys = Object.keys(input);
      const validNote =
        note === undefined ||
        note === null ||
        (typeof note === "string" && note.length <= 2000);
      if (
        request.method === "PUT" &&
        (!validNote ||
          typeof saved !== "boolean" ||
          keys.some(
            (key) =>
              key !== "saved" && (key !== "note" || kind !== "vocabulary"),
          ))
      )
        return invalid();
      if (
        request.method === "PATCH" &&
        (kind !== "vocabulary" ||
          !validNote ||
          !keys.length ||
          keys.some((key) => key !== "note" && key !== "studied") ||
          (studied !== undefined && typeof studied !== "boolean"))
      )
        return invalid();
      const operation =
        request.method === "PATCH"
          ? "update"
          : request.method === "DELETE" || saved === false
            ? "remove"
            : "save";
      const response = await withLearning(async (query) => {
        if (kind === "vocabulary")
          await query("SELECT reading.dictionary_assert_allowed()");
        return query<{ value: { saved: boolean } | null }>(
          "SELECT reading.learning_bookmark($1,$2,$3,$4,$5) AS value",
          [id, questionId, kind, operation, input],
        );
      });
      const value = response?.rows[0].value;
      return value ? output({ accepted: true, ...value }) : notFound();
    }
    if (request.method === "POST" && action === "repeat" && !questionId) {
      const rejected = await rejectMutation(request);
      if (rejected) return rejected;
      const input = await body(request);
      const key = request.headers.get("idempotency-key") ?? "";
      if (
        !input ||
        Object.keys(input).length !== 1 ||
        typeof input.wrongOnly !== "boolean" ||
        !validKey(key)
      )
        return invalid();
      const {
        rows: [row],
      } = await withExam((query) =>
        query<{ id: string | null }>(
          "SELECT reading.exam_repeat($1,$2,$3) AS id",
          [id, input.wrongOnly, key],
        ),
      );
      return row.id ? output({ id: row.id }, 201) : notFound();
    }
    if (request.method !== "GET") return notFound();
    if (action === "blocking-mocks" && !questionId) {
      const mocks = await withExam((query) => resultBlockingMocks(query, id));
      return mocks ? output({ items: mocks }) : notFound();
    }
    if (
      !questionId &&
      (!action || action === "parts" || action === "questions")
    ) {
      const projection =
        action === "parts" || action === "questions" ? action : "result";
      const value = await withExam((query) =>
        resultData(query, projection, id),
      );
      return value
        ? output(!action ? value : { items: value, nextCursor: null })
        : notFound();
    }
    if (action === "review" && !questionId) {
      const params = new URL(request.url).searchParams;
      const raw = params.get("position") ?? params.get("cursor") ?? "1";
      if (!/^\d{1,3}$/.test(raw) || !isPosition(Number(raw))) return invalid();
      const value = await withExam((query) =>
        resultData(query, "review", id, Number(raw)),
      );
      return value ? output(value) : notFound();
    }
    if (
      action === "questions" &&
      isUuid(questionId) &&
      detail === "explanation"
    ) {
      const value = await withExam(async (query) => {
        const questions = await resultData(query, "questions", id);
        const question = questions?.find(
          (item) => item.questionId === questionId.toLowerCase(),
        );
        if (!question) return null;
        const review = await resultData(query, "review", id, question.position);
        return review?.items.find(
          (item) => item.questionId === question.questionId,
        );
      });
      return value ? output(value) : notFound();
    }
    return notFound();
  } catch (error) {
    return handle(error);
  }
}
