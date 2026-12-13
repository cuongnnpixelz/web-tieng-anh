import "server-only";
import type { Query } from "@/features/imports/content-write";
import type {
  SubmissionStatus,
  Result,
  PartResult,
  QuestionResult,
  ReviewWindow,
} from "./result-contract";
import type { ExamScope } from "./server";
import { assertStudyAllowed } from "./server";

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
