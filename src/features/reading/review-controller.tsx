"use client";
import { AiFeedback, ResultAiBatch } from "./ai-ui";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button, ButtonLink, ReadingSkeleton } from "@/components/reading-ui";
import { loadReview } from "./client";
import { modeLabels, type ExamQuestion, type Option } from "./contract";
import { aiEvidence, aiEvidenceId, evidenceFor } from "./evidence";
import type { VerifiedExplanation } from "./ai-content";
import type { Evidence } from "./result-contract";
import { windowKey } from "./exam-state";
import {
  accepts,
  reviewFilters,
  scoreLabels,
  type Explanation,
  type QuestionResult,
  type Result,
  type ReviewFilter,
  type ReviewWindow,
} from "./result-contract";
import {
  ActiveQuestion,
  SelectQuestion,
  StructuredContent,
} from "./structured-content";
import { Bookmark } from "@/features/learning/actions";
import { identityMutation } from "@/features/identity/ui/mutation";
import { DictionaryProvider } from "@/features/dictionary/dictionary-provider";
import { StudyNotes } from "./study-notes";
import { readingNumber } from "./question-number";
import "./practice-tools.css";

const letter = (option: Option) => "ABCD"[option - 1];

function PersonalCorrection({
  result,
  question,
}: {
  result: Result;
  question: ExamQuestion;
}) {
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <details>
      <summary>Ghi chú câu cần sửa</summary>
      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          const note = new FormData(event.currentTarget).get("note");
          setBusy(true);
          const outcome = await identityMutation(
            "/api/v1/admin/corrections/" + result.id,
            { questionId: question.id, note },
          );
          setNotice(outcome.ok ? "Đã lưu ghi chú." : outcome.message);
          setBusy(false);
        }}
      >
        <label className="field">
          Ghi chú cá nhân
          <textarea name="note" required maxLength={2000} />
        </label>
        <div className="actions">
          <Button type="submit" disabled={busy}>
            Đánh dấu cần sửa
          </Button>
          <ButtonLink
            variant="outline"
            href={
              "/admin?version=" +
              result.versionId +
              "&question=" +
              question.ordinal
            }
          >
            Mở trình soạn câu
          </ButtonLink>
        </div>
        {notice && <p role="status">{notice}</p>}
      </form>
    </details>
  );
}

