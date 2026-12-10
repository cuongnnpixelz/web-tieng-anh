import Link from "next/link";
import { Badge, ButtonLink } from "@/components/reading-ui";
import type { LibraryProgress } from "./catalog";
import { fullReady, readingParts, type TestSummary } from "./contract";

const year = new Intl.DateTimeFormat("vi-VN", {
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});
const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function TestCard({
  test,
  progress,
}: {
  test: TestSummary;
  progress?: LibraryProgress;
}) {
  const path = "/reading/" + test.id;
  const full = fullReady(test);
  return (
    <article className="card test-card stack">
      <div className="section-title">
        <p className="muted">
          {test.collectionTitle} · {year.format(new Date(test.publishedAt))}
        </p>
        {test.isDemo && <Badge tone="demo">DEMO</Badge>}
      </div>
      <h3>{test.title}</h3>
      <p className="test-meta">
        {test.questionCount} câu ·{" "}
        {test.durationMinutes ? test.durationMinutes + " phút" : "Tùy chọn giờ"}{" "}
        · V{test.versionNo}
      </p>
      <p className="test-progress">
        {progress
          ? progress.completed + " lượt hoàn thành"
          : "Chưa có lượt hoàn thành"}
        {progress?.latest_accuracy != null && (
          <>
            {" "}
            · Lần gần nhất {percent.format(Number(progress.latest_accuracy))}%
          </>
        )}
      </p>
      <div className="test-part-links" aria-label="Luyện nhanh từng Part">
        {readingParts
          .filter((part) => test.partCounts[part])
          .map((part) => (
            <Link
              href={path + "?mode=practice&part=" + part}
              key={part}
              aria-label={"Luyện Part " + part + " · " + test.title}
            >
              Part {part}
            </Link>
          ))}
      </div>
      <div className="test-card-actions">
        <ButtonLink href={path} aria-label={"Chọn đề " + test.title}>
          {full ? "Full Reading" : "Luyện tập"}
        </ButtonLink>
        {full && (
          <ButtonLink variant="outline" href={path + "?mode=practice"}>
            Luyện tập
          </ButtonLink>
        )}
      </div>
    </article>
  );
}
