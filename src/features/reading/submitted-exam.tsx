import { Button, ButtonLink } from "@/components/reading-ui";
import {
  modeLabels,
  type ExamPassage,
  type ExamQuestion,
  type Option,
} from "./contract";
import { readingNumber } from "./question-number";
import type { submittedExam } from "./result-server";
import {
  ReviewQuestionDrawer,
  type ReviewDrawerItem,
} from "./review-question-drawer";
import { StructuredContent } from "./structured-content";

type SubmittedExam = NonNullable<Awaited<ReturnType<typeof submittedExam>>>;

export function SubmittedPassages({ passages }: { passages: ExamPassage[] }) {
  return passages.map((passage) => (
    <article className="reading-paper stack" key={passage.id}>
      {passage.title && <h3>{passage.title}</h3>}
      <div lang="en">
        <StructuredContent blocks={passage.blocks} />
      </div>
    </article>
  ));
}

export function SubmittedQuestion({
  question,
  answer,
  flagged,
}: {
  question: ExamQuestion;
  answer?: Option;
  flagged: boolean;
}) {
  return (
    <div className="stack" data-submitted-question={question.position}>
      <p className="eyebrow">Part {question.part}</p>
      <h2 id="submitted-question-title">
        Câu {readingNumber(question.ordinal)}
      </h2>
      <p className="question-prompt" lang="en">
        {question.prompt}
      </p>
      <fieldset key={question.id} className="field-group exam-options" disabled>
        <legend className="sr-only">Các lựa chọn trong bài đã nộp</legend>
        {question.options.map((option) => (
          <label className="exam-option" key={option.ordinal}>
            <input
              type="radio"
              name="submitted-option"
              defaultChecked={answer === option.ordinal}
            />
            <span className="option-letter">
              {String.fromCharCode(64 + option.ordinal)}
            </span>
            <span className="exam-option-content" lang="en">
              {option.body}
            </span>
          </label>
        ))}
      </fieldset>
      <p>
        {answer === undefined
          ? "Bạn bỏ trống câu này."
          : "Bạn đã chọn " + String.fromCharCode(64 + answer) + "."}
      </p>
      {flagged && <p>Đã đánh dấu</p>}
    </div>
  );
}

export function SubmittedExam({ data }: { data: SubmittedExam }) {
  const {
    result,
    attempt,
    active,
    content,
    currentQuestion: question,
    scores,
  } = data;
  const answer = attempt.answers[active.position];
  const index = attempt.manifest.findIndex(
    (item) => item.position === active.position,
  );
  const path = "/results/" + result.id + "/review";
  const atPosition = (position: number) => path + "?position=" + position;
  const previous = attempt.manifest[index - 1];
  const next = attempt.manifest[index + 1];
  const scoreMap = new Map(scores.map((item) => [item.position, item.state]));
  const flagSet = new Set(attempt.flags);
  const drawerItems: ReviewDrawerItem[] = attempt.manifest.map((item) => ({
    position: item.position,
    ordinal: item.ordinal,
    part: item.part,
    state: scoreMap.get(item.position),
    flagged: flagSet.has(item.position),
  }));

  return (
    <div className="result-layout review-layout">
      <header className="section-title review-heading">
        <div className="stack">
          <h1>Xem lại bài đã nộp</h1>
          <p className="muted">
            {result.testTitle} · {modeLabels[result.mode]}
          </p>
        </div>
        <ButtonLink variant="outline" href={"/results/" + result.id}>
          Về kết quả
        </ButtonLink>
      </header>
      <div className="submitted-notice-bar" role="status">
        <p>
          Đáp án đúng và lời giải hiện sau khi lượt thi thử đang mở kết thúc.
        </p>
        <form action={path} method="get">
          <input type="hidden" name="position" value={active.position} />
          <Button variant="outline" type="submit">
            Tải lại lời giải
          </Button>
        </form>
      </div>
      <div className="review-split" data-passage={content.passages.length > 0}>
        {content.passages.length > 0 && (
          <div className="review-pane stack" aria-label="Đoạn văn">
            <SubmittedPassages passages={content.passages} />
          </div>
        )}
        <section
          className="card stack review-pane"
          aria-labelledby="submitted-question-title"
        >
          <SubmittedQuestion
            question={question}
            answer={answer}
            flagged={flagSet.has(active.position)}
          />
        </section>
      </div>
      <ReviewQuestionDrawer
        items={drawerItems}
        activePosition={active.position}
        activePart={active.part}
        activeOrdinal={active.ordinal}
        counts={result.counts}
        previousHref={previous ? atPosition(previous.position) : undefined}
        nextHref={next ? atPosition(next.position) : undefined}
        hrefPrefix={path + "?position="}
      />
    </div>
  );
}
