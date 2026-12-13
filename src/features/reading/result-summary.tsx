import Link from "next/link";
import { Badge, ButtonLink } from "@/components/reading-ui";
import { modeLabels } from "./contract";
import {
  scoreLabels,
  type PartResult,
  type QuestionResult,
  type Result,
} from "./result-contract";
import { RepeatActions } from "./result-actions";
import { readingNumber } from "./question-number";

const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  dateStyle: "medium",
  timeStyle: "short",
});

export function ResultSummary({
  result,
  parts,
  questions,
}: {
  result: Result;
  parts: PartResult[];
  questions: QuestionResult[];
}) {
  const review = "/results/" + result.id + "/review";
  const { counts } = result;
  const seconds = Math.floor(result.durationMs / 1000);
  return (
    <div className="result-layout">
      <section className="result-hero card">
        <div className="stack">
          <div className="actions">
            <Badge>{modeLabels[result.mode]}</Badge>
            {result.isDemo && <Badge tone="demo">DEMO</Badge>}
          </div>
          <h1>{result.testTitle}</h1>
          <p className="muted">
            {date.format(new Date(result.startedAt))} ·{" "}
            {Math.floor(seconds / 60)} phút {seconds % 60} giây
          </p>
          <div className="actions">
            <ButtonLink prefetch={false} href={review}>
              Chữa toàn bộ đề
            </ButtonLink>
            {counts.incorrect > 0 && (
              <ButtonLink
                prefetch={false}
                variant="outline"
                href={review + "?filter=incorrect"}
              >
                Chữa câu sai
              </ButtonLink>
            )}
            {counts.unanswered > 0 && (
              <ButtonLink
                prefetch={false}
                variant="outline"
                href={review + "?filter=unanswered"}
              >
                Chữa câu bỏ trống
              </ButtonLink>
            )}
          </div>
        </div>
        <div className="result-score">
          <span>Điểm thô</span>
          <strong>
            {counts.correct}
            <small> / {counts.total}</small>
          </strong>
          <p>{percent.format(counts.accuracyPct)}% chính xác</p>
          {result.estimatedReading !== null ? (
            <div className="result-estimate">
              <strong>
                {result.estimatedReading} <small>/ 495</small>
              </strong>
              <p>Điểm Reading ước tính</p>
              <small>{result.conversionSource}</small>
            </div>
          ) : (
            result.mode === "full_reading" && (
              <p className="muted">
                Chưa có bảng quy đổi phù hợp cho lượt làm này.
              </p>
            )
          )}
        </div>
      </section>
      <section aria-label="Tổng kết bài làm" className="result-metrics">
        {(["correct", "incorrect", "unanswered"] as const).map((status) => (
          <div className="card result-metric" key={status} data-score={status}>
            <p>{scoreLabels[status]}</p>
            <strong>{counts[status]}</strong>
          </div>
        ))}
      </section>
      <section className="card stack">
        <h2>Kết quả theo Part</h2>
        <div className="result-parts">
          {parts.map(({ part, counts: data }) => (
            <section key={part} className="result-part stack">
              <div className="section-title">
                <h3>Part {part}</h3>
                <strong>{percent.format(data.accuracyPct)}%</strong>
              </div>
              <meter
                min={0}
                max={data.total}
                value={data.correct}
                aria-label={"Số câu đúng Part " + part}
              />
              <p>
                {data.correct}/{data.total} đúng · {data.incorrect} sai ·{" "}
                {data.unanswered} bỏ trống
              </p>
            </section>
          ))}
        </div>
      </section>
      <section className="card stack">
        <div className="section-title">
          <h2>Danh sách câu</h2>
          <p className="muted">✓ Đúng · × Sai · ○ Bỏ trống · ⚑ Đánh dấu</p>
        </div>
        <nav className="result-questions" aria-label="Chữa từng câu">
          {questions.map((item) => (
            <Link
              prefetch={false}
              key={item.questionId}
              className="result-number"
              data-score={item.state}
              href={review + "?position=" + item.position}
              aria-label={
                "Câu " +
                readingNumber(item.ordinal) +
                ", " +
                scoreLabels[item.state] +
                (item.flagged ? ", đã đánh dấu" : "")
              }
            >
              {readingNumber(item.ordinal)}{" "}
              <span aria-hidden="true">
                {item.state === "correct"
                  ? "✓"
                  : item.state === "incorrect"
                    ? "×"
                    : "○"}
                {item.flagged && "⚑"}
              </span>
            </Link>
          ))}
        </nav>
      </section>
      <div className="actions">
        <RepeatActions id={result.id} canRetryWrong={result.canRetryWrong} />
        <ButtonLink variant="outline" href="/reading">
          Quay lại kho đề
        </ButtonLink>
      </div>
    </div>
  );
}
