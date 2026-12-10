import { notFound } from "next/navigation";
import { isUuid } from "@/features/reading/contract";
import { withExam } from "@/features/reading/server";
import { resultData } from "@/features/reading/result-server";
import {
  accepts,
  reviewFilters,
  type ReviewFilter,
} from "@/features/reading/result-contract";
import { ReviewController } from "@/features/reading/review-controller";
import { ButtonLink, StateCard } from "@/components/reading-ui";

export const metadata = { title: "Chữa đề Reading", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ReviewPage({
  params,
  searchParams,
}: PageProps<"/results/[id]/review">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { position, filter, question } = await searchParams;
  const selectedFilter =
    typeof filter === "string" && Object.hasOwn(reviewFilters, filter)
      ? (filter as ReviewFilter)
      : "all";
  const data = await withExam(async (query) => {
    const result = await resultData(query, "result", id);
    if (!result) return { result };
    const questions = await resultData(query, "questions", id);
    if (!questions) return { result };
    const selected = questions.filter((item) => accepts(item, selectedFilter));
    const active =
      selected.find((item) =>
        isUuid(question)
          ? item.questionId === question.toLowerCase()
          : item.position === Number(position),
      ) ?? selected[0];
    const initial = active
      ? await resultData(query, "review", id, active.position)
      : null;
    const { rows: [{ value: bookmarks }] } = await query<{
      value: { questions: string[]; vocabulary: string[] } | null;
    }>("SELECT reading.learning_review_marks($1) AS value", [id]);
    return {
      result,
      questions,
      initial,
      position: active?.position ?? 1,
      bookmarks,
    };
  }).catch(() => null);
  if (!data)
    return (
      <StateCard title="Chưa tải được nội dung chữa đề" error>
        <ButtonLink href={"/results/" + id}>Về kết quả</ButtonLink>
      </StateCard>
    );
  if (!data.result || !data.questions) notFound();
  return (
    <ReviewController
      result={data.result}
      questions={data.questions}
      initial={data.initial}
      initialFilter={selectedFilter}
      initialPosition={data.position}
      bookmarks={data.bookmarks}
    />
  );
}
