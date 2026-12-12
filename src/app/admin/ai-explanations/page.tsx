import Link from "next/link";
import { AiStudio } from "@/features/reading/ai-studio";

export const metadata = { title: "Studio lời giải AI" };

export default async function AiStudioPage({
  searchParams,
}: PageProps<"/admin/ai-explanations">) {
  const { batch } = await searchParams;
  return (
    <section className="admin-layout section-space stack">
      <Link href="/admin">Quản lý ngân hàng đề</Link>
      <header className="page-heading">
        <h1>Studio lời giải AI</h1>
      </header>
      <AiStudio initialBatch={typeof batch === "string" ? batch : ""} />
    </section>
  );
}
