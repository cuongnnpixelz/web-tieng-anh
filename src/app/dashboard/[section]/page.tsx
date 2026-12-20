import { notFound } from "next/navigation";
import { StateCard } from "@/components/reading-ui";
import { VocabularyBasket } from "@/features/dictionary/vocabulary-basket";
import { StudyNotebook } from "@/features/reading/study-notebook";
import {
  AnalyticsPanel,
  History,
  LearningNav,
  Notebook,
} from "@/features/learning/components";
import {
  notebookLabels,
  pageFilters,
  type NotebookKind,
} from "@/features/learning/model";
import {
  analyticsData,
  historyData,
  notebookData,
  withLearning,
} from "@/features/learning/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Học tập Reading", robots: { index: false } };
export default async function LearningSection({
  params,
  searchParams,
}: PageProps<"/dashboard/[section]">) {
  const { section } = await params;
  const isNotebook = Object.hasOwn(notebookLabels, section);
  if (section !== "analytics" && section !== "history" && !isNotebook)
    notFound();
  const title =
    section === "analytics"
      ? "Thống kê và tiến độ"
      : section === "history"
        ? "Lịch sử làm bài"
        : notebookLabels[section as NotebookKind];
  const query = await searchParams;
  const sourceTest =
    typeof query.sourceTest === "string" &&
    /^(unclassified|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(
      query.sourceTest,
    )
      ? query.sourceTest
      : "";
  const sourcePart =
    sourceTest &&
    sourceTest !== "unclassified" &&
    typeof query.sourcePart === "string" &&
    /^[1-7]$/.test(query.sourcePart)
      ? query.sourcePart
      : "";
  const filters = pageFilters(query);
  const content =
    filters &&
    (await withLearning(async (query) => {
      if (section === "analytics")
        return (
          <AnalyticsPanel
            stats={await analyticsData(query, filters)}
            filters={filters}
          />
        );
      if (section === "history")
        return (
          <History data={await historyData(query, filters)} filters={filters} />
        );
      const notebook = section as NotebookKind;
      return (
        <Notebook
          view={notebook}
          data={await notebookData(query, notebook, filters)}
          filters={filters}
        />
      );
    }).catch(() => null));
  return (
    <div className="stack">
      <h1>{title}</h1>
      <LearningNav />
      {section === "vocabulary" && (
        <VocabularyBasket
          key={`${sourceTest}:${sourcePart}`}
          initialTest={sourceTest}
          initialPart={sourcePart}
        />
      )}
      {section === "saved-questions" && <StudyNotebook />}
      {content ?? (
        <StateCard title="Chưa tải được dữ liệu" error>
          Kiểm tra bộ lọc hoặc tải lại trang.
        </StateCard>
      )}
    </div>
  );
}
