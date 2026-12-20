import Link from "next/link";
import { Badge } from "@/components/reading-ui";
import { WorkspaceIcon } from "@/components/workspace-icon";
import { modeLabels } from "./contract";
import { readingNumber } from "./question-number";
import {
  reviewFilters,
  scoreLabels,
  type PartResult,
  type QuestionScore,
  type Result,
  type ScoreState,
} from "./result-contract";
import { ReloadResult } from "./result-actions";
import { ResultNextActions } from "./result-next-actions";
import {
  ResultQuestionPanel,
  resultQuestionHref,
  type ResultQuestionSelection,
} from "./result-question-panel";

const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  dateStyle: "medium",
  timeStyle: "short",
});

const scoreIcons = {
  correct: "check",
  incorrect: "x",
  unanswered: "minus",
} as const;

function ScoreCount({
  state,
  count,
  total,
  href,
  selected,
}: {
  state: ScoreState;
  count: number;
  total?: number;
  href?: string;
  selected?: boolean;
}) {
  const value = (
    <>
      <WorkspaceIcon name={scoreIcons[state]} />
      {count}
      {total === undefined ? null : `/${total}`}
    </>
  );
  return (
    <div className="card">
      <dt>
        {state === "unanswered" ? scoreLabels.unanswered : reviewFilters[state]}
      </dt>
      <dd className={"result-count-" + state}>
        {href && count > 0 ? (
          <Link
            className="result-count-link"
            href={href}
            prefetch={false}
            aria-current={selected ? "true" : undefined}
            aria-label={`Xem ${count} ${reviewFilters[state].toLowerCase()}`}
          >
            {value}
          </Link>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

export function ResultSummary({
  result,
  parts,
  questions,
  selection,
  unsynced,
}: {
  result: Result;
  parts: PartResult[];
  questions?: QuestionScore[] | "unavailable";
  selection?: ResultQuestionSelection;
  unsynced?: boolean;
}) {
  const { counts, estimatedReading } = result;
  const seconds = Math.floor(result.durationMs / 1000);
  const filterHref = (filter: ScoreState) =>
    Array.isArray(questions)
      ? resultQuestionHref(result.id, { unsynced, filter })
      : undefined;
  return (
    <div className="result-layout reading-result">
      <header className="result-hero card">
        <div className="stack">
          <div className="actions">
            <Badge>{modeLabels[result.mode]}</Badge>
            {result.isDemo && <Badge tone="demo">DEMO</Badge>}
          </div>
          <h1>Hoàn thành bài thi</h1>
          <p className="result-test-title">{result.testTitle}</p>
          <p className="muted">
            {date.format(new Date(result.startedAt))} ·{" "}
            {Math.floor(seconds / 60)} phút {seconds % 60} giây
          </p>
        </div>
        <div className="result-score">
          <p>
            {estimatedReading === null ? "Điểm thô" : "Điểm Reading ước tính"}
          </p>
          <strong>
            {estimatedReading ?? counts.correct}{" "}
            <small>/ {estimatedReading === null ? counts.total : 495}</small>
          </strong>
          {estimatedReading !== null && result.conversionSource && (
            <small>{result.conversionSource}</small>
          )}
          {estimatedReading === null && result.mode === "full_reading" && (
            <small>Chưa có bảng quy đổi phù hợp cho lượt làm này.</small>
          )}
        </div>
      </header>

      <dl className="result-stats" aria-label="Thống kê bài làm">
        <ScoreCount
          state="correct"
          count={counts.correct}
          total={counts.total}
          href={filterHref("correct")}
          selected={selection?.filter === "correct"}
        />
        <ScoreCount
          state="incorrect"
          count={counts.incorrect}
          href={filterHref("incorrect")}
          selected={selection?.filter === "incorrect"}
        />
        <ScoreCount
          state="unanswered"
          count={counts.unanswered}
          href={filterHref("unanswered")}
          selected={selection?.filter === "unanswered"}
        />
        <div className="card">
          <dt>Độ chính xác</dt>
          <dd>{percent.format(counts.accuracyPct)}%</dd>
        </div>
      </dl>

      {questions && (
        <section
          className="card stack"
          aria-labelledby="result-question-grid-title"
        >
          <h2 id="result-question-grid-title">Bảng câu hỏi</h2>
          {questions === "unavailable" ? (
            <>
              <p className="muted">Chưa tải được kết quả từng câu.</p>
              <ReloadResult id={result.id} unsynced={unsynced} />
            </>
          ) : (
            <>
              <ul className="result-question-legend" role="list">
                {Object.entries(scoreLabels).map(([state, label]) => (
                  <li key={state}>
                    <span aria-hidden="true" data-score={state} />
                    {label}
                  </li>
                ))}
              </ul>
              {parts.map(({ part }) => {
                const items = questions.filter((item) => item.part === part);
                return (
                  <div className="result-question-group" key={part}>
                    <h3 id={"result-question-part-" + part}>
                      Part {part} <small>{items.length} câu</small>
                    </h3>
                    <ul
                      className="result-question-grid"
                      role="list"
                      aria-labelledby={"result-question-part-" + part}
                    >
                      {items.map(({ position, ordinal, state }) => {
                        const number = readingNumber(ordinal);
                        return (
                          <li key={position} data-score={state}>
                            <Link
                              href={resultQuestionHref(result.id, {
                                unsynced,
                                position,
                              })}
                              prefetch={false}
                              aria-current={
                                selection?.active.position === position
                                  ? "true"
                                  : undefined
                              }
                              aria-label={`Câu ${number}, ${scoreLabels[state]}`}
                            >
                              {number}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </>
          )}
        </section>
      )}

      {selection && (
        <ResultQuestionPanel
          id={result.id}
          selection={selection}
          unsynced={unsynced}
        />
      )}

      <section className="card stack">
        <h2>Kết quả theo Part</h2>
        <div className="result-parts">
          {parts.map(({ part, counts: data }) => (
            <div key={part} className="result-part">
              <div className="section-title">
                <h3>Part {part}</h3>
                <p>
                  {data.correct}/{data.total} đúng (
                  {percent.format(data.accuracyPct)}%)
                </p>
              </div>
              <meter
                min={0}
                max={data.total}
                value={data.correct}
                aria-label={"Số câu đúng Part " + part}
              />
            </div>
          ))}
        </div>
      </section>

      <ResultNextActions resultId={result.id} />
    </div>
  );
}
