import Link from "next/link";
import { Button } from "@/components/reading-ui";
import { AiFeedback } from "./ai-ui";
import { readingNumber } from "./question-number";
import { QuestionReview } from "./question-review";
import {
  reviewFilters,
  scoreLabels,
  type QuestionScore,
  type ReviewWindow,
  type ScoreState,
} from "./result-contract";
import type { submittedQuestionPreview } from "./result-server";
import { SubmittedPassages, SubmittedQuestion } from "./submitted-exam";

export type ResultQuestionSelection = {
  active: QuestionScore;
  filter?: ScoreState;
  matches?: QuestionScore[];
  detail: ReviewWindow | Awaited<ReturnType<typeof submittedQuestionPreview>>;
};

export function resultQuestionHref(
  id: string,
  options: {
    unsynced?: boolean;
    filter?: ScoreState;
    position?: number;
  },
) {
  const search = new URLSearchParams();
  if (options.unsynced) search.set("unsynced", "1");
  if (options.filter) search.set("filter", options.filter);
  if (options.position) search.set("position", String(options.position));
  const query = search.size ? `?${search}` : "";
  const anchor = options.position
    ? "result-selected-question"
    : options.filter
      ? "result-question-detail"
      : "result-question-grid-title";
  return `/results/${id}${query}#${anchor}`;
}

export function ResultQuestionPanel({
  id,
  selection,
  unsynced,
}: {
  id: string;
  selection: ResultQuestionSelection;
  unsynced?: boolean;
}) {
  const { active, detail, filter, matches } = selection;
  const preview = detail && "kind" in detail ? detail : null;
  const review = detail && "items" in detail ? detail : null;
  const question = review?.content.questions.find(
    (item) => item.position === active.position,
  );
  const info = review?.items.find((item) => item.questionId === question?.id);
  const complete = question && info;
  const passages = preview?.passages ?? review?.content.passages ?? [];

  return (
    <section
      id="result-question-detail"
      className="card stack review-pane"
      aria-labelledby="result-question-detail-title"
      tabIndex={-1}
    >
      <div className="section-title">
        <h2 id="result-question-detail-title">
          {filter && matches
            ? `${reviewFilters[filter]} (${matches.length})`
            : "Chi tiết câu hỏi"}
        </h2>
        <div className="actions">
          {complete && (
            <Link
              className="text-link"
              href={`/results/${id}/review?position=${active.position}`}
              prefetch={false}
            >
              Mở trong Chữa đề (2 cột)
            </Link>
          )}
          <Link href={resultQuestionHref(id, { unsynced })} prefetch={false}>
            Đóng chi tiết
          </Link>
        </div>
      </div>

      {matches && (
        <ul
          className="result-question-grid result-question-matches"
          role="list"
          aria-labelledby="result-question-detail-title"
        >
          {matches.map((item) => (
            <li key={item.position} data-score={item.state}>
              <Link
                href={resultQuestionHref(id, {
                  unsynced,
                  filter,
                  position: item.position,
                })}
                prefetch={false}
                aria-current={
                  item.position === active.position ? "true" : undefined
                }
                aria-label={`Câu ${readingNumber(item.ordinal)}, ${scoreLabels[item.state]}`}
              >
                {readingNumber(item.ordinal)}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div id="result-selected-question" className="stack" tabIndex={-1}>
        {preview && (
          <SubmittedQuestion
            question={preview.question}
            answer={preview.answer}
            flagged={preview.flagged}
          />
        )}
        {question && info && (
          <>
            <QuestionReview question={question} info={info} translated={false} />
            {!info.explanation?.trim() &&
              !info.explanationTranslationVi?.trim() && (
                <AiFeedback
                  scope="result"
                  id={id}
                  position={active.position}
                  autoGenerate={false}
                />
              )}
          </>
        )}
        <SubmittedPassages passages={passages} />

        {!complete && (
          <form
            action={`/results/${id}#result-selected-question`}
            method="get"
            className="stack"
          >
            {preview ? (
              <p>
                Đáp án đúng và lời giải sẽ hiện sau khi lượt thi thử khác kết
                thúc.
              </p>
            ) : (
              <p role="alert">Chưa tải được nội dung câu này.</p>
            )}
            <input type="hidden" name="position" value={active.position} />
            {filter && <input type="hidden" name="filter" value={filter} />}
            {unsynced && <input type="hidden" name="unsynced" value="1" />}
            <Button type="submit" variant="outline">
              {preview ? "Tải lại lời giải" : "Tải lại câu hỏi"}
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
