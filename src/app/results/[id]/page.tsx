import { notFound } from "next/navigation";
import { isPosition, isUuid } from "@/features/reading/contract";
import { withExam } from "@/features/reading/server";
import {
  isResultReviewBlocked,
  resultData,
  resultQuestionScores,
  submittedQuestionPreview,
} from "@/features/reading/result-server";
import { ResultSummary } from "@/features/reading/result-summary";
import {
  ReloadResult,
  SubmissionProgress,
} from "@/features/reading/result-actions";
import { StateCard } from "@/components/reading-ui";

export const metadata = { title: "Kết quả Reading", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ResultPage({
  params,
  searchParams,
}: PageProps<"/results/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { unsynced, filter, position } = await searchParams;
  const data = await withExam(async (query) => {
    const status = await resultData(query, "submission", id);
    if (status?.status !== "completed") return { status };
    return {
      status,
      result: await resultData(query, "result", id),
      parts: await resultData(query, "parts", id),
    };
  }).catch(() => {
    console.error("Reading result summary could not be loaded.");
    return null;
  });
  if (
    !data ||
    (data.status?.status === "completed" && (!data.result || !data.parts))
  )
    return (
      <StateCard title="Chưa tải được kết quả" error>
        <ReloadResult id={id} unsynced={unsynced === "1"} />
      </StateCard>
    );
  if (!data.status) notFound();
  const result = data.result;
  const questions =
    result && (result.mode === "full_reading" || result.mode === "mini_reading")
      ? await withExam((query) => resultQuestionScores(query, id))
          .then((items) =>
            items?.length === result.counts.total
              ? items
              : ("unavailable" as const),
          )
          .catch(() => {
            console.error("Reading question results could not be loaded.");
            return "unavailable" as const;
          })
      : undefined;
  const score =
    filter === "correct" || filter === "incorrect" || filter === "unanswered"
      ? filter
      : undefined;
  const entries = Array.isArray(questions) ? questions : [];
  const matches = score
    ? entries.filter((entry) => entry.state === score)
    : undefined;
  const requested = typeof position === "string" ? Number(position) : undefined;
  const active =
    (isPosition(requested)
      ? (matches ?? entries).find((entry) => entry.position === requested)
      : undefined) ?? matches?.[0];
  const detail = active
    ? await withExam((query) =>
        resultData(query, "review", id, active.position),
      ).catch(async (error: unknown) => {
        if (isResultReviewBlocked(error)) {
          return submittedQuestionPreview(id, active.position).catch(() => {
            console.error("Submitted Reading question could not be loaded.");
            return null;
          });
        }
        console.error("Inline Reading question review could not be loaded.");
        return null;
      })
    : null;
  const summary =
    result && data.parts ? (
      <ResultSummary
        result={result}
        parts={data.parts}
        questions={questions}
        selection={
          active ? { active, filter: score, matches, detail } : undefined
        }
        unsynced={unsynced === "1"}
      />
    ) : (
      <SubmissionProgress initial={data.status} />
    );
  return (
    <div className="stack">
      {unsynced === "1" && data.status.cause === "deadline" && (
        <p className="notice" role="status">
          Khi hết giờ, thiết bị còn thay đổi chưa có xác nhận. Kết quả dùng bài
          làm mà máy chủ đã nhận đúng hạn.
        </p>
      )}
      {summary}
    </div>
  );
}
