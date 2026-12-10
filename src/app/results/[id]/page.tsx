import { notFound } from "next/navigation";
import { isUuid } from "@/features/reading/contract";
import { withExam } from "@/features/reading/server";
import { resultData } from "@/features/reading/result-server";
import { ResultSummary } from "@/features/reading/result-summary";
import { SubmissionProgress } from "@/features/reading/result-actions";
import { ButtonLink, StateCard } from "@/components/reading-ui";

export const metadata = { title: "Kết quả Reading", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ResultPage({
  params,
  searchParams,
}: PageProps<"/results/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { unsynced } = await searchParams;
  const data = await withExam(async (query) => {
    const status = await resultData(query, "submission", id);
    if (status?.status !== "completed") return { status };
    return {
      status,
      result: await resultData(query, "result", id),
      parts: await resultData(query, "parts", id),
      questions: await resultData(query, "questions", id),
    };
  }).catch(() => null);
  if (!data)
    return (
      <StateCard title="Chưa tải được kết quả" error>
        <ButtonLink href={"/results/" + id}>Tải lại</ButtonLink>
      </StateCard>
    );
  if (!data.status) notFound();
  return (
    <div className="stack">
      {unsynced === "1" && data.status.cause === "deadline" && (
        <p className="notice" role="status">
          Khi hết giờ, thiết bị còn thay đổi chưa có xác nhận. Kết quả dùng bài
          làm mà máy chủ đã nhận đúng hạn.
        </p>
      )}
      {data.result && data.parts && data.questions ? (
        <ResultSummary
          result={data.result}
          parts={data.parts}
          questions={data.questions}
        />
      ) : (
        <SubmissionProgress initial={data.status} />
      )}
    </div>
  );
}
