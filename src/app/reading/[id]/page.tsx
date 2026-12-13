import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, StateCard } from "@/components/reading-ui";
import { catalogTests } from "@/features/reading/catalog";
import { Configuration } from "@/features/reading/configuration";
import { isPart, isUuid, readingParts } from "@/features/reading/contract";
import { ResumeList } from "@/features/reading/resume-list";

export const metadata = { title: "Cấu hình đề Reading" };
export const dynamic = "force-dynamic";

export default async function ReadingDetail({
  params,
  searchParams,
}: PageProps<"/reading/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const result = await catalogTests({}, undefined, 1, id).catch(() => null);
  if (!result)
    return (
      <StateCard title="Chưa tải được đề" error>
        <Link href={"/reading/" + id}>Thử lại</Link>
      </StateCard>
    );
  const test = result.items[0];
  if (!test) notFound();
  const search = await searchParams;
  const part =
    typeof search.part === "string" ? Number(search.part) : undefined;
  const practice = search.mode === "practice";
  return (
    <div className="section-space">
      <div className="stack library-heading">
        <Link className="text-link" href="/reading">
          ← Kho đề Reading
        </Link>
        <div className="actions">
          <Badge>{test.collectionTitle}</Badge>
          {test.isDemo && <Badge tone="demo">DEMO</Badge>}
        </div>
        <h1>{test.title}</h1>
        <p className="muted">
          {test.questionCount} câu · Phiên bản V{test.versionNo}
          {test.examYear
            ? " · Năm đề thi " + test.examYear
            : " · Chưa rõ năm đề"}
        </p>
      </div>
      <div className="configure-grid">
        <Configuration
          test={test}
          key={practice ? String(part ?? "practice") : "default"}
          practice={practice}
          part={practice && isPart(part) ? part : undefined}
        />
        <aside className="card stack">
          <h2>Cấu trúc đề</h2>
          {readingParts
            .filter((part) => test.partCounts[part])
            .map((part) => (
              <div className="sheet-row" key={part}>
                <strong>Part {part}</strong>
                <span>{test.partCounts[part]} câu</span>
              </div>
            ))}
          <p className="muted">
            Xuất bản{" "}
            {new Intl.DateTimeFormat("vi-VN", {
              dateStyle: "medium",
              timeZone: "Asia/Ho_Chi_Minh",
            }).format(new Date(test.publishedAt))}
          </p>
        </aside>
      </div>
      <ResumeList items={result.sessions} />
    </div>
  );
}
