import type { ReactNode } from "react";
import { Bookmark } from "@/features/learning/actions";
import type { ExamQuestion, Option } from "./contract";
import { readingNumber } from "./question-number";
import { scoreLabels, type Explanation } from "./result-contract";

const letter = (option: Option) => "ABCD"[option - 1];

export function QuestionReview({
  question,
  info,
  translated,
  bookmark,
  evidence,
  hasAiExplanation = false,
}: {
  question: ExamQuestion;
  info: Explanation;
  translated: boolean;
  evidence?: ReactNode;
  bookmark?: { id: string; questions: string[]; vocabulary: string[] };
  hasAiExplanation?: boolean;
}) {
  return (
    <div className="stack" data-review-question={question.position}>
      <p className="eyebrow">Part {question.part}</p>
      <div className="section-title">
        <h2 tabIndex={-1} id={"review-question-heading-" + question.position}>
          Câu {readingNumber(question.ordinal)}
        </h2>
        <div className="actions">
          <span className="result-tag" data-score={info.state}>
            {scoreLabels[info.state]}
          </span>
          {bookmark && (
            <Bookmark
              key={question.id}
              resultId={bookmark.id}
              id={question.id}
              initialSaved={bookmark.questions.includes(question.id)}
            />
          )}
        </div>
      </div>
      <p
        className="question-stem"
        lang="en"
        data-dictionary-field="prompt"
        data-question-id={question.id}
      >
        {question.prompt}
      </p>
      <p className="review-answer-summary">
        Bạn chọn{" "}
        <strong>
          {info.selectedOption === null
            ? "Bỏ trống"
            : letter(info.selectedOption)}
        </strong>
        {" · "}Đáp án đúng <strong>{letter(info.correctOption)}</strong>
      </p>
      <ol className="review-options">
        {question.options.map((option) => {
          const extra = info.optionExplanations.find(
            (item) => item.ordinal === option.ordinal,
          );
          const correct = option.ordinal === info.correctOption;
          const selected = option.ordinal === info.selectedOption;
          return (
            <li
              key={option.ordinal}
              className="review-option"
              data-score={
                correct ? "correct" : selected ? "incorrect" : undefined
              }
            >
              <div className="review-option-line">
                <strong>{letter(option.ordinal)}</strong>
                <span
                  lang="en"
                  data-dictionary-field={`option:${option.ordinal}`}
                  data-question-id={question.id}
                >
                  {option.body}
                </span>
                <div className="actions">
                  {correct && <small>Đáp án đúng</small>}
                  {selected && <small>Bạn chọn</small>}
                </div>
              </div>
              {translated && extra?.translationVi && (
                <p>{extra.translationVi}</p>
              )}
              {extra?.text && <p>{extra.text}</p>}
            </li>
          );
        })}
      </ol>
      <details className="review-enrichment" key={question.id} open>
        <summary>Giải thích</summary>
        <div className="stack review-explanation-content">
          {evidence}
          {(info.explanation || !hasAiExplanation) && (
            <p>
              {info.explanation || "Chưa có lời giải biên soạn cho câu này."}
            </p>
          )}
          {info.grammar && (
            <>
              <h3>Ngữ pháp và cấu trúc</h3>
              <p>{info.grammar}</p>
            </>
          )}
          {info.vocabulary.length > 0 && (
            <details className="review-supplement">
              <summary>Từ vựng</summary>
              <dl className="review-vocabulary">
                {info.vocabulary.map((item) => (
                  <div key={item.id}>
                    <dt>
                      <strong lang="en">{item.term}</strong>
                      {item.partOfSpeech && <i> · {item.partOfSpeech}</i>}
                    </dt>
                    <dd>{item.meaningVi || "Chưa có nghĩa tiếng Việt."}</dd>
                    {item.example && <dd lang="en">{item.example}</dd>}
                    {item.context && <dd>{item.context}</dd>}
                    {bookmark && (
                      <dd>
                        <Bookmark
                          resultId={bookmark.id}
                          id={item.id}
                          vocabulary
                          initialSaved={bookmark.vocabulary.includes(item.id)}
                        />
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            </details>
          )}
          {translated &&
            (info.translationVi || info.explanationTranslationVi) && (
              <section
                id="review-question-translation"
                className="review-translation stack"
              >
                {info.translationVi && (
                  <>
                    <h3>Dịch câu hỏi</h3>
                    <p>{info.translationVi}</p>
                  </>
                )}
                {info.explanationTranslationVi && (
                  <>
                    <h3>Dịch lời giải</h3>
                    <p>{info.explanationTranslationVi}</p>
                  </>
                )}
              </section>
            )}
        </div>
      </details>
    </div>
  );
}
