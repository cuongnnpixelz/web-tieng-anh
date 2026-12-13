import { notFound, redirect } from "next/navigation";
import { ButtonLink, StateCard } from "@/components/reading-ui";
import { isUuid, isPosition } from "@/features/reading/contract";
import { ExamController } from "@/features/reading/exam-controller";
import { examWindow, sessionData, withExam } from "@/features/reading/server";

export const metadata = {
  title: "Phòng thi Reading",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function ExamPage({
  params,
  searchParams,
}: PageProps<"/exam/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const search = await searchParams;
  const requestedPosition =
    typeof search.position === "string" ? Number(search.position) : undefined;
  const result = await withExam(async (query) => {
    const session = await sessionData(query, id);
    if (!session) return { session: null, window: null };
    const position =
      isPosition(requestedPosition) &&
      session.manifest.some((item) => item.position === requestedPosition)
        ? requestedPosition
        : (session.cursorPosition ?? 1);
    return {
      session,
      window: await examWindow(query, id, position),
      position: position === requestedPosition ? requestedPosition : undefined,
    };
  }).catch(() => null);
  if (!result)
    return (
      <StateCard title="Chưa tải được phòng thi" error>
        <ButtonLink href={"/exam/" + id}>Thử lại</ButtonLink>
      </StateCard>
    );
  if (!result.session || !result.window) notFound();
  if (result.session.status === "completed" && result.position !== undefined)
    redirect(`/results/${id}/review?position=${result.position}`);
  return (
    <ExamController
      session={result.session}
      initialWindow={result.window}
      initialPosition={result.position}
    />
  );
}
