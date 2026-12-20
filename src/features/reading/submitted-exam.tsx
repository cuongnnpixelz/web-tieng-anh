import Link from "next/link";
import { Button, ButtonLink } from "@/components/reading-ui";
import {
  modeLabels,
  type ExamPassage,
  type ExamQuestion,
  type Option,
} from "./contract";
import { readingNumber } from "./question-number";
import type { submittedExam } from "./result-server";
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
  const { result, attempt, active, content, currentQuestion: question } = data;
  const answer = attempt.answers[active.position];
  const index = attempt.manifest.findIndex(
    (item) => item.position === active.position,
  );
  const path = "/results/" + result.id + "/review";
  const atPosition = (position: number) => path + "?position=" + position;
  const previous = attempt.manifest[index - 1];
  const next = attempt.manifest[index + 1];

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
      <div className="notice actions">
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
      <details className="card review-navigator">
        <summary>Danh sách câu ({attempt.manifest.length})</summary>
        <nav className="result-questions" aria-label="Đi đến câu">
          {attempt.manifest.map((item) => (
            <Link
              key={item.position}
              className="result-number"
              href={atPosition(item.position)}
              prefetch={false}
              aria-current={
                item.position === active.position ? "step" : undefined
              }
              aria-label={"Câu " + readingNumber(item.ordinal)}
            >
              {readingNumber(item.ordinal)}
            </Link>
          ))}
        </nav>
      </details>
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
            flagged={attempt.flags.includes(active.position)}
          />
          <nav className="actions" aria-label="Chuyển câu">
            {previous && (
              <ButtonLink
                variant="outline"
                href={atPosition(previous.position)}
              >
                Câu trước
              </ButtonLink>
            )}
            {next && (
              <ButtonLink variant="outline" href={atPosition(next.position)}>
                Câu tiếp
              </ButtonLink>
            )}
          </nav>
        </section>
      </div>
    </div>
  );
}
