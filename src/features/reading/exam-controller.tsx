"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink, ReadingSkeleton } from "@/components/reading-ui";
import { loadWindow } from "./client";
import { SessionSync, viewBeforeSync, type SaveState } from "./session-sync";
import { SessionTimer } from "./session-timer";
import {
  isOption,
  modeLabels,
  type ExamWindow,
  type Option,
  type Session,
} from "./contract";
import { move, progress, windowKey } from "./exam-state";
import { Navigator, PassagePanel, QuestionPanel } from "./exam-panels";
import { ActiveQuestion, SelectQuestion } from "./structured-content";
import {
  aiEvidence,
  aiEvidenceId,
  evidenceFor,
  questionEvidence,
} from "./evidence";
import type { VerifiedExplanation } from "./ai-content";
import {
  mergeVocabularyItems,
  type AiVocabularyItem,
} from "./ai-vocabulary";
import type { Evidence } from "./result-contract";
import {
  AiFeedback,
  RecommendedVocabularyCard,
  readAi,
  type AiStatus,
} from "./ai-ui";
import { DictionaryProvider } from "@/features/dictionary/dictionary-provider";
import { StudyNotes } from "./study-notes";
import { PassageHighlighter } from "./passage-highlighter";
import {
  clearOptionElimination,
  loadEliminations,
  saveEliminations,
  toggleElimination,
  type EliminationMap,
} from "./option-eliminations";
import { SplitPaneResizer, useSplitRatio } from "./split-pane";
import {
  ReadingFontControl,
  type ReadingFontSize,
} from "./reading-font-control";
import "./practice-tools.css";

const saveLabels: Record<SaveState, string> = {
  opening: "Đang đồng bộ phiên…",
  idle: "Chưa có thay đổi",
  writing: "Chưa lưu vào thiết bị",
  device: "Đã lưu trên thiết bị",
  syncing: "Đang đồng bộ…",
  synced: "Đã lưu vào máy chủ",
  offline: "Mất kết nối",
  failed: "Đồng bộ thất bại",
  conflict: "Có xung đột dữ liệu",
  other: "Tab khác đang giữ quyền ghi",
  locked: "Phiên đã khóa",
};

