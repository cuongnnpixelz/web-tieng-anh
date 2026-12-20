import type { ExamWindow, Option, Session, StartRequest } from "./contract";
import type {
  Ack,
  CheckAnswerAck,
  Flight,
  Writer,
  WriterAction,
} from "./sync-contract";
import type { BlockingMock, ReviewWindow, SubmissionStatus } from "./result-contract";

const endpoint = "/api/v1/exam-sessions";
let csrf: Promise<string> | undefined;
export class ExamRequestError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
async function response<T>(result: Response): Promise<T> {
  const data = await result.json().catch(() => null);
  if (!result.ok || !data)
    throw new ExamRequestError(
      data?.code ?? "READING_UNAVAILABLE",
      data?.message ?? "Chưa kết nối được với phòng thi.",
    );
  return data as T;
}
function token() {
  csrf ??= fetch(endpoint + "/csrf", { cache: "no-store" })
    .then(response<{ csrfToken: string }>)
    .then((data) => data.csrfToken)
    .catch((error) => {
      csrf = undefined;
      throw error;
    });
  return csrf;
}
export async function mutation<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  data: unknown,
  key?: string,
  retry = true,
  base = endpoint,
  timeout = 8000,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-CSRF-Token": await token(),
  };
  if (key) headers["Idempotency-Key"] = key;
  try {
    return await response<T>(
      await fetch(base + path, {
        method,
        headers,
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(timeout),
      }),
    );
  } catch (exception) {
    if (
      retry &&
      exception instanceof ExamRequestError &&
      exception.code === "CSRF_FAILED"
    ) {
      csrf = undefined;
      return mutation(path, method, data, key, false, base, timeout);
    }
    throw exception;
  }
}

export function submitExam(
  id: string,
  writerId: string,
  baseRevision: number,
  key: string,
) {
  return mutation<SubmissionStatus>(
    "/" + id + "/submit",
    "POST",
    { writerId, baseRevision },
    key,
  );
}
export function checkAnswer(
  id: string,
  writerId: string,
  baseRevision: number,
  position: number,
  option: Option,
  key: string,
) {
  return mutation<CheckAnswerAck>(
    "/" + id + "/check-answer",
    "POST",
    { writerId, baseRevision, position, option },
    key,
  );
}
export function submissionStatus(id: string) {
  return fetch(endpoint + "/" + id + "/submission", {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  }).then(response<SubmissionStatus>);
}
export function requestScoring(id: string, retry = false) {
  return mutation<SubmissionStatus>("/" + id + "/scoring", "POST", { retry });
}
export function repeatExam(id: string, wrongOnly: boolean, key: string) {
  return mutation<{ id: string }>(
    "/" + id + "/repeat",
    "POST",
    { wrongOnly },
    key,
    true,
    "/api/v1/results",
  );
}
export function loadResultBlockingMocks(id: string) {
  return fetch("/api/v1/results/" + id + "/blocking-mocks", {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  }).then(response<{ items: BlockingMock[] }>);
}
export function loadReview(id: string, position: number) {
  return fetch("/api/v1/results/" + id + "/review?position=" + position, {
    cache: "no-store",
  }).then(response<ReviewWindow>);
}
export function createSession(configuration: StartRequest, key: string) {
  return mutation<Session>("", "POST", configuration, key);
}
export function loadWindow(sessionId: string, position: number) {
  return fetch(endpoint + "/" + sessionId + "/content?position=" + position, {
    cache: "no-store",
  }).then(response<ExamWindow>);
}
export function loadSession(sessionId: string) {
  return fetch(endpoint + "/" + sessionId, { cache: "no-store" }).then(
    response<Session>,
  );
}
export function updateWriter(
  sessionId: string,
  writerId: string,
  action: WriterAction,
) {
  return mutation<Writer>("/" + sessionId + "/writer", "PUT", {
    writerId,
    action,
  });
}
export function syncSession(
  sessionId: string,
  writerId: string,
  flight: Flight,
) {
  return mutation<Ack>(
    "/" + sessionId + "/answers/batch",
    "PUT",
    { writerId, baseRevision: flight.revision, ...flight.patch },
    flight.id,
  );
}
