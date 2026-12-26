"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Button, Tooltip } from "@/components/reading-ui";
import { WorkspaceIcon } from "@/components/workspace-icon";
import { StructuredContent } from "./structured-content";
import { readingNumber } from "./question-number";
import {
  readingParts,
  type ExamPassage,
  type ExamQuestion,
  type ManifestEntry,
  type Option,
  type PassageTranslation,
  type PracticeCheck,
} from "./contract";
import type { Evidence } from "./result-contract";
import type { PassageEvidence } from "./evidence";
import type { Part } from "@/features/imports/content-contract";
import { useDictionaryEnabled } from "@/features/dictionary/dictionary-provider";

export const passageTypes: Record<string, string> = {
  email: "Email",
  letter: "Thư",
  memo: "Thông báo nội bộ",
  chat: "Tin nhắn",
  receipt: "Hóa đơn / Biên lai",
  invoice: "Hóa đơn / Biên lai",
  webpage: "Trang web",
  notice: "Thông báo",
  advertisement: "Quảng cáo",
  article: "Bài viết",
  schedule: "Lịch trình",
  form: "Biểu mẫu",
  text: "Văn bản",
};

export const compactPassageTypes: Record<string, string> = {
  email: "Email",
  letter: "Thư",
  memo: "Nội bộ",
  chat: "Tin nhắn",
  receipt: "Hóa đơn",
  invoice: "Hóa đơn",
  webpage: "Trang web",
  notice: "Thông báo",
  advertisement: "Quảng cáo",
  article: "Bài viết",
  schedule: "Lịch trình",
  form: "Biểu mẫu",
  text: "Văn bản",
};

