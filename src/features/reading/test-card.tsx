import Link from "next/link";
import { Badge, ButtonLink } from "@/components/reading-ui";
import type { LibraryProgress } from "./catalog";
import {
  fullReady,
  modeLabels,
  readingParts,
  type ResumableSession,
  type TestSummary,
} from "./contract";
import "./catalog-cr10.css";

const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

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
  const completed = Math.max(0, progress?.completed ?? 0);
  const status = active
    ? "in_progress"
    : submitted
      ? "submitted"
      : completed
        ? "completed"
        : "unstarted";
  return (
    <article className="card test-card stack">
      <div className="section-title">
        <p className="muted">
          {test.collectionTitle} ·{" "}
          {test.examYear ? "Năm " + test.examYear : "Chưa rõ năm đề"}
        </p>
        {test.isDemo && <Badge tone="demo">DEMO</Badge>}
      </div>
      <h3>{test.title}</h3>
      <p className="cr10-catalog-status" data-status={status}>
        {active
          ? "Đang làm"
          : submitted
            ? "Đã nộp · Chờ kết quả"
            : completed
              ? "Đã hoàn thành"
              : "Chưa làm"}
      </p>
      <p className="test-meta">
        {test.questionCount} câu ·{" "}
        {test.durationMinutes ? test.durationMinutes + " phút" : "Tùy chọn giờ"}{" "}
        · V{test.versionNo}
      </p>
      <p className="test-progress">
        {completed ? completed + " lượt hoàn thành" : "Chưa có lượt hoàn thành"}
        {progress?.latest_accuracy != null && (
          <>
            {" "}
            · Lần gần nhất {percent.format(Number(progress.latest_accuracy))}%
          </>
        )}
      </p>
      {active && (
        <p className="muted">
          {modeLabels[active.mode]} · {active.answered}/{active.total} câu đã
          lưu
          {active.status === "paused" && " · Đang tạm dừng"}
        </p>
      )}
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
        {active && (
          <ButtonLink
            prefetch={false}
            href={"/exam/" + active.id}
            aria-label={"Tiếp tục " + test.title}
          >
            Tiếp tục làm bài
          </ButtonLink>
        )}
        {submitted && !active && (
          <ButtonLink prefetch={false} href={"/results/" + submitted.id}>
            Xem trạng thái chấm
          </ButtonLink>
        )}
        <ButtonLink
          variant={active || submitted ? "outline" : "primary"}
          href={path}
          aria-label={"Chọn đề " + test.title}
        >
          {completed
            ? "Làm lại đề"
            : active || submitted
              ? "Cấu hình lượt mới"
              : full
                ? "Full Reading"
                : "Luyện tập"}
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
