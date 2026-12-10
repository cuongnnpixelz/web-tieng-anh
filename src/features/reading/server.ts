import "server-only";
import { localOrigin } from "@/server/env";
import { withContentDb } from "@/features/imports/content-runtime";
import type { Query } from "@/features/imports/content-write";
import type { ExamWindow, ResumableSession, Session } from "./contract";

export const examCsrfCookie = "reading_exam_csrf";

export function examSecurity() {
  const url = localOrigin();
  const secret = process.env.CSRF_SECRET ?? process.env.AUTH_CSRF_SECRET;
  return url && secret && secret.length >= 32
    ? { origin: url.origin, secret }
    : null;
}

export type ExamScope = <T>(work: (query: Query) => Promise<T>) => Promise<T>;

export const withExam: ExamScope = (work) => withContentDb("app", (query) => work(query));

export async function sessionData(query: Query, id: string) {
  const {
    rows: [result],
  } = await query<{ value: Session | null }>(
    "SELECT reading.exam_session_state($1) AS value",
    [id],
  );
  return result.value;
}
export async function examWindow(query: Query, id: string, position: number) {
  const {
    rows: [result],
  } = await query<{ value: ExamWindow | null }>(
    "SELECT reading.exam_content_window($1,$2) AS value",
    [id, position],
  );
  return result.value;
}
export async function resumable(testId?: string) {
  const { rows } = await withExam((query) =>
    query<{ value: ResumableSession }>(
      "SELECT value FROM reading.exam_resumable($1) AS value",
      [testId ?? null],
    ),
  );
  return rows.map((row) => row.value);
}