export const PassagePanel = memo(function PassagePanel({
  passages,
  highlights,
  filledBlanks,
  translations,
}: {
  passages: ExamPassage[];
  highlights?: PassageEvidence[];
  filledBlanks?: ReadonlyMap<string, string>;
  translations?: PassageTranslation[];
}) {
  const targetIds = useRef<Map<string, HTMLElement>>(new Map());
  const panel = useRef<HTMLElement>(null);
  const [activePassageId, setActivePassageId] = useState<string | undefined>(
    passages[0]?.id,
  );
  useEffect(() => {
    setActivePassageId(passages[0]?.id);
  }, [passages]);
  function handleScroll() {
    if (passages.length <= 1) return;
    const container = panel.current;
    if (!container) return;
    const containerTop = container.getBoundingClientRect().top;
    let currentId = passages[0]?.id;
    for (const passage of passages) {
      const el = targetIds.current.get(passage.id);
      if (!el) continue;
      if (el.getBoundingClientRect().top - containerTop <= 96) {
        currentId = passage.id;
      }
    }
    setActivePassageId((prev) => (prev === currentId ? prev : currentId));
  }
  function jump(id: string) {
    setActivePassageId(id);
    const target = targetIds.current.get(id);
    if (!target) return;
    const container = panel.current;
    if (container && container.scrollHeight > container.clientHeight)
      container.scrollTop +=
        target.getBoundingClientRect().top -
        container.getBoundingClientRect().top -
        72;
    else target.scrollIntoView({ block: "start" });
    target.focus({ preventScroll: true });
  }
  return (
    <section
      className="exam-pane passage-pane"
      ref={panel}
      onScroll={handleScroll}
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
          <nav
            className="passage-jumps"
            data-compact={passages.length >= 3 ? "true" : undefined}
            aria-label="Chuyển văn bản"
          >
            {passages.map((passage) => {
              const isActive = activePassageId === passage.id;
              const compact = passages.length >= 3;
              const typeLabel = compact
                ? (compactPassageTypes[passage.kind] ?? "Văn bản")
                : (passageTypes[passage.kind] ?? "Văn bản");
              return (
                <Button
                  variant="outline"
                  key={passage.id}
                  data-active={isActive ? "true" : undefined}
                  aria-current={isActive ? "location" : undefined}
                  onClick={() => jump(passage.id)}
                >
                  {compact ? `VB ${passage.order}` : `Văn bản ${passage.order}`}
                  <span className="passage-jump-kind">
                    {" · "}
                    {typeLabel}
                  </span>
                </Button>
              );
            })}
          </nav>
        )}
        {passages.map((passage) => {
          const translation = translations?.find(
            (item) => item.passageId === passage.id,
          );
          return (
            <article
              className="reading-paper"
              data-passage-id={passage.id}
              data-passage-kind={passage.kind}
              data-multi-passage={passages.length > 1 ? "true" : undefined}
              tabIndex={-1}
              key={passage.id}
              ref={(element) => {
                if (element) targetIds.current.set(passage.id, element);
                else targetIds.current.delete(passage.id);
              }}
            >
              <header className="reading-paper-head">
                <p className="eyebrow passage-kind-badge">
                  {passageTypes[passage.kind] ?? "Văn bản"}
                  {passages.length > 1 && " · Văn bản " + passage.order}
                </p>
                <h3>{passage.title}</h3>
              </header>
              <StructuredContent
                blocks={passage.blocks}
                highlights={highlights?.filter(
                  (ref) => ref.passageId === passage.id,
                )}
                filledBlanks={filledBlanks}
              />
              {translation && (
                <details className="review-translation">
                  <summary>Bản dịch đoạn văn</summary>
                  <StructuredContent blocks={translation.blocks} />
                </details>
              )}
            </article>
          );
        })}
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
const optionLetter = (option: Option) => "ABCD"[option - 1];

export function QuestionPanel({
  question,
  answer,
  flagged,
  locked,
  isPractice = false,
  dictionaryEnabled = isPractice,
  checked: practiceCheck,
  checking = false,
  checkError = "",
  evidence,
  choose,
  flag,
  onCheck,
  onJumpEvidence,
  headingId = "question-heading",
  hasAiExplanation = false,
  eliminated,
  onToggleEliminate,
}: {
  question: ExamQuestion;
  answer: Option | undefined;
  flagged: boolean;
  locked: boolean;
  isPractice?: boolean;
  dictionaryEnabled?: boolean;
  checked?: PracticeCheck;
  checking?: boolean;
  checkError?: string;
  evidence?: { valid: Evidence[]; invalidCount: number };
  choose: (
    option: Option | null,
    options?: { fromOptionText?: boolean },
  ) => void;
  flag: () => void;
  onCheck?: () => void;
  onJumpEvidence?: (evidenceId: string) => void;
  headingId?: string;
  hasAiExplanation?: boolean;
  eliminated?: ReadonlySet<Option>;
  onToggleEliminate?: (option: Option) => void;
}) {
  const checked = isPractice ? practiceCheck : undefined;
  const dictionaryTextSelection = useDictionaryEnabled();
  const selected = checked?.selectedOption ?? answer;
  const answerLocked = locked || checking || Boolean(checked);
  const info = checked?.explanation;
  const textRevert = useRef<{
    previous: Option | undefined;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const chooseRef = useRef(choose);
  const answerLockedRef = useRef(answerLocked);
  useEffect(() => {
    chooseRef.current = choose;
    answerLockedRef.current = answerLocked;
  });
  const optionRoot = useRef<HTMLFieldSetElement>(null);
  const clearTextRevert = () => {
    if (textRevert.current) {
      clearTimeout(textRevert.current.timer);
      textRevert.current = null;
    }
  };
  const revertTextChoice = () => {
    const pending = textRevert.current;
    if (!pending) return;
    clearTimeout(pending.timer);
    textRevert.current = null;
    if (!answerLockedRef.current) chooseRef.current(pending.previous ?? null);
  };
  useEffect(() => {
    const cancelForSelection = () => {
      const selection = window.getSelection();
      if (
        !selection?.isCollapsed &&
        selection?.anchorNode &&
        optionRoot.current?.contains(selection.anchorNode)
      ) {
        const pending = textRevert.current;
        if (!pending) return;
        clearTimeout(pending.timer);
        textRevert.current = null;
        if (!answerLockedRef.current)
          chooseRef.current(pending.previous ?? null);
      }
    };
    document.addEventListener("selectionchange", cancelForSelection);
    return () => {
      document.removeEventListener("selectionchange", cancelForSelection);
      if (textRevert.current) {
        clearTimeout(textRevert.current.timer);
        textRevert.current = null;
      }
    };
  }, [question.id]);
  return (
    <section className="stack" aria-labelledby={headingId}>
      <div className="question-top">
        <div>
          <p className="eyebrow">
            Part {question.part}
            {question.completionKind &&
              " · " + completionLabels[question.completionKind]}
          </p>
          <h2 id={headingId} tabIndex={-1}>
            Câu {readingNumber(question.ordinal)}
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
      <p
        className="question-prompt"
        id={headingId + "-prompt"}
        data-dictionary-field="prompt"
        data-question-id={question.id}
      >
        {question.prompt}
      </p>
      <fieldset
        ref={optionRoot}
        className="field-group exam-options"
        aria-labelledby={headingId + "-prompt"}
        disabled={answerLocked}
      >
        <legend className="sr-only">Chọn đáp án</legend>
        {question.options.map((item) => {
          const isCorrectOption = checked?.correctOption === item.ordinal;
          const isWrongSelected =
            checked !== undefined &&
            checked.selectedOption === item.ordinal &&
            checked.selectedOption !== checked.correctOption;
          const scoreState = isCorrectOption
            ? "correct"
            : isWrongSelected
              ? "incorrect"
              : undefined;
          const extra = info?.optionExplanations.find(
            (opt) => opt.ordinal === item.ordinal,
          );
          const isEliminated = !checked && Boolean(eliminated?.has(item.ordinal));
          const canEliminate =
            Boolean(onToggleEliminate) &&
            !answerLocked &&
            selected !== item.ordinal;
          return (
            <label
              className="exam-option"
              key={item.ordinal}
              data-selected={selected === item.ordinal}
              data-score={scoreState}
              data-eliminated={isEliminated ? "true" : undefined}
              onContextMenu={(event) => {
                if (!canEliminate) return;
                const selection = window.getSelection();
                if (selection && !selection.isCollapsed) return;
                event.preventDefault();
                onToggleEliminate?.(item.ordinal);
              }}
              onClick={(event) => {
                // Select immediately on text click (0ms) and revert if a second
                // click or text selection follows within the double-click window.
                if (
                  !dictionaryEnabled ||
                  !dictionaryTextSelection ||
                  !(event.target instanceof Element) ||
                  !event.target.closest(".exam-option-content")
                )
                  return;
                event.preventDefault();
                if (answerLocked) return;
                if (event.detail > 1 || !window.getSelection()?.isCollapsed) {
                  revertTextChoice();
                  return;
                }
                clearTextRevert();
                if (item.ordinal === selected) return;
                textRevert.current = {
                  previous: answer,
                  timer: setTimeout(() => {
                    textRevert.current = null;
                  }, 350),
                };
                choose(item.ordinal, { fromOptionText: true });
              }}
            >
              <input
                type="radio"
                name={"question-" + question.id}
                checked={selected === item.ordinal}
                onChange={() => {
                  clearTextRevert();
                  choose(item.ordinal);
                }}
              />
              <span className="option-letter" aria-hidden="true">
                {String.fromCharCode(64 + item.ordinal)}
              </span>
              <span className="exam-option-content">
                <span
                  data-dictionary-field={`option:${item.ordinal}`}
                  data-question-id={question.id}
                >
                  {item.body}
                </span>
                {checked && isCorrectOption && (
                  <small className="option-badge">Đáp án đúng</small>
                )}
                {checked &&
                  checked.selectedOption === item.ordinal &&
                  (isCorrectOption ? (
                    <small className="option-badge">Bạn chọn</small>
                  ) : (
                    <small className="option-badge">Bạn chọn – Sai</small>
                  ))}
                {checked && extra?.text && (
                  <span className="option-note">{extra.text}</span>
                )}
                {checked && extra?.translationVi && (
                  <span className="option-note muted">
                    {extra.translationVi}
                  </span>
                )}
              </span>
              {checked && (isCorrectOption || isWrongSelected) && (
                <span className="option-status-icon" aria-hidden="true">
                  <WorkspaceIcon
                    name={isCorrectOption ? "checkCircle" : "xCircle"}
                  />
                </span>
              )}
              {onToggleEliminate && !checked && (
                <button
                  type="button"
                  className="option-strike-btn"
                  data-study-ui
                  data-dictionary-ui
                  aria-pressed={isEliminated}
                  aria-label={`${isEliminated ? "Bỏ gạch" : "Gạch bỏ"} đáp án ${optionLetter(item.ordinal)}`}
                  title="Chuột phải hoặc bấm để gạch bỏ đáp án loại trừ"
                  disabled={!canEliminate}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onToggleEliminate(item.ordinal);
                  }}
                >
                  ×
                </button>
              )}
            </label>
          );
        })}
      </fieldset>
      <div className="actions">
        {isPractice && !checked && onCheck && (
          <Button
            onClick={onCheck}
            disabled={answer === undefined || locked || checking}
          >
            {checking ? "Đang kiểm tra…" : "Kiểm tra"}
          </Button>
        )}
        {answer !== undefined && !checked && (
          <Button
            variant="outline"
            className="clear-answer"
            disabled={locked || checking}
            onClick={() => {
              clearTextRevert();
              choose(null);
            }}
          >
            Bỏ chọn đáp án
          </Button>
        )}
      </div>
      {checkError && (
        <p className="notice error" role="alert">
          {checkError}
        </p>
      )}
      {isPractice && checked && info && (
        <section
          className="card practice-feedback review-enrichment stack"
          aria-live="polite"
        >
          <div className="section-title">
            <span
              className="result-tag"
              data-score={checked.firstAttemptCorrect ? "correct" : "incorrect"}
            >
              <WorkspaceIcon
                name={checked.firstAttemptCorrect ? "checkCircle" : "xCircle"}
              />
              {checked.firstAttemptCorrect ? "Chính xác!" : "Chưa đúng"}
            </span>
            <p className="review-answer-summary">
              Bạn chọn <strong>{optionLetter(checked.selectedOption)}</strong>
              {" · "}Đáp án đúng{" "}
              <strong>{optionLetter(checked.correctOption)}</strong>
            </p>
          </div>
          {(info.explanation || !hasAiExplanation) && (
            <div>
              <h3>Lời giải</h3>
              <p>
                {info.explanation || "Chưa có lời giải biên soạn cho câu này."}
              </p>
              {info.explanationTranslationVi && (
                <p className="muted">{info.explanationTranslationVi}</p>
              )}
            </div>
          )}
          {info.grammar && (
            <div>
              <h3>Ngữ pháp và cấu trúc</h3>
              <p>{info.grammar}</p>
            </div>
          )}
          {info.translationVi && (
            <div>
              <h3>Dịch câu hỏi</h3>
              <p>{info.translationVi}</p>
            </div>
          )}
          {info.vocabulary.length > 0 && (
            <div>
              <h3>Từ vựng</h3>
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
                  </div>
                ))}
              </dl>
            </div>
          )}
          {!!evidence?.valid.length && onJumpEvidence && (
            <div className="actions">
              {evidence.valid.map((ref, index) => (
                <Button
                  key={ref.id}
                  variant="outline"
                  onClick={() => onJumpEvidence(ref.id)}
                >
                  {evidence.valid.length > 1
                    ? `Xem dẫn chứng ${index + 1}`
                    : "Xem dẫn chứng"}
                </Button>
              ))}
            </div>
          )}
          {!!evidence?.invalidCount && (
            <p className="muted">Một số dẫn chứng chưa thể hiển thị.</p>
          )}
        </section>
      )}
    </section>
  );
}

