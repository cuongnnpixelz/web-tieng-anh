"use client";

import { memo, useRef } from "react";
import { Button, Tooltip } from "@/components/reading-ui";
import { StructuredContent } from "./structured-content";
import {
  readingParts,
  type ExamPassage,
  type ExamQuestion,
  type ManifestEntry,
  type Option,
} from "./contract";
import type { Part } from "@/features/imports/content-contract";

const passageTypes: Record<string, string> = {
  email: "Email",
  notice: "Thông báo",
  advertisement: "Quảng cáo",
  article: "Bài viết",
  schedule: "Lịch trình",
  form: "Biểu mẫu",
  text: "Văn bản",
};

export const PassagePanel = memo(function PassagePanel({
  passages,
}: {
  passages: ExamPassage[];
}) {
  const targetIds = useRef<Map<string, HTMLElement>>(new Map());
  const panel = useRef<HTMLElement>(null);
  function jump(id: string) {
    const target = targetIds.current.get(id);
    if (!target) return;
    const container = panel.current;
    if (container && container.scrollHeight > container.clientHeight)
      container.scrollTop +=
        target.getBoundingClientRect().top -
        container.getBoundingClientRect().top -
        20;
    else target.scrollIntoView({ block: "start" });
    target.focus({ preventScroll: true });
  }
  return (
    <section
      className="exam-pane passage-pane"
      ref={panel}
      tabIndex={0}
      id="exam-passages"
      aria-label="Đoạn văn"
    >
      <div className="stack">
        <div className="section-title">
          <h2>Đoạn văn</h2>
          {passages.length > 1 && (
            <p className="muted">{passages.length} văn bản</p>
          )}
        </div>
        {passages.length > 1 && (
          <nav className="passage-jumps" aria-label="Chuyển văn bản">
            {passages.map((passage) => (
              <Button
                variant="outline"
                key={passage.id}
                onClick={() => jump(passage.id)}
              >
                Văn bản {passage.order}
              </Button>
            ))}
          </nav>
        )}
        {passages.map((passage) => (
          <article
            className="reading-paper"
            tabIndex={-1}
            key={passage.id}
            ref={(element) => {
              if (element) targetIds.current.set(passage.id, element);
              else targetIds.current.delete(passage.id);
            }}
          >
            <p className="eyebrow">
              {passageTypes[passage.kind] ?? "Văn bản"}
              {passages.length > 1 && " · " + passage.order}
            </p>
            <h3>{passage.title}</h3>
            <StructuredContent blocks={passage.blocks} />
          </article>
        ))}
        <a className="mobile-jump text-link" href="#exam-question">
          Đến câu hỏi ↓
        </a>
      </div>
    </section>
  );
});

const completionLabels = {
  word: "Điền từ",
  phrase: "Điền cụm từ",
  sentence: "Điền câu",
};
export function QuestionPanel({
  question,
  answer,
  flagged,
  locked,
  choose,
  flag,
}: {
  question: ExamQuestion;
  answer: Option | undefined;
  flagged: boolean;
  locked: boolean;
  choose: (option: Option | null) => void;
  flag: () => void;
}) {
  return (
    <section className="stack" aria-labelledby="question-heading">
      <div className="question-top">
        <div>
          <p className="eyebrow">
            Part {question.part}
            {question.completionKind &&
              " · " + completionLabels[question.completionKind]}
          </p>
          <h2 id="question-heading" tabIndex={-1}>
            Câu {question.ordinal}
          </h2>
        </div>
        <Tooltip id="flag-shortcut" text="Phím F">
          <Button
            variant="outline"
            onClick={flag}
            disabled={locked}
            className="flag-button"
            aria-pressed={flagged}
            aria-describedby="flag-shortcut"
          >
            {flagged ? "Bỏ đánh dấu" : "Đánh dấu"}
          </Button>
        </Tooltip>
      </div>
      <p className="question-prompt" id="question-prompt">
        {question.prompt}
      </p>
      <fieldset
        className="field-group exam-options"
        aria-labelledby="question-prompt"
        disabled={locked}
      >
        <legend className="sr-only">Chọn đáp án</legend>
        {question.options.map((item) => (
          <label
            className="exam-option"
            key={item.ordinal}
            data-selected={answer === item.ordinal}
          >
            <input
              type="radio"
              name={"question-" + question.id}
              checked={answer === item.ordinal}
              onChange={() => choose(item.ordinal)}
            />
            <span className="option-letter" aria-hidden="true">
              {String.fromCharCode(64 + item.ordinal)}
            </span>
            <span>{item.body}</span>
          </label>
        ))}
      </fieldset>
      {answer !== undefined && (
        <Button
          variant="outline"
          className="clear-answer"
          disabled={locked}
          onClick={() => choose(null)}
        >
          Bỏ chọn đáp án
        </Button>
      )}
    </section>
  );
}

const NavigatorItem = memo(function NavigatorItem({
  position,
  ordinal,
  current,
  answered,
  flagged,
  jump,
}: {
  position: number;
  ordinal: number;
  current: boolean;
  answered: boolean;
  flagged: boolean;
  jump: (position: number) => void;
}) {
  return (
    <button
      type="button"
      className="navigator-item"
      data-answered={answered}
      data-flagged={flagged}
      aria-current={current ? "step" : undefined}
      aria-label={`Câu ${ordinal}, ${answered ? "đã trả lời" : "chưa trả lời"}${flagged ? ", đã đánh dấu" : ""}`}
      onClick={() => jump(position)}
    >
      {ordinal}
      {flagged && <span aria-hidden="true" className="flag-dot" />}
    </button>
  );
});

export function Navigator({
  manifest,
  active,
  answers,
  flags,
  totals,
  jump,
}: {
  manifest: ManifestEntry[];
  active: number;
  answers: Record<number, Option>;
  flags: ReadonlySet<number>;
  totals: Record<Part, { answered: number; total: number }>;
  jump: (position: number) => void;
}) {
  return (
    <div className="stack navigator-content">
      {readingParts.map((part) => {
        const stats = totals[part];
        return (
          <section
            className="navigator-part stack"
            key={part}
            aria-label={"Part " + part}
          >
            <div className="section-title">
              <strong>Part {part}</strong>
              <span className="muted">
                {stats.total
                  ? `${stats.answered}/${stats.total}`
                  : "Ngoài cấu hình"}
              </span>
            </div>
            {stats.total > 0 && (
              <div className="navigator-grid">
                {manifest
                  .filter((entry) => entry.part === part)
                  .map((entry) => (
                    <NavigatorItem
                      key={entry.position}
                      position={entry.position}
                      ordinal={entry.ordinal}
                      current={entry.position === active}
                      answered={answers[entry.position] !== undefined}
                      flagged={flags.has(entry.position)}
                      jump={jump}
                    />
                  ))}
              </div>
            )}
          </section>
        );
      })}
      <p className="navigator-legend">
        <span>
          <i className="legend-now" />
          Đang xem
        </span>
        <span>
          <i className="legend-answered" />
          Đã trả lời
        </span>
        <span>
          <i />
          Chưa trả lời
        </span>
        <span>
          <i className="legend-flagged" />
          Đã đánh dấu
        </span>
      </p>
    </div>
  );
}