function QuestionReview({
  question,
  info,
  translated,
  bookmark,
  evidence,
}: {
  question: ExamQuestion;
  info: Explanation;
  translated: boolean;
  evidence?: ReactNode;
  bookmark?: { id: string; questions: string[]; vocabulary: string[] };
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
          <p>{info.explanation || "Chưa có lời giải biên soạn cho câu này."}</p>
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

export function ReviewController({
  result,
  questions,
  initial,
  initialFilter,
  initialPosition,
  bookmarks,
}: {
  result: Result;
  questions: QuestionResult[];
  initial: ReviewWindow | null;
  initialFilter: ReviewFilter;
  initialPosition: number;
  bookmarks?: { questions: string[]; vocabulary: string[] } | null;
}) {
  const [filter, setFilter] = useState(initialFilter);
  const [part, setPart] = useState(0);
  const [position, setPosition] = useState(initialPosition);
  const [translated, setTranslated] = useState(false);
  const [readingSize, setReadingSize] = useState("standard");
  const [showGroup, setShowGroup] = useState(true);
  const [widePassage, setWidePassage] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [aiRefs, setAiRefs] = useState<Record<number, Evidence[]>>({});
  const receiveAiEvidence = useCallback(
    (target: number, value: VerifiedExplanation) => {
      const refs = aiEvidence(value, result.versionId, target);
      setAiRefs((previous) =>
        JSON.stringify(previous[target]) === JSON.stringify(refs)
          ? previous
          : { ...previous, [target]: refs },
      );
    },
    [result.versionId],
  );
  const [filled, setFilled] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [failedKey, setFailedKey] = useState<string>();
  const [windows, setWindows] = useState<Record<string, ReviewWindow>>(() => {
    const entry = questions.find((item) => item.position === initialPosition);
    return initial && entry ? { [windowKey(entry)]: initial } : {};
  });
  const inFlight = useRef(new Map<string, Promise<ReviewWindow>>());
  const passagePanel = useRef<HTMLElement>(null);
  const reportedEvidence = useRef(new Set<string>());
  const filtered = useMemo(
    () =>
      questions.filter(
        (item) => (!part || item.part === part) && accepts(item, filter),
      ),
    [questions, filter, part],
  );
  const active =
    filtered.find((item) => item.position === position) ?? filtered[0];
  const activeIndex = active ? filtered.indexOf(active) : -1;
  const key = active ? windowKey(active) : "";
  const data = windows[key];
  const q = data?.content.questions.find(
    (item) => item.position === active?.position,
  );
  const info = data?.items.find((item) => item.questionId === q?.id);
  const evidence = useMemo(
    () =>
      data && info
        ? evidenceFor(data.content.passages, info.evidence, result.versionId)
        : { valid: [], invalidCount: 0 },
    [data, info, result.versionId],
  );
  const passageEvidence = useMemo(
    () =>
      data && showGroup
        ? evidenceFor(
            data.content.passages,
            data.items
              .filter((item) =>
                filtered.some((entry) => entry.questionId === item.questionId),
              )
              .flatMap((item) => [
                ...item.evidence,
                ...(aiRefs[
                  questions.find(
                    (entry) => entry.questionId === item.questionId,
                  )?.position ?? -1
                ] ?? []),
              ]),
            result.versionId,
          ).valid
        : data
          ? evidenceFor(
              data.content.passages,
              [...evidence.valid, ...(aiRefs[active?.position ?? -1] ?? [])],
              result.versionId,
            ).valid
          : evidence.valid,
    [
      data,
      showGroup,
      filtered,
      result.versionId,
      evidence.valid,
      aiRefs,
      questions,
      active?.position,
    ],
  );
  const completions = useMemo(() => {
    if (!filled || !data) return undefined;
    const answers = new Map<string, string>();
    for (const item of data.items) {
      const question = data.content.questions.find(
        (entry) => entry.id === item.questionId,
      );
      const option = question?.options.find(
        (entry) => entry.ordinal === item.correctOption,
      );
      if (question?.part === 6 && option)
        answers.set(item.questionId, option.body);
    }
    return answers;
  }, [data, filled]);
  useEffect(() => {
    if (
      !info ||
      !evidence.invalidCount ||
      reportedEvidence.current.has(info.questionId)
    )
      return;
    reportedEvidence.current.add(info.questionId);
    console.warn("Reading review skipped invalid evidence", {
      questionId: info.questionId,
      count: evidence.invalidCount,
    });
  }, [evidence.invalidCount, info]);

  useEffect(() => {
    if (!active || data) return;
    let subscribed = true;
    let request = inFlight.current.get(key);
    if (!request) {
      const requests = inFlight.current;
      request = loadReview(result.id, active.position).finally(() =>
        requests.delete(key),
      );
      requests.set(key, request);
    }
    void request.then(
      (window) => {
        if (subscribed) setWindows((cache) => ({ ...cache, [key]: window }));
      },
      () => {
        if (subscribed) setFailedKey(key);
      },
    );
    return () => {
      subscribed = false;
    };
  }, [active, attempt, data, key, result.id]);

  function jump(target: QuestionResult) {
    setPosition(target.position);
    const url = new URL(window.location.href);
    url.searchParams.set("position", String(target.position));
    url.searchParams.delete("question");
    window.history.replaceState(null, "", url);
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (event.target instanceof Element &&
          event.target.closest(
            "input,textarea,select,button,[contenteditable='true'],[data-dictionary-ui]",
          ))
      )
        return;
      const target =
        event.key === "["
          ? filtered[activeIndex - 1]
          : event.key === "]"
            ? filtered[activeIndex + 1]
            : undefined;
      if (target) {
        event.preventDefault();
        jump(target);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, activeIndex]);

  function jumpEvidence(id: string) {
    const panel = passagePanel.current;
    if (!panel) return;
    const target = Array.from(
      panel.querySelectorAll<HTMLElement>("[data-evidence]"),
    ).find((mark) => mark.dataset.evidence?.split(" ").includes(id));
    if (!target) return;
    if (panel.scrollHeight > panel.clientHeight) {
      panel.scrollTop +=
        target.getBoundingClientRect().top -
        panel.getBoundingClientRect().top -
        panel.clientHeight / 3;
    } else {
      target.scrollIntoView({ block: "center" });
    }
    target.focus({ preventScroll: true });
  }

  return (
    <DictionaryProvider
      scope={{ scope: "result", id: result.id, position: active?.position }}
    >
      <div
        ref={root}
        className="result-layout review-layout"
        data-reading-size={readingSize}
        data-wide-passage={widePassage}
      >
        <header className="section-title review-heading">
          <div className="stack">
            <h1>Chữa đề</h1>
            <p className="muted">
              {result.testTitle} · {modeLabels[result.mode]}
            </p>
          </div>
          <ButtonLink variant="outline" href={"/results/" + result.id}>
            Về kết quả
          </ButtonLink>
        </header>
        <section
          className="card review-toolbar"
          aria-label="Điều khiển chữa đề"
        >
          <div className="review-controls">
            <label>
              Trạng thái
              <select
                aria-label="Trạng thái"
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value as ReviewFilter)
                }
              >
                {Object.entries(reviewFilters).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={showGroup}
                onChange={(event) => setShowGroup(event.target.checked)}
              />
              Hiện cả nhóm câu
            </label>
            <Button
              variant="outline"
              aria-pressed={widePassage}
              onClick={() => setWidePassage(!widePassage)}
            >
              Đoạn văn rộng
            </Button>
            <label>
              Part
              <select
                aria-label="Part"
                value={part}
                onChange={(event) => setPart(Number(event.target.value))}
              >
                <option value={0}>Tất cả Part</option>
                {[...new Set(questions.map((item) => item.part))].map(
                  (number) => (
                    <option key={number} value={number}>
                      Part {number}
                    </option>
                  ),
                )}
              </select>
            </label>
            <Button
              variant="outline"
              aria-pressed={translated}
              onClick={() => setTranslated(!translated)}
            >
              {translated ? "Ẩn bản dịch" : "Hiện bản dịch"}
            </Button>
            <label>
              Cỡ chữ
              <select
                aria-label="Cỡ chữ khi chữa đề"
                value={readingSize}
                onChange={(event) => setReadingSize(event.target.value)}
              >
                <option value="standard">Chuẩn</option>
                <option value="large">Lớn</option>
              </select>
            </label>
            {active && (
              <p aria-live="polite">
                Câu {readingNumber(active.ordinal)} · {activeIndex + 1}/
                {filtered.length} trong bộ lọc
              </p>
            )}
          </div>
          <details className="review-navigator">
            <summary>Danh sách câu ({filtered.length})</summary>
            <nav className="result-questions" aria-label="Đi đến câu">
              {filtered.map((item) => (
                <Button
                  variant="outline"
                  key={item.questionId}
                  className="result-number"
                  data-score={item.state}
                  aria-current={
                    active?.position === item.position ? "step" : undefined
                  }
                  aria-label={
                    "Câu " +
                    readingNumber(item.ordinal) +
                    ", " +
                    scoreLabels[item.state] +
                    (item.flagged ? ", đã đánh dấu" : "")
                  }
                  onClick={() => jump(item)}
                >
                  {readingNumber(item.ordinal)}
                  {item.flagged && <span aria-hidden="true"> ⚑</span>}
                </Button>
              ))}
            </nav>
          </details>
        </section>
        {!active ? (
          <p className="card" role="status">
            Không có câu phù hợp với bộ lọc.
          </p>
        ) : !q || !info || !data ? (
          failedKey === key || data ? (
            <div className="card stack" role="alert">
              <p>Chưa tải được nội dung chữa câu này.</p>
              <Button
                variant="outline"
                onClick={() => {
                  setFailedKey(undefined);
                  setWindows((cache) => {
                    const next = { ...cache };
                    delete next[key];
                    return next;
                  });
                  setAttempt(attempt + 1);
                }}
              >
                Tải lại
              </Button>
            </div>
          ) : (
            <ReadingSkeleton label="Đang tải nội dung chữa đề" />
          )
        ) : (
          <div
            className="review-split"
            data-passage={data.content.passages.length > 0}
          >
            {data.content.passages.length > 0 && (
              <section
                key={key}
                tabIndex={0}
                id="review-passages"
                ref={passagePanel}
                className="card stack review-pane review-passages"
                aria-label="Đoạn văn"
              >
                <div className="section-title">
                  <h2>Đoạn văn</h2>
                  <a className="mobile-jump text-link" href="#review-question">
                    Đến câu hỏi ↓
                  </a>
                </div>
                {data.content.passages.length > 1 && (
                  <nav className="actions" aria-label="Chuyển văn bản">
                    {data.content.passages.map((passage) => (
                      <a
                        className="text-link"
                        key={passage.id}
                        href={"#review-passage-" + passage.id}
                      >
                        Văn bản {passage.order}
                      </a>
                    ))}
                  </nav>
                )}
                {q.part === 6 && (
                  <Button
                    variant="outline"
                    aria-pressed={filled}
                    onClick={() => setFilled(!filled)}
                  >
                    {filled ? "Hiện passage gốc" : "Điền đáp án đúng"}
                  </Button>
                )}
                <SelectQuestion.Provider
                  value={(id) => {
                    const target = filtered.find(
                      (item) => item.questionId === id,
                    );
                    if (target) jump(target);
                  }}
                >
                  <ActiveQuestion.Provider value={q.id}>
                    {data.content.passages.map((passage) => (
                      <article
                        className="reading-paper stack"
                        data-passage-id={passage.id}
                        key={passage.id}
                        id={"review-passage-" + passage.id}
                      >
                        <h3>{passage.title}</h3>
                        <div lang="en">
                          <StructuredContent
                            blocks={passage.blocks}
                            highlights={passageEvidence.filter(
                              (ref) => ref.passageId === passage.id,
                            )}
                            filledBlanks={completions}
                          />
                        </div>
                      </article>
                    ))}
                  </ActiveQuestion.Provider>
                </SelectQuestion.Provider>
                {translated && (
                  <div
                    className="review-translation stack"
                    id="review-passage-translation"
                  >
                    <h3>Bản dịch đoạn văn</h3>
                    {data.content.passages.map((passage) => {
                      const translation = data.passageTranslations.find(
                        (item) => item.passageId === passage.id,
                      );
                      return (
                        <section className="stack" key={passage.id}>
                          <h4>{passage.title}</h4>
                          {translation?.blocks.length ? (
                            <StructuredContent blocks={translation.blocks} />
                          ) : (
                            <p>Chưa có bản dịch.</p>
                          )}
                        </section>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
            <article
              className="card stack review-pane"
              tabIndex={0}
              id="review-question"
              aria-label="Chữa câu hỏi"
            >
              {data.content.passages.length > 0 && (
                <a className="mobile-jump text-link" href="#review-passages">
                  ↑ Về đoạn văn
                </a>
              )}
              <div className="exam-step-controls review-steps">
                <Button
                  variant="outline"
                  disabled={activeIndex <= 0}
                  onClick={() => jump(filtered[activeIndex - 1])}
                >
                  ← Câu trước
                </Button>
                <Button
                  variant="outline"
                  disabled={activeIndex >= filtered.length - 1}
                  onClick={() => jump(filtered[activeIndex + 1])}
                >
                  Câu tiếp →
                </Button>
              </div>
              {(showGroup && active.groupId !== null
                ? data.content.questions.filter((item) =>
                    filtered.some((entry) => entry.questionId === item.id),
                  )
                : [q]
              ).map((item) => {
                const itemInfo = data.items.find(
                  (entry) => entry.questionId === item.id,
                );
                if (!itemInfo) return null;
                const itemEvidence = evidenceFor(
                  data.content.passages,
                  itemInfo.evidence,
                  result.versionId,
                );
                return (
                  <div
                    className="group-question stack"
                    data-active={item.position === active.position}
                    data-position={item.position}
                    key={item.id}
                    onClick={() => {
                      const target = filtered.find(
                        (entry) => entry.questionId === item.id,
                      );
                      if (
                        target &&
                        target.position !== active.position &&
                        window.getSelection()?.isCollapsed
                      )
                        jump(target);
                    }}
                  >
                    <QuestionReview
                      question={item}
                      info={itemInfo}
                      translated={translated}
                      bookmark={
                        bookmarks ? { id: result.id, ...bookmarks } : undefined
                      }
                      evidence={
                        item.part !== 5 &&
                        (itemEvidence.valid.length > 0 ||
                          itemEvidence.invalidCount > 0) ? (
                          <div className="review-evidence">
                            <h3>Dẫn chứng</h3>
                            {itemEvidence.valid.map((ref, index) => {
                              const block = data.content.passages
                                .find(({ id }) => id === ref.passageId)
                                ?.blocks.find(({ id }) => id === ref.blockId);
                              const quote =
                                block?.kind === "text"
                                  ? Array.from(block.text.normalize("NFC"))
                                      .slice(ref.start, ref.end)
                                      .join("")
                                  : "";
                              return (
                                <Button
                                  variant="outline"
                                  key={ref.id}
                                  aria-label={`Dẫn chứng ${index + 1}`}
                                  onClick={() => jumpEvidence(ref.id)}
                                >
                                  <span className="review-evidence-label">
                                    Dẫn chứng {index + 1}
                                  </span>
                                  <span lang="en">{quote}</span>
                                </Button>
                              );
                            })}
                            {itemEvidence.invalidCount > 0 && (
                              <p className="muted">
                                Một số dẫn chứng chưa xác minh được vị trí.
                              </p>
                            )}
                          </div>
                        ) : undefined
                      }
                    />
                    {item.position === active.position &&
                      !itemInfo.explanation?.trim() &&
                      !itemInfo.explanationTranslationVi?.trim() && (
                        <AiFeedback
                          onEvidence={receiveAiEvidence}
                          onJumpEvidence={(index) =>
                            jumpEvidence(aiEvidenceId(item.position, index))
                          }
                          key={item.id}
                          scope="result"
                          id={result.id}
                          position={item.position}
                        />
                      )}
                  </div>
                );
              })}
              <StudyNotes
                key={q.id}
                root={root}
                versionId={result.versionId}
                questionId={q.id}
                ordinal={q.ordinal}
              />
              <ResultAiBatch id={result.id} />
              {bookmarks && (
                <PersonalCorrection key={q.id} result={result} question={q} />
              )}
              {translated && data.content.passages.length > 0 && (
                <a className="text-link" href="#review-passage-translation">
                  Xem bản dịch đoạn văn
                </a>
              )}
            </article>
          </div>
        )}
      </div>
    </DictionaryProvider>
  );
}