const NavigatorItem = memo(function NavigatorItem({
  position,
  ordinal,
  current,
  answered,
  scoreState,
  flagged,
  jump,
}: {
  position: number;
  ordinal: number;
  current: boolean;
  answered: boolean;
  scoreState?: "correct" | "incorrect";
  flagged: boolean;
  jump: (position: number) => void;
}) {
  const statusLabel =
    scoreState === "correct"
      ? "đúng"
      : scoreState === "incorrect"
        ? "sai"
        : answered
          ? "đã chọn"
          : "chưa trả lời";
  return (
    <button
      type="button"
      className="navigator-item"
      data-answered={answered}
      data-score={scoreState}
      data-flagged={flagged}
      aria-current={current ? "step" : undefined}
      aria-label={`Câu ${readingNumber(ordinal)}, ${statusLabel}${flagged ? ", đã đánh dấu" : ""}`}
      onClick={() => jump(position)}
    >
      {readingNumber(ordinal)}
      {flagged && <span aria-hidden="true" className="flag-dot" />}
    </button>
  );
});

export function Navigator({
  manifest,
  active,
  answers,
  checked,
  isPractice = false,
  flags,
  totals,
  jump,
}: {
  manifest: ManifestEntry[];
  active: number;
  answers: Record<number, Option>;
  checked?: ReadonlyMap<number, PracticeCheck>;
  isPractice?: boolean;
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
                  .map((entry) => {
                    const checkedItem = isPractice
                      ? checked?.get(entry.position)
                      : undefined;
                    return (
                      <NavigatorItem
                        key={entry.position}
                        position={entry.position}
                        ordinal={entry.ordinal}
                        current={entry.position === active}
                        answered={answers[entry.position] !== undefined}
                        scoreState={
                          checkedItem
                            ? checkedItem.firstAttemptCorrect
                              ? "correct"
                              : "incorrect"
                            : undefined
                        }
                        flagged={flags.has(entry.position)}
                        jump={jump}
                      />
                    );
                  })}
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
        {isPractice && (
          <>
            <span>
              <i className="legend-correct" />
              Đúng
            </span>
            <span>
              <i className="legend-incorrect" />
              Sai
            </span>
          </>
        )}
        <span>
          <i className="legend-answered" />
          Đã chọn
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
