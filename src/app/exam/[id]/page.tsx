import { notFound } from "next/navigation";
import { ButtonLink, StateCard } from "@/components/reading-ui";
import { isUuid } from "@/features/reading/contract";
import { ExamController } from "@/features/reading/exam-controller";
import { examWindow, sessionData, withExam } from "@/features/reading/server";

export const metadata = {
  title: "Phòng thi Reading",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function ExamPage({ params }: PageProps<"/exam/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const result = await withExam(async (query) => {
    const session = await sessionData(query, id);
    if (!session) return { session: null, window: null };
    return {
      session,
      window: await examWindow(query, id, session.cursorPosition ?? 1),
    };
  }).catch(() => null);
  if (!result)
    return (
      <StateCard title="Chưa tải được phòng thi" error>
        <ButtonLink href={"/exam/" + id}>Thử lại</ButtonLink>
      </StateCard>
    );
  if (!result.session || !result.window) notFound();
  return (
    <ExamController session={result.session} initialWindow={result.window} />
  );
}