export function ExamController({
  session,
  initialWindow,
  initialPosition,
}: {
  session: Session;
  initialWindow: ExamWindow;
  initialPosition?: number;
}) {
  const router = useRouter();
  const manifest = session.manifest;
  const initialEntry =
    manifest.find(
      (item) => item.position === (initialPosition ?? session.cursorPosition),
    ) ?? manifest[0];
  const [readingSize, setReadingSize] = useState<ReadingFontSize>("standard");
  const [focusMode, setFocusMode] = useState(false);
  const split = useSplitRatio();
  const splitBodyRef = useRef<HTMLDivElement>(null);
  const [showGroup, setShowGroup] = useState(true);
  const [showEvidence, setShowEvidence] = useState(true);
  const hydratedAi = useRef(new Set<number>());
  const [instantFeedback, setInstantFeedback] = useState(false);
  const [aiRefs, setAiRefs] = useState<Record<number, Evidence[]>>({});
  const [aiVocab, setAiVocab] = useState<Record<number, AiVocabularyItem[]>>(
    {},
  );
  const [aiPassageTranslations, setAiPassageTranslations] = useState<
    Record<string, string>
  >({});
  const receiveAiEvidence = useCallback(
    (target: number, value: VerifiedExplanation) => {
      const refs = aiEvidence(value, session.versionId, target);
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
    [session.versionId],
  );
  const [fullscreen, setFullscreen] = useState(false);
  const [toolError, setToolError] = useState("");
  const [eliminations, setEliminations] = useState<EliminationMap>({});
  useEffect(() => {
    try {
      setEliminations(loadEliminations(window.localStorage, session.id));
    } catch {
      setEliminations({});
    }
  }, [session.id]);
  const handleToggleEliminate = useCallback(
    (questionId: string, option: Option, selectedOption?: Option) => {
      setEliminations((prev) => {
        const next = toggleElimination(prev, questionId, option, selectedOption);
        if (next === prev) return prev;
        try {
          saveEliminations(window.localStorage, session.id, next);
        } catch {
          /* Ignore storage errors. */
        }
        return next;
      });
    },
    [session.id],
  );
  const shell = useRef<HTMLDivElement>(null);
  const checkBusy = useRef(false);
  const [selectedPosition, setSelectedPosition] = useState<number | undefined>(
    initialPosition,
  );
  const [sync, setSync] = useState(() => viewBeforeSync(session));
  const engine = useRef<SessionSync>(null);
  useEffect(() => {
    const current = new SessionSync(session, setSync);
    engine.current = current;
    void current.start();
    return () => {
      current.dispose();
      engine.current = null;
    };
  }, [session]);
  const position = selectedPosition ?? sync.position ?? initialEntry.position;
  const { answers, flags } = sync;
  const locked =
    !sync.owned ||
    sync.conflict ||
    sync.state === "locked" ||
    sync.clock.timing.status === "paused";
  const expire = useCallback(() => engine.current?.expire(), []);
  const resync = useCallback(() => {
    void engine.current?.refresh();
  }, []);
  const [windows, setWindows] = useState<Record<string, ExamWindow>>(() => ({
    [windowKey(initialEntry)]: initialWindow,
  }));
  const [windowError, setWindowError] = useState<string>();
  const [windowRetry, retryWindow] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [exitWarning, setExitWarning] = useState("");
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<{
    position: number;
    message: string;
  }>();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const submitDialog = useRef<HTMLDialogElement>(null);
  const submittingNow = useRef(false);
  const inFlight = useRef(new Map<string, Promise<ExamWindow>>());
  const navigator = useRef<HTMLDialogElement>(null);
  const navigatorButton = useRef<HTMLButtonElement>(null);
  const focusQuestion = useRef(false);
  const openingCursor = useRef<number | undefined>(initialPosition);
  useEffect(() => {
    if (sync.state === "opening" || openingCursor.current === undefined) return;
    const cursor = openingCursor.current;
    openingCursor.current = undefined;
    if (!locked) engine.current?.edit({ changes: [], cursor });
  }, [locked, sync.state]);
  const resultHref =
    "/results/" + session.id + (sync.unsent ? "?unsynced=1" : "");

  useEffect(() => {
    if (sync.ready && sync.clock.timing.submission && !sync.offline)
      router.replace(resultHref);
  }, [
    router,
    resultHref,
    sync.clock.timing.submission,
    sync.offline,
    sync.ready,
  ]);

  const entry =
    manifest.find((item) => item.position === position) ?? initialEntry;
  const activeKey = windowKey(entry);
  const activeWindow = windows[activeKey];
  const question = activeWindow?.questions.find(
    (item) => item.position === position,
  );
  const isPractice = session.mode === "practice";
  const activeChecked = isPractice ? sync.checked.get(position) : undefined;
  const activeEvidence = useMemo(
    () =>
      activeWindow && isPractice
        ? evidenceFor(
            activeWindow.passages,
            questionEvidence(activeWindow.questions, (item) =>
              showGroup || item.position === position
                ? [
                    ...(sync.checked.get(item.position)?.explanation.evidence ??
                      []),
                    ...(aiRefs[item.position] ?? []),
                  ]
                : [],
            ),
            session.versionId,
          )
        : undefined,
    [
      activeWindow,
      isPractice,
      showGroup,
      sync.checked,
      aiRefs,
      position,
      session.versionId,
    ],
  );
  useEffect(() => {
    if (!isPractice || !showEvidence || !activeWindow?.passages.length) return;
    const targets = activeWindow.questions.filter((item) => {
      if (item.part !== 6 && item.part !== 7) return false;
      const visible = showGroup || item.position === position;
      return (
        visible &&
        sync.checked.has(item.position) &&
        !Object.hasOwn(aiRefs, item.position) &&
        !hydratedAi.current.has(item.position)
      );
    });
    if (!targets.length) return;
    const controller = new AbortController();
    for (const item of targets) {
      hydratedAi.current.add(item.position);
      void readAi<AiStatus>(
        { scope: "session", id: session.id, position: String(item.position) },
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
    isPractice,
    showEvidence,
    activeWindow,
    showGroup,
    position,
    sync.checked,
    aiRefs,
    session.id,
    receiveAiEvidence,
  ]);

  const filledBlanks = useMemo(() => {
    if (!isPractice || !activeWindow) return undefined;
    const map = new Map<string, string>();
    for (const item of activeWindow.questions) {
      if (item.part !== 6) continue;
      const checkedItem = sync.checked.get(item.position);
      if (!checkedItem) continue;
      const option = item.options.find(
        (opt) => opt.ordinal === checkedItem.correctOption,
      );
      if (option) {
        map.set(
          item.id,
          `${String.fromCharCode(64 + checkedItem.correctOption)}. ${option.body}`,
        );
      }
    }
    return map.size ? map : undefined;
  }, [isPractice, activeWindow, sync.checked]);
  const totals = useMemo(
    () => progress(manifest, answers),
    [manifest, answers],
  );
  const previous = move(manifest, position, "previous", { byGroup: showGroup });
  const next = move(manifest, position, "next", { byGroup: showGroup });

  const fetchWindow = useCallback(
    (item: (typeof manifest)[number]) => {
      const key = windowKey(item);
      let task = inFlight.current.get(key);
      if (!task) {
        task = loadWindow(session.id, item.position)
          .then((data) => {
            setWindows((cache) => ({ ...cache, [key]: data }));
            return data;
          })
          .finally(() => inFlight.current.delete(key));
        inFlight.current.set(key, task);
      }
      return task;
    },
    [session.id],
  );

  useEffect(() => {
    if (activeWindow) return;
    let active = true;
    fetchWindow(entry).catch(() => {
      if (active) setWindowError(activeKey);
    });
    return () => {
      active = false;
    };
  }, [entry, activeKey, activeWindow, fetchWindow, windowRetry]);

  useEffect(() => {
    if (!activeWindow) return;
    const groupFirst = manifest.findIndex(
      (item) => windowKey(item) === activeKey,
    );
    const before = manifest[groupFirst - 1];
    const after = manifest.find(
      (item, index) => index > groupFirst && windowKey(item) !== activeKey,
    );
    for (const item of [before, after]) {
      if (item && !windows[windowKey(item)])
        void fetchWindow(item).catch(() => {});
    }
  }, [activeKey, activeWindow, fetchWindow, manifest, windows]);

  useEffect(() => {
    if (question && focusQuestion.current) {
      focusQuestion.current = false;
      const heading = document.getElementById("question-heading-" + position);
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "nearest" });
    }
  }, [question, position]);

  const navigate = useCallback(
    (target: number, focus = true) => {
      if (!manifest.some((item) => item.position === target)) return;
      if (target === position) {
        navigator.current?.close();
        return;
      }
      focusQuestion.current = focus;
      navigator.current?.close();
      setWindowError(undefined);
      setCheckError(undefined);
      setSelectedPosition(target);
      if (sync.state === "opening") openingCursor.current = target;
      else {
        openingCursor.current = undefined;
        engine.current?.edit({ changes: [], cursor: target });
      }
    },
    [manifest, position, sync.state],
  );

  const deferredCheckUntil = useRef<Record<number, number>>({});
  const choose = useCallback(
    (
      option: Option | null,
      targetPosition = position,
      options?: { fromOptionText?: boolean },
    ) => {
      const targetQuestion = activeWindow?.questions.find(
        (item) => item.position === targetPosition,
      );
      if (
        locked ||
        checking ||
        sync.checked.has(targetPosition) ||
        !targetQuestion ||
        (option !== null &&
          !targetQuestion.options.some((item) => item.ordinal === option))
      )
        return;
      if (options?.fromOptionText && option !== null) {
        deferredCheckUntil.current[targetPosition] = Date.now() + 300;
      } else {
        delete deferredCheckUntil.current[targetPosition];
      }
      if (option !== null) {
        setEliminations((prev) => {
          const next = clearOptionElimination(prev, targetQuestion.id, option);
          if (next === prev) return prev;
          try {
            saveEliminations(window.localStorage, session.id, next);
          } catch {
            /* Ignore storage errors. */
          }
          return next;
        });
      }
      setCheckError(undefined);
      engine.current?.edit({ changes: [{ position: targetPosition, option }] });
    },
    [activeWindow, sync.checked, checking, locked, position, session.id],
  );
  const handleCheck = useCallback(
    async (targetPosition = position) => {
      const selected = answers[targetPosition];
      if (
        !isPractice ||
        locked ||
        sync.checked.has(targetPosition) ||
        selected === undefined ||
        checkBusy.current ||
        !engine.current
      )
        return;
      checkBusy.current = true;
      setChecking(true);
      setCheckError(undefined);
      try {
        await engine.current.checkAnswer(targetPosition, selected);
      } catch (error) {
        setCheckError({
          position: targetPosition,
          message:
            error instanceof Error
              ? error.message
              : "Chưa kiểm tra được đáp án. Hãy thử lại.",
        });
      } finally {
        checkBusy.current = false;
        setChecking(false);
      }
    },
    [sync.checked, answers, isPractice, locked, position],
  );
  const groupQuestions = activeWindow?.questions ?? [];
  const visibleQuestions =
    showGroup && entry.groupId !== null
      ? groupQuestions
      : question
        ? [question]
        : [];
  const practiceGroupVocabulary =
    isPractice && question && question.part !== 5
      ? mergeVocabularyItems(
          visibleQuestions.map((item) => {
            const checked = sync.checked.get(item.position);
            if (!checked) return [];
            const official = (checked.explanation.vocabulary ?? [])
              .filter((vocab) => vocab.term?.trim())
              .map((vocab) => ({
                term: vocab.term,
                meaningVi: vocab.meaningVi ?? "",
                ...(vocab.partOfSpeech
                  ? { partOfSpeech: vocab.partOfSpeech }
                  : {}),
              }));
            return [...official, ...(aiVocab[item.position] ?? [])];
          }),
        )
      : [];
  const pendingChecks = visibleQuestions.filter(
    (item) =>
      answers[item.position] !== undefined && !sync.checked.has(item.position),
  );
  const autoAttempt = useRef("");
  useEffect(() => {
    if (
      !isPractice ||
      !instantFeedback ||
      locked ||
      checking ||
      sync.offline ||
      !sync.ready
    )
      return;
    const pending = activeWindow?.questions.find(
      (item) =>
        answers[item.position] !== undefined &&
        !sync.checked.has(item.position),
    );
    if (!pending) return;
    const key = `${pending.position}:${answers[pending.position]}`;
    if (autoAttempt.current === key) return;
    const waitMs =
      (deferredCheckUntil.current[pending.position] ?? 0) - Date.now();
    if (waitMs > 0) {
      const timer = setTimeout(() => {
        delete deferredCheckUntil.current[pending.position];
        if (autoAttempt.current === key) return;
        autoAttempt.current = key;
        void handleCheck(pending.position);
      }, waitMs);
      return () => clearTimeout(timer);
    }
    delete deferredCheckUntil.current[pending.position];
    autoAttempt.current = key;
    void handleCheck(pending.position);
  }, [
    activeWindow,
    answers,
    sync.checked,
    sync.offline,
    sync.ready,
    isPractice,
    instantFeedback,
    locked,
    checking,
    handleCheck,
  ]);
  useEffect(() => {
    const changed = () =>
      setFullscreen(document.fullscreenElement === shell.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  async function toggleFullscreen() {
    setToolError("");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shell.current?.requestFullscreen();
    } catch {
      setToolError(
        "Trình duyệt chưa cho phép toàn màn hình. Bạn có thể dùng chế độ Tập trung.",
      );
    }
  }
  async function checkGroup() {
    if (
      !isPractice ||
      locked ||
      checkBusy.current ||
      !engine.current ||
      !pendingChecks.length
    )
      return;
    checkBusy.current = true;
    setChecking(true);
    setCheckError(undefined);
    let targetPosition = position;
    try {
      // Reuse the same ACK/revision/idempotency path as a single check.
      for (const item of pendingChecks) {
        targetPosition = item.position;
        await engine.current.checkAnswer(item.position, answers[item.position]);
      }
    } catch (error) {
      setCheckError({
        position: targetPosition,
        message:
          error instanceof Error
            ? error.message
            : "Chưa kiểm tra được cả nhóm. Hãy thử lại.",
      });
    } finally {
      checkBusy.current = false;
      setChecking(false);
    }
  }
  const jumpToEvidence = useCallback((evidenceId: string) => {
    const container = document.getElementById("exam-passages");
    const target = container?.querySelector<HTMLElement>(
      `mark[data-evidence~="${evidenceId}"]`,
    );
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.focus({ preventScroll: true });
  }, []);
  const toggle = useCallback(() => {
    if (!locked)
      engine.current?.edit({
        changes: [{ position, flagged: !flags.has(position) }],
      });
  }, [flags, locked, position]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.repeat ||
        navigator.current?.open ||
        submitDialog.current?.open
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest(
          "textarea,select,[contenteditable='true'],input:not([type='radio']),[data-dictionary-ui]",
        )
      )
        return;
      if (event.key === "[" && previous) {
        event.preventDefault();
        navigate(previous);
      } else if (event.key === "]" && next) {
        event.preventDefault();
        navigate(next);
      } else if (!locked && !activeChecked && /^[a-d]$/i.test(event.key)) {
        const option = event.key.toLowerCase().charCodeAt(0) - 96;
        if (isOption(option)) {
          event.preventDefault();
          choose(option);
        }
      } else if (!locked && event.key.toLowerCase() === "f") {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeChecked, choose, locked, navigate, next, previous, toggle]);

  async function exit(force = false) {
    setExiting(true);
    const result = await engine.current?.leave();
    if (!force && result?.pending) {
      setExitWarning(
        result.durable
          ? "Bản nháp còn trên thiết bị. Hãy đồng bộ hoặc tiếp tục thoát."
          : "Các thao tác chưa lưu trên thiết bị có thể bị mất nếu thoát.",
      );
      setExiting(false);
      return;
    }
    await engine.current?.release();
    router.push("/reading/" + session.testId);
  }
  async function confirmSubmission() {
    if (submittingNow.current || !engine.current) return;
    submittingNow.current = true;
    setSubmitting(true);
    setSubmitError("");
    try {
      const status = await engine.current.submit();
      if (status) router.replace("/results/" + session.id);
      // The authoritative status drives navigation when the deadline won the race.
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Chưa nhận được xác nhận nộp bài. Hãy thử lại.",
      );
    } finally {
      submittingNow.current = false;
      setSubmitting(false);
    }
  }
  const selectQuestionById = useCallback(
    (id: string) => {
      const target = manifest.find((item) => item.questionId === id);
      if (!target) return;
      navigate(target.position);
      const card = document
        .getElementById("exam-question")
        ?.querySelector<HTMLElement>(`[data-position="${target.position}"]`);
      card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
    [manifest, navigate],
  );
  const navProps = {
    manifest,
    active: position,
    answers,
    checked: sync.checked,
    isPractice,
    flags,
    totals: totals.parts,
    jump: navigate,
  };
  const first = manifest[0]?.position;
  const last = manifest.at(-1)?.position;
  return (
    <DictionaryProvider
      scope={{ scope: "practice", id: session.id, position }}
      enabled={session.mode === "practice" || session.mode === "wrong_retry"}
    >
      <div
        ref={shell}
        className="exam-shell"
        data-reading-size={readingSize}
        data-focus={focusMode}
        data-wide-passage={split.isWide}
      >
        <header className="exam-header">
          <div className="exam-heading">
            <p>
              {modeLabels[session.mode]} · Part {entry.part}
            </p>
            <h1>{session.title}</h1>
          </div>
          <div className="exam-status">
            <SessionTimer
              clock={sync.clock}
              sessionId={session.id}
              mode={session.mode}
              offline={sync.offline}
              expire={expire}
              resync={resync}
            />
            <span>
              {totals.answered}/{manifest.length} đã trả lời
            </span>
            <span role="status">
              {saveLabels[sync.state]}
              {sync.offline && sync.unsent && sync.durable
                ? " · Đã lưu trên thiết bị"
                : ""}
            </span>
          </div>
          <div className="actions exam-actions">
            <Button
              variant="outline"
              onClick={() => void exit()}
              disabled={exiting}
            >
              Thoát
            </Button>
            {!session.deadlineAt &&
              sync.owned &&
              !sync.conflict &&
              sync.state !== "locked" && (
                <Button
                  variant="outline"
                  disabled={sync.offline || checking}
                  onClick={() => {
                    engine.current?.edit({
                      changes: [],
                      transition:
                        sync.clock.timing.status === "paused"
                          ? "resume"
                          : "pause",
                    });
                    void engine.current?.flush();
                  }}
                >
                  {sync.clock.timing.status === "paused"
                    ? "Tiếp tục đồng hồ"
                    : "Tạm dừng"}
                </Button>
              )}
            {sync.clock.timing.submission ? (
              <ButtonLink prefetch={false} href={resultHref}>
                Xem kết quả
              </ButtonLink>
            ) : (
              <Button
                disabled={
                  !sync.owned ||
                  sync.conflict ||
                  sync.state === "locked" ||
                  checking
                }
                onClick={() => {
                  setSubmitError("");
                  submitDialog.current?.showModal();
                  setConfirmOpen(true);
                }}
              >
                Nộp bài
              </Button>
            )}
          </div>
        </header>
        <div className="reading-tools" aria-label="Tùy chỉnh đọc">
          <ReadingFontControl
            value={readingSize}
            onChange={setReadingSize}
            selectLabel="Cỡ chữ khi làm bài"
          />
          {isPractice && (
            <label className="check-row">
              <input
                type="checkbox"
                checked={instantFeedback}
                onChange={(event) => {
                  autoAttempt.current = "";
                  setInstantFeedback(event.target.checked);
                }}
              />
              Hiện đáp án ngay sau khi chọn
            </label>
          )}
          {entry.groupId !== null && (
            <label className="check-row">
              <input
                type="checkbox"
                checked={showGroup}
                onChange={(event) => setShowGroup(event.target.checked)}
              />
              Hiện cả nhóm câu
            </label>
          )}
          <Button
            variant="outline"
            aria-pressed={fullscreen}
            onClick={() => void toggleFullscreen()}
          >
            {fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
          </Button>
          {isPractice && activeWindow?.passages.length ? (
            <Button
              variant="outline"
              aria-pressed={showEvidence}
              onClick={() => setShowEvidence((current) => !current)}
            >
              Dẫn chứng
            </Button>
          ) : null}
          {entry.groupId !== null && (
            <Button
              variant="outline"
              className="wide-passage-control"
              aria-pressed={split.isWide}
              onClick={split.toggleWide}
            >
              Đoạn văn rộng
            </Button>
          )}
          <Button
            variant="outline"
            className="focus-control"
            aria-pressed={focusMode}
            onClick={() => setFocusMode(!focusMode)}
          >
            Tập trung
          </Button>
        </div>
        {toolError && <p role="status">{toolError}</p>}
        <progress
          className="exam-progress"
          aria-label="Tiến độ trả lời"
          value={totals.answered}
          max={manifest.length}
        />
        <div className="exam-notice">
          {sync.state === "locked" && (
            <p className="notice" role="status">
              Phiên chỉ đọc.{" "}
              {sync.clock.timing.submission?.state === "queued" &&
                "Đã khóa và đang chờ xử lý nộp bài. "}
              {sync.unsent
                ? "Bản nháp chưa được máy chủ xác nhận không tính vào bài nộp."
                : "Các thao tác mới không được lưu."}
            </p>
          )}
          {sync.state === "other" && (
            <div className="notice actions">
              <span>Phiên đang mở ở tab hoặc thiết bị khác.</span>
              <Button
                variant="outline"
                onClick={() => void engine.current?.refresh("takeover")}
              >
                Chuyển quyền ghi sang tab này
              </Button>
            </div>
          )}
          {sync.conflict && (
            <div className="notice actions" role="alert">
              <span>Máy chủ và bản nháp có thay đổi khác nhau.</span>
              <Button
                variant="outline"
                onClick={() => void engine.current?.resolve(true)}
              >
                Giữ thay đổi trên thiết bị
              </Button>
              <Button
                variant="outline"
                onClick={() => void engine.current?.resolve(false)}
              >
                Dùng bản máy chủ
              </Button>
            </div>
          )}
          {sync.message && (
            <div className="notice actions" role="alert">
              <span>{sync.message}</span>
              {!sync.offline && sync.state !== "locked" && !sync.conflict && (
                <Button
                  variant="outline"
                  onClick={() =>
                    sync.owned ? void engine.current?.flush() : resync()
                  }
                >
                  Thử đồng bộ lại
                </Button>
              )}
            </div>
          )}
          {exitWarning && (
            <div className="notice actions" role="alert">
              <span>{exitWarning}</span>
              <Button variant="outline" onClick={() => void exit()}>
                Thử lưu rồi thoát
              </Button>
              <Button variant="outline" onClick={() => void exit(true)}>
                Tiếp tục thoát
              </Button>
              <Button variant="outline" onClick={() => setExitWarning("")}>
                Ở lại
              </Button>
            </div>
          )}
        </div>
        <div
          ref={splitBodyRef}
          className="exam-body"
          data-has-passage={entry.groupId !== null}
          style={
            entry.groupId !== null
              ? ({ "--split-left": `${split.ratio}%` } as CSSProperties)
              : undefined
          }
        >
          {activeWindow?.passages.length ? (
            <SelectQuestion.Provider value={selectQuestionById}>
              <ActiveQuestion.Provider value={entry.questionId}>
                <PassagePanel
                  key={activeKey}
                  passages={activeWindow.passages}
                  highlights={showEvidence ? activeEvidence?.valid : []}
                  filledBlanks={filledBlanks}
                  translations={
                    isPractice
                      ? [
                          ...(sync.passageTranslations ?? []),
                          ...activeWindow.passages
                            .filter(
                              (p) =>
                                !sync.passageTranslations?.some(
                                  (t) => t.passageId === p.id,
                                ) && aiPassageTranslations[p.id],
                            )
                            .map((p) => ({
                              passageId: p.id,
                              blocks: [
                                {
                                  kind: "text" as const,
                                  id: `ai-tr-${p.id}`,
                                  text: aiPassageTranslations[p.id],
                                },
                              ],
                            })),
                        ]
                      : undefined
                  }
                />
              </ActiveQuestion.Provider>
            </SelectQuestion.Provider>
          ) : null}
          {activeWindow?.passages.length ? (
            <SplitPaneResizer
              containerRef={splitBodyRef}
              ratio={split.ratio}
              onChange={split.setRatio}
              onReset={split.resetRatio}
            />
          ) : null}
          <section
            className="exam-pane question-pane"
            tabIndex={0}
            id="exam-question"
            aria-label="Câu hỏi"
          >
            <div className="stack">
              {question ? (
                <>
                  {activeWindow?.passages.length ? (
                    <a className="mobile-jump text-link" href="#exam-passages">
                      ↑ Về đoạn văn
                    </a>
                  ) : null}
                  {isPractice && visibleQuestions.length > 1 && (
                    <div className="group-check actions">
                      <Button
                        disabled={
                          locked || checking || pendingChecks.length === 0
                        }
                        onClick={() => void checkGroup()}
                      >
                        {checking
                          ? "Đang kiểm tra…"
                          : `Kiểm tra nhóm (${pendingChecks.length})`}
                      </Button>
                      <small>Kiểm tra các câu đã chọn đáp án.</small>
                    </div>
                  )}
                  {visibleQuestions.map((item) => {
                    const checked = isPractice
                      ? sync.checked.get(item.position)
                      : undefined;
                    const refs =
                      checked && activeWindow
                        ? evidenceFor(
                            activeWindow.passages,
                            checked.explanation.evidence,
                            session.versionId,
                          )
                        : undefined;
                    return (
                      <div
                        key={item.id}
                        className="group-question stack"
                        data-active={item.position === position}
                        data-position={item.position}
                        onFocusCapture={() => {
                          if (item.position !== position)
                            navigate(item.position, false);
                        }}
                        onClick={() => {
                          if (
                            item.position !== position &&
                            window.getSelection()?.isCollapsed
                          )
                            navigate(item.position, false);
                        }}
                      >
                        <QuestionPanel
                          headingId={"question-heading-" + item.position}
                          question={item}
                          answer={answers[item.position]}
                          flagged={flags.has(item.position)}
                          locked={locked}
                          isPractice={isPractice}
                          dictionaryEnabled={
                            session.mode === "practice" ||
                            session.mode === "wrong_retry"
                          }
                          checked={checked}
                          checking={checking}
                          checkError={
                            checkError?.position === item.position
                              ? checkError.message
                              : undefined
                          }
                          evidence={refs}
                          choose={(option, options) =>
                            choose(option, item.position, options)
                          }
                          flag={() => {
                            if (!locked)
                              engine.current?.edit({
                                changes: [
                                  {
                                    position: item.position,
                                    flagged: !flags.has(item.position),
                                  },
                                ],
                              });
                          }}
                          onCheck={() => void handleCheck(item.position)}
                          onJumpEvidence={jumpToEvidence}
                          hasAiExplanation={Object.hasOwn(aiRefs, item.position)}
                          eliminated={
                            eliminations[item.id]
                              ? new Set(eliminations[item.id])
                              : undefined
                          }
                          onToggleEliminate={(option) =>
                            handleToggleEliminate(
                              item.id,
                              option,
                              answers[item.position],
                            )
                          }
                        />
                        {checked &&
                          !checked.explanation.explanation?.trim() &&
                          !checked.explanation.explanationTranslationVi?.trim() && (
                            <AiFeedback
                              onEvidence={receiveAiEvidence}
                              onJumpEvidence={(index) =>
                                jumpToEvidence(
                                  aiEvidenceId(item.position, index),
                                )
                              }
                              key={item.position}
                              scope="practice"
                              id={session.id}
                              position={item.position}
                              part={item.part}
                              dictionaryScope={{
                                scope: "practice",
                                id: session.id,
                                position: item.position,
                              }}
                              autoGenerate={item.position === position}
                              hidePassageTranslations={
                                !!activeWindow?.passages.length
                              }
                            />
                          )}
                      </div>
                    );
                  })}
                  {isPractice && practiceGroupVocabulary.length > 0 && (
                    <div className="ai-vocab-group">
                      <RecommendedVocabularyCard
                        items={practiceGroupVocabulary}
                        scope={{
                          scope: "practice",
                          id: session.id,
                          position,
                        }}
                      />
                    </div>
                  )}
                  {(isPractice || session.mode === "wrong_retry") && (
                    <StudyNotes
                      key={entry.questionId}
                      root={shell}
                      versionId={session.versionId}
                      questionId={entry.questionId}
                      ordinal={entry.ordinal}
                    />
                  )}
                </>
              ) : windowError === activeKey ? (
                <div className="stack">
                  <p className="notice error" role="alert">
                    Chưa tải được câu hỏi.
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setWindowError(undefined);
                      retryWindow((value) => value + 1);
                    }}
                  >
                    Thử lại
                  </Button>
                </div>
              ) : (
                <ReadingSkeleton label="Đang tải câu hỏi" />
              )}
              <div className="actions exam-extra">
                <Button
                  variant="outline"
                  disabled={!first || first === position}
                  onClick={() => first && navigate(first)}
                >
                  Câu đầu
                </Button>
                <Button
                  variant="outline"
                  disabled={!last || last === position}
                  onClick={() => last && navigate(last)}
                >
                  Câu cuối
                </Button>
                {session.selectedParts.map((part) => (
                  <Button
                    variant="outline"
                    key={part}
                    onClick={() => {
                      const start = move(manifest, position, part);
                      if (start) navigate(start);
                    }}
                  >
                    Đến Part {part}
                  </Button>
                ))}
              </div>
              <details className="shortcut-help">
                <summary>Phím tắt</summary>
                <p>A–D để chọn đáp án, F để đánh dấu, [ và ] để chuyển câu.</p>
              </details>
            </div>
          </section>
        </div>
        <nav className="exam-footer" aria-label="Điều hướng câu">
          <Button
            variant="outline"
            disabled={!previous}
            onClick={() => previous && navigate(previous)}
          >
            ← Câu trước
          </Button>
          <Button
            variant="outline"
            ref={navigatorButton}
            aria-haspopup="dialog"
            onClick={() => navigator.current?.showModal()}
          >
            Danh sách câu{" "}
            <span className="exam-position" aria-hidden="true">
              {position}/{manifest.length}
            </span>
          </Button>
          <Button
            variant="outline"
            disabled={!next}
            onClick={() => next && navigate(next)}
          >
            Câu tiếp →
          </Button>
        </nav>
        <dialog
          className="native-dialog stack"
          ref={submitDialog}
          aria-labelledby="submit-title"
          onClose={() => setConfirmOpen(false)}
          onCancel={(event) => {
            if (submittingNow.current) event.preventDefault();
          }}
        >
          <h2 id="submit-title">Xác nhận nộp bài</h2>
          <dl className="submit-totals">
            <div>
              <dt>Tổng số câu</dt>
              <dd>{manifest.length}</dd>
            </div>
            <div>
              <dt>Đã trả lời</dt>
              <dd>{totals.answered}</dd>
            </div>
            <div>
              <dt>Bỏ trống</dt>
              <dd>{manifest.length - totals.answered}</dd>
            </div>
            <div>
              <dt>Đã đánh dấu</dt>
              <dd>{flags.size}</dd>
            </div>
            {session.deadlineAt && confirmOpen && (
              <div>
                <dt>Còn lại</dt>
                <dd>
                  <SessionTimer
                    clock={sync.clock}
                    sessionId={session.id}
                    mode={session.mode}
                    offline={sync.offline}
                    expire={expire}
                    resync={resync}
                    displayOnly
                  />
                </dd>
              </div>
            )}
          </dl>
          {confirmOpen && (
            <p role="status">
              {saveLabels[sync.state]}
              {sync.unsent &&
                " · Còn thay đổi chưa xác nhận. Máy chủ phải xác nhận các thay đổi trước khi nộp thủ công."}
            </p>
          )}
          {submitError && (
            <p className="notice error" role="alert">
              {submitError}
            </p>
          )}
          <div className="actions">
            <Button
              autoFocus
              variant="outline"
              onClick={() => submitDialog.current?.close()}
              disabled={submitting}
            >
              Quay lại làm bài
            </Button>
            <Button
              onClick={() => void confirmSubmission()}
              disabled={
                submitting || sync.offline || !sync.owned || sync.conflict
              }
            >
              {submitting ? "Đang nộp…" : "Xác nhận nộp bài"}
            </Button>
          </div>
        </dialog>
        <dialog
          className="native-dialog question-drawer"
          ref={navigator}
          aria-labelledby="drawer-title"
          onClose={() => {
            if (!focusQuestion.current) navigatorButton.current?.focus();
          }}
        >
          <div className="dialog-heading">
            <h2 id="drawer-title">Danh sách câu</h2>
            <Button
              variant="outline"
              onClick={() => navigator.current?.close()}
            >
              Đóng
            </Button>
          </div>
          <Navigator {...navProps} />
        </dialog>
        {activeWindow?.passages.length ? (
          <PassageHighlighter root={shell} versionId={session.versionId} />
        ) : null}
      </div>
    </DictionaryProvider>
  );
}
