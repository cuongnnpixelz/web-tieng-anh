import "server-only";
import type { Query } from "@/features/imports/content-write";
import type {
  SubmissionStatus,
  Result,
  PartResult,
  QuestionResult,
  QuestionScore,
  BlockingMock,
  ReviewWindow,
} from "./result-contract";
import { ContentError } from "@/features/imports/content-service";
import { isPosition, isUuid, type Session } from "./contract";
import {
  assertStudyAllowed,
  examWindow,
  withExam,
  type ExamScope,
} from "./server";

const projections = {
  submission: "exam_submission_status",
  result: "exam_result",
  parts: "exam_result_parts",
  questions: "exam_result_questions",
  review: "exam_review_window",
};
type Projections = {
  submission: SubmissionStatus;
  result: Result;
  parts: PartResult[];
  questions: QuestionResult[];
  review: ReviewWindow;
};

export async function resultData<K extends keyof Projections>(
  query: Query,
  projection: K,
  id: string,
  position?: number,
) {
  const assistance = projection === "review" || projection === "questions";
  if (assistance) await assertStudyAllowed(query);
  const args = position === undefined ? [id] : [id, position];
  const {
    rows: [row],
  } = await query<{ value: Projections[K] | null }>(
    "SELECT reading." +
      projections[projection] +
      (args.length === 1 ? "($1)" : "($1,$2)") +
      " AS value",
    args,
  );
  if (assistance) await assertStudyAllowed(query);
  return row.value;
}

export function isResultReviewBlocked(error: unknown) {
  return (
    error instanceof ContentError &&
    error.code === "ASSISTANCE_BLOCKED_DURING_MOCK"
  );
}

export async function resultQuestionScores(query: Query, id: string) {
  // The projection enforces ownership and completion for the submitted attempt.
  // Only marks and numbering are needed by the summary, even during another mock.
  const { rows } = await query<QuestionScore>(
    `SELECT position, ordinal, part, state
     FROM jsonb_to_recordset(reading.exam_result_questions($1))
       AS score(position integer, ordinal integer, part integer, state text)
     ORDER BY position`,
    [id],
  );
  return rows;
}

export async function resultBlockingMocks(query: Query, id: string) {
  const {
    rows: [row],
  } = await query<{ value: BlockingMock[] | null }>(
    "SELECT reading.exam_result_blocking_mocks($1) AS value",
    [id],
  );
  return row.value;
}

export async function submittedExam(
  id: string,
  question: unknown,
  position: number,
) {
  return withExam(async (query) => {
    const result = await resultData(query, "result", id);
    if (!result) return null;

    const {
      rows: [attempt],
    } = await query<Pick<Session, "manifest" | "answers" | "flags">>(
      `SELECT value->'manifest' AS manifest,value->'answers' AS answers,value->'flags' AS flags
       FROM (SELECT reading.exam_session_state($1) AS value) AS submitted`,
      [id],
    );
    const active =
      attempt.manifest?.find((item) =>
        isUuid(question)
          ? item.questionId === question.toLowerCase()
          : isPosition(position) && item.position === position,
      ) ?? attempt.manifest?.[0];
    if (!active) return null;
    const content = await examWindow(query, id, active.position);
    const currentQuestion = content?.questions.find(
      (item) => item.position === active.position,
    );
    if (!content || !currentQuestion) return null;
    const scores = await resultQuestionScores(query, id).catch(() => []);
    return { result, attempt, active, content, currentQuestion, scores };
  });
}

export async function submittedQuestionPreview(id: string, position: number) {
  const submitted = await submittedExam(id, undefined, position);
  if (!submitted || submitted.active.position !== position) return null;
  return {
    kind: "submitted" as const,
    question: submitted.currentQuestion,
    passages: submitted.content.passages,
    answer: submitted.attempt.answers[position],
    flagged: submitted.attempt.flags.includes(position),
  };
}

export async function scorePending(
  scope: ExamScope,
  id: string,
  retry = false,
) {
  try {
    const {
      rows: [claim],
    } = await scope((query) =>
      query<{ id: string; token: string }>(
        "SELECT * FROM reading.exam_claim_score($1,$2)",
        [id, retry],
      ),
    );
    if (claim) {
      await scope(async (query) => {
        await query("SET LOCAL statement_timeout = '2s'");
        await query("SET LOCAL lock_timeout = '700ms'");
        await query("SELECT reading.exam_score_claim($1,$2)", [
          claim.id,
          claim.token,
        ]);
      });
    }
  } catch (error) {
    console.error("Reading scoring fast path failed", {
      code: (error as { code?: string })?.code,
    });
  }
  return scope((query) => resultData(query, "submission", id));
}
