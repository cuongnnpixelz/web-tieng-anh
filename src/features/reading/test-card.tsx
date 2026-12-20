import { Badge, ButtonLink } from "@/components/reading-ui";
import type { LibraryProgress } from "./catalog";
import { fullReady, type ResumableSession, type TestSummary } from "./contract";
import "./catalog-cr10.css";

export function TestCard({
  test,
  progress,
  sessions = [],
}: {
  test: TestSummary;
  progress?: LibraryProgress;
  sessions?: ResumableSession[];
}) {
  const path = "/reading/" + test.id;
  const full = fullReady(test);
  const ownSessions = sessions.filter((item) => item.testId === test.id);
  const active = ownSessions.find(
    (item) => item.status === "in_progress" || item.status === "paused",
  );
  const submitted = ownSessions.find((item) => item.status === "locked");
  const completed = (progress?.completed ?? 0) > 0;
  const status = active
    ? "in_progress"
    : submitted
      ? "submitted"
      : completed
        ? "completed"
        : "unstarted";
  return (
    <article className="card test-card">
      <div className="test-card-heading">
        <h3>{test.title}</h3>
        {test.isDemo && <Badge tone="demo">DEMO</Badge>}
      </div>
      <p className="test-meta">
        {test.questionCount} câu
        {test.durationMinutes ? " · " + test.durationMinutes + " phút" : ""}
      </p>
      <p className="cr10-catalog-status" data-status={status}>
        {active
          ? "Đang làm"
          : submitted
            ? "Đã nộp · Chờ kết quả"
            : completed
              ? "Đã hoàn thành"
              : "Chưa làm"}
      </p>
      <div className="test-card-actions">
        <ButtonLink
          href={path + "?mode=practice"}
          aria-label={"Luyện tập · " + test.title}
        >
          Luyện tập
        </ButtonLink>
        {(full || test.presets.length > 0) && (
          <ButtonLink
            variant="outline"
            href={path + "?mode=mock"}
            aria-label={"Thi thử · " + test.title}
          >
            Thi thử
          </ButtonLink>
        )}
      </div>
    </article>
  );
}
