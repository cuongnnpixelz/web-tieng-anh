"use client";
import {
  AiFeedback,
  RecommendedVocabularyCard,
  ResultAiBatch,
  readAi,
  type AiStatus,
} from "./ai-ui";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Button, ButtonLink, ReadingSkeleton } from "@/components/reading-ui";
import { loadReview, mutation } from "./client";
import { modeLabels, type ExamQuestion } from "./contract";
import {
  aiEvidence,
  aiEvidenceId,
  evidenceFor,
  questionEvidence,
} from "./evidence";
import {
  ReadingFontControl,
  type ReadingFontSize,
} from "./reading-font-control";
import type { VerifiedExplanation } from "./ai-content";
import {
  mergeVocabularyItems,
  type AiVocabularyItem,
} from "./ai-vocabulary";
import type { Evidence } from "./result-contract";
import { move, windowKey } from "./exam-state";
import {
  accepts,
  reviewFilters,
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
import {
  errorCauseLabels,
  type ErrorCause,
} from "@/features/learning/model";
import { QuestionReview } from "./question-review";
import { compactPassageTypes, passageTypes } from "./exam-panels";
import { identityMutation } from "@/features/identity/ui/mutation";
import { DictionaryProvider } from "@/features/dictionary/dictionary-provider";
import { StudyNotes } from "./study-notes";
import { PassageHighlighter } from "./passage-highlighter";
import { SplitPaneResizer, useSplitRatio } from "./split-pane";
import { readingNumber } from "./question-number";
import { RepeatActions } from "./result-actions";
import {
  ReviewQuestionDrawer,
  type ReviewDrawerItem,
} from "./review-question-drawer";
import "./practice-tools.css";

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
  bookmarks?: {
    questions: string[];
    vocabulary: string[];
    causes?: Record<string, string>;
  } | null;
}) {
  const [filter, setFilter] = useState(initialFilter);
  const [part, setPart] = useState(0);
  const [position, setPosition] = useState(initialPosition);
  const [translated, setTranslated] = useState(false);
  const [readingSize, setReadingSize] = useState<ReadingFontSize>("standard");
  const [showGroup, setShowGroup] = useState(true);
  const [showEvidence, setShowEvidence] = useState(true);
  const [causes, setCauses] = useState<Record<string, ErrorCause>>(
    () => (bookmarks?.causes as Record<string, ErrorCause> | undefined) ?? {},
  );
  const [causeBusy, setCauseBusy] = useState<string | null>(null);
  const hydratedAi = useRef(new Set<number>());

  const toggleErrorCause = useCallback(
    async (questionId: string, nextCause: ErrorCause) => {
      if (causeBusy === questionId) return;
      const current = causes[questionId];
      const value = current === nextCause ? null : nextCause;
      setCauseBusy(questionId);
      setCauses((prev) => {
        const copy = { ...prev };
        if (value) copy[questionId] = value;
        else delete copy[questionId];
        return copy;
      });
      try {
        await mutation(
          `/results/${result.id}/questions/${questionId}/error-cause`,
          "PUT",
          { cause: value },
          undefined,
          true,
          "/api/v1",
        );
      } catch {
        setCauses((prev) => {
          const copy = { ...prev };
          if (current) copy[questionId] = current;
          else delete copy[questionId];
          return copy;
        });
      } finally {
        setCauseBusy(null);
      }
    },
    [causeBusy, causes, result.id],
  );
  const split = useSplitRatio();
  const reviewSplitRef = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [aiRefs, setAiRefs] = useState<Record<number, Evidence[]>>({});
  const [aiVocab, setAiVocab] = useState<Record<number, AiVocabularyItem[]>>(
    {},
  );
  const [aiPassageTranslations, setAiPassageTranslations] = useState<
    Record<string, string>
  >({});
  const receiveAiEvidence = useCallback(
    (target: number, value: VerifiedExplanation) => {
      const refs = aiEvidence(value, result.versionId, target);
      setAiRefs((previous) =>
        JSON.stringify(previous[target]) === JSON.stringify(refs)
          ? previous
          : { ...previous, [target]: refs },
      );
      const vocabulary = value.content.vocabulary ?? [];
      setAiVocab((previous) =>
        previous[target] &&
        JSON.stringify(previous[target]) === JSON.stringify(vocabulary)
          ? previous
          : { ...previous, [target]: vocabulary },
      );
      const translations = value.content.passageTranslations;
      if (translations?.length) {
        setAiPassageTranslations((previous) => {
          let changed = false;
          const next = { ...previous };
          for (const item of translations) {
            if (item.translationVi?.trim() && next[item.passageId] !== item.translationVi) {
              next[item.passageId] = item.translationVi;
              changed = true;
            }
          }
          return changed ? next : previous;
        });
      }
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
  const previousPosition = active
    ? move(filtered, active.position, "previous", { byGroup: showGroup })
    : undefined;
  const nextPosition = active
    ? move(filtered, active.position, "next", { byGroup: showGroup })
    : undefined;
  const previousEntry =
    previousPosition !== undefined
      ? filtered.find((item) => item.position === previousPosition)
      : undefined;
  const nextEntry =
    nextPosition !== undefined
      ? filtered.find((item) => item.position === nextPosition)
      : undefined;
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
  const groupVocabulary = useMemo(() => {
    if (!data || !active || active.part === 5) return [];
    const groupQuestions =
      showGroup && active.groupId !== null
        ? data.content.questions.filter((item) =>
            filtered.some((entry) => entry.questionId === item.id),
          )
        : q
          ? [q]
          : [];
    return mergeVocabularyItems(
      groupQuestions.map((item) => {
        const itemInfo = data.items.find(
          (entry) => entry.questionId === item.id,
        );
        const official = (itemInfo?.vocabulary ?? [])
          .filter((vocab) => vocab.term.trim())
          .map((vocab) => ({
            term: vocab.term,
            meaningVi: vocab.meaningVi ?? "",
            ...(vocab.partOfSpeech
              ? { partOfSpeech: vocab.partOfSpeech }
              : {}),
          }));
        return [...official, ...(aiVocab[item.position] ?? [])];
      }),
    );
  }, [data, active, showGroup, filtered, q, aiVocab]);
  const passageEvidence = useMemo(
    () =>
      data
        ? evidenceFor(
            data.content.passages,
            questionEvidence(data.content.questions, (item) => {
              const visible = showGroup
                ? filtered.some((entry) => entry.questionId === item.id)
                : item.position === active?.position;
              if (!visible) return [];
              return [
                ...(data.items.find((entry) => entry.questionId === item.id)
                  ?.evidence ?? []),
                ...(aiRefs[item.position] ?? []),
              ];
            }),
            result.versionId,
          ).valid
        : [],
    [data, showGroup, filtered, result.versionId, aiRefs, active?.position],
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
    if (!showEvidence || !data || !data.content.passages.length) return;
    const targets = data.content.questions.filter((item) => {
      if (item.part !== 6 && item.part !== 7) return false;
      const visible = showGroup
        ? filtered.some((entry) => entry.questionId === item.id)
        : item.position === active?.position;
      return (
        visible &&
        !Object.hasOwn(aiRefs, item.position) &&
        !hydratedAi.current.has(item.position)
      );
    });
    if (!targets.length) return;
    const controller = new AbortController();
    for (const item of targets) {
      hydratedAi.current.add(item.position);
      void readAi<AiStatus>(
        { scope: "result", id: result.id, position: String(item.position) },
        controller.signal,
      )
        .then((res) => {
          if (!controller.signal.aborted && res.explanation) {
            receiveAiEvidence(item.position, res.explanation);
          }
        })
        .catch(() => {
          // Cache-only hydration; fail silently when uncached or aborted.
        });
    }
    return () => controller.abort();
  }, [
    showEvidence,
    data,
    showGroup,
    filtered,
    active?.position,
    aiRefs,
    result.id,
    receiveAiEvidence,
  ]);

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
    if (url.hash.startsWith("#review-question-heading-")) url.hash = "";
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
          ? previousEntry
          : event.key === "]"
            ? nextEntry
            : undefined;
      if (target) {
        event.preventDefault();
        jump(target);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previousEntry, nextEntry]);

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
        data-wide-passage={split.isWide}
      >
        <header className="section-title review-heading">
          <div className="review-heading-meta">
            <h1>Chữa đề</h1>
            <p className="muted">
              {result.testTitle} · {modeLabels[result.mode]}
            </p>
          </div>
          <div className="actions">
            {result.canRetryWrong && (
              <RepeatActions id={result.id} canRetryWrong canRepeat={false} />
            )}
            <ButtonLink variant="outline" href={"/results/" + result.id}>
              Về kết quả
            </ButtonLink>
          </div>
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
              className="wide-passage-control"
              aria-pressed={split.isWide}
              onClick={split.toggleWide}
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
            {data && data.content.passages.length > 0 && (
              <Button
                variant="outline"
                aria-pressed={showEvidence}
                onClick={() => setShowEvidence((current) => !current)}
              >
                Dẫn chứng
              </Button>
            )}
            <ReadingFontControl
              value={readingSize}
              onChange={setReadingSize}
              selectLabel="Cỡ chữ khi chữa đề"
            />
            {active && (
              <p aria-live="polite">
                Câu {readingNumber(active.ordinal)} · {activeIndex + 1}/
                {filtered.length} trong bộ lọc
              </p>
            )}
          </div>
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
            ref={reviewSplitRef}
            className="review-split"
            data-passage={data.content.passages.length > 0}
            style={
              data.content.passages.length > 0
                ? ({ "--split-left": `${split.ratio}%` } as CSSProperties)
                : undefined
            }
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
                  <nav
                    className="passage-jumps"
                    data-compact={
                      data.content.passages.length >= 3 ? "true" : undefined
                    }
                    aria-label="Chuyển văn bản"
                  >
                    {data.content.passages.map((passage) => {
                      const compact = data.content.passages.length >= 3;
                      const typeLabel = compact
                        ? (compactPassageTypes[passage.kind] ?? "Văn bản")
                        : (passageTypes[passage.kind] ?? "Văn bản");
                      return (
                        <a
                          className="button outline"
                          key={passage.id}
                          href={"#review-passage-" + passage.id}
                        >
                          {compact
                            ? `VB ${passage.order}`
                            : `Văn bản ${passage.order}`}
                          <span className="passage-jump-kind">
                            {" · "}
                            {typeLabel}
                          </span>
                        </a>
                      );
                    })}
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
                    if (!target) return;
                    jump(target);
                    const card = document
                      .getElementById("review-question")
                      ?.querySelector<HTMLElement>(
                        `[data-position="${target.position}"]`,
                      );
                    card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  }}
                >
                  <ActiveQuestion.Provider value={q.id}>
                    {data.content.passages.map((passage) => (
                      <article
                        className="reading-paper stack"
                        data-passage-id={passage.id}
                        data-passage-kind={passage.kind}
                        data-multi-passage={
                          data.content.passages.length > 1 ? "true" : undefined
                        }
                        key={passage.id}
                        id={"review-passage-" + passage.id}
                      >
                        <header className="reading-paper-head">
                          {data.content.passages.length > 1 && (
                            <p className="eyebrow passage-kind-badge">
                              Văn bản {passage.order}
                            </p>
                          )}
                          <h3>{passage.title}</h3>
                        </header>
                        <div lang="en">
                          <StructuredContent
                            blocks={passage.blocks}
                            highlights={
                              showEvidence
                                ? passageEvidence.filter(
                                    (ref) => ref.passageId === passage.id,
                                  )
                                : []
                            }
                            filledBlanks={completions}
                          />
                        </div>
                      </article>
                    ))}
                  </ActiveQuestion.Provider>
                </SelectQuestion.Provider>
                {(translated ||
                  data.content.passages.some(
                    (p) => aiPassageTranslations[p.id],
                  )) && (
                  <div
                    className="review-translation stack"
                    id="review-passage-translation"
                  >
                    <h3>Bản dịch đoạn văn</h3>
                    {data.content.passages.map((passage) => {
                      const translation = data.passageTranslations.find(
                        (item) => item.passageId === passage.id,
                      );
                      const aiText = aiPassageTranslations[passage.id];
                      return (
                        <section className="stack" key={passage.id}>
                          <h4>{passage.title}</h4>
                          {translation?.blocks.length ? (
                            <StructuredContent blocks={translation.blocks} />
                          ) : aiText ? (
                            <p>{aiText}</p>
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
            {data.content.passages.length > 0 && (
              <SplitPaneResizer
                containerRef={reviewSplitRef}
                ratio={split.ratio}
                onChange={split.setRatio}
                onReset={split.resetRatio}
              />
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
                  disabled={!previousEntry}
                  onClick={() => previousEntry && jump(previousEntry)}
                >
                  ← Câu trước
                </Button>
                <Button
                  variant="outline"
                  disabled={!nextEntry}
                  onClick={() => nextEntry && jump(nextEntry)}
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
                      hasAiExplanation={Object.hasOwn(aiRefs, item.position)}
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
                    {itemInfo.state !== "correct" && (
                      <div
                        className="error-cause-bar"
                        role="group"
                        aria-label={`Nguyên nhân sai câu ${readingNumber(item.ordinal)}`}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <span className="error-cause-label">Nguyên nhân sai:</span>
                        <div className="error-cause-pills">
                          {(
                            Object.entries(errorCauseLabels) as [
                              ErrorCause,
                              string,
                            ][]
                          ).map(([key, label]) => {
                            const selected = causes[item.id] === key;
                            return (
                              <button
                                key={key}
                                type="button"
                                className="error-cause-pill"
                                aria-pressed={selected}
                                disabled={causeBusy === item.id}
                                onClick={() => void toggleErrorCause(item.id, key)}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {!itemInfo.explanation?.trim() &&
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
                          part={item.part}
                          dictionaryScope={{
                            scope: "result",
                            id: result.id,
                            position: item.position,
                          }}
                          hidePassageTranslations={
                            data.content.passages.length > 0
                          }
                        />
                      )}
                  </div>
                );
              })}
              {active.part !== 5 && groupVocabulary.length > 0 && (
                <div className="ai-vocab-group">
                  <RecommendedVocabularyCard
                    items={groupVocabulary}
                    scope={{
                      scope: "result",
                      id: result.id,
                      position: active.position,
                    }}
                  />
                </div>
              )}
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
        <ReviewQuestionDrawer
          items={filtered.map(
            (item): ReviewDrawerItem => ({
              position: item.position,
              ordinal: item.ordinal,
              part: item.part,
              state: item.state,
              flagged: item.flagged,
            }),
          )}
          activePosition={active?.position}
          activePart={active?.part}
          activeOrdinal={active?.ordinal}
          counts={result.counts}
          activeFilter={filter}
          onFilterChange={setFilter}
          onPrevious={
            previousEntry ? () => jump(previousEntry) : undefined
          }
          onNext={nextEntry ? () => jump(nextEntry) : undefined}
          onSelect={(targetPosition) => {
            const target = filtered.find(
              (item) => item.position === targetPosition,
            );
            if (target) jump(target);
          }}
        />
        {data?.content.passages.length ? (
          <PassageHighlighter root={root} versionId={result.versionId} />
        ) : null}
      </div>
    </DictionaryProvider>
  );
}
