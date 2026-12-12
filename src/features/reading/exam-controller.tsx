"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { ActiveQuestion } from "./structured-content";
import { evidenceFor } from "./evidence";
import { AiFeedback } from "./ai-ui";
import { DictionaryProvider } from "@/features/dictionary/dictionary-provider";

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
}: {
  session: Session;
  initialWindow: ExamWindow;
}) {
  const router = useRouter();
  const manifest = session.manifest;
  const initialEntry =
    manifest.find((item) => item.position === session.cursorPosition) ??
    manifest[0];
  const [readingSize, setReadingSize] = useState("standard");
  const [focusMode, setFocusMode] = useState(false);
  const [widePassage, setWidePassage] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState<number>();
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
  const openingCursor = useRef<number>(undefined);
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
      activeWindow && activeChecked
        ? evidenceFor(
            activeWindow.passages,
            activeChecked.explanation.evidence,
            session.versionId,
          )
        : undefined,
    [activeWindow, activeChecked, session.versionId],
  );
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
  const previous = move(manifest, position, "previous");
  const next = move(manifest, position, "next");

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
      const heading = document.getElementById("question-heading");
      heading?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 700px)").matches)
        heading?.scrollIntoView({ block: "nearest" });
    }
  }, [question]);

  const navigate = useCallback(
    (target: number) => {
      if (!manifest.some((item) => item.position === target)) return;
      if (target === position) {
        navigator.current?.close();
        return;
      }
      focusQuestion.current = true;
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

  const choose = useCallback(
    (option: Option | null) => {
      if (
        locked ||
        checking ||
        activeChecked ||
        !question ||
        (option !== null &&
          !question.options.some((item) => item.ordinal === option))
      )
        return;
      setCheckError(undefined);
      engine.current?.edit({ changes: [{ position, option }] });
    },
    [activeChecked, checking, locked, position, question],
  );
  const handleCheck = useCallback(async () => {
    const selected = answers[position];
    if (
      !isPractice ||
      locked ||
      activeChecked ||
      selected === undefined ||
      checking ||
      !engine.current
    )
      return;
    setChecking(true);
    setCheckError(undefined);
    try {
      await engine.current.checkAnswer(position, selected);
    } catch (error) {
      setCheckError({
        position,
        message:
          error instanceof Error
            ? error.message
            : "Chưa kiểm tra được đáp án. Hãy thử lại.",
      });
    } finally {
      setChecking(false);
    }
  }, [activeChecked, answers, checking, isPractice, locked, position]);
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
    <DictionaryProvider scope={{ scope: "practice", id: session.id, position }} enabled={session.mode === "practice" || session.mode === "wrong_retry"}>
    <div
      className="exam-shell"
      data-reading-size={readingSize}
      data-focus={focusMode}
      data-wide-passage={widePassage}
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
        <label>
          Cỡ chữ
          <select
            aria-label="Cỡ chữ khi làm bài"
            value={readingSize}
            onChange={(event) => setReadingSize(event.target.value)}
          >
            <option value="standard">Chuẩn</option>
            <option value="large">Lớn</option>
          </select>
        </label>
        {entry.groupId !== null && (
          <Button
            variant="outline"
            className="wide-passage-control"
            aria-pressed={widePassage}
            onClick={() => setWidePassage(!widePassage)}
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
      <div className="exam-body" data-has-passage={entry.groupId !== null}>
        {activeWindow?.passages.length ? (
          <ActiveQuestion.Provider value={entry.questionId}>
            <PassagePanel
              key={activeKey}
              passages={activeWindow.passages}
              highlights={activeEvidence?.valid}
              filledBlanks={filledBlanks}
              translations={isPractice ? sync.passageTranslations : undefined}
            />
          </ActiveQuestion.Provider>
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
                <QuestionPanel
                  question={question}
                  answer={answers[position]}
                  flagged={flags.has(position)}
                  locked={locked}
                  isPractice={isPractice}
                  dictionaryEnabled={session.mode === "practice" || session.mode === "wrong_retry"}
                  checked={activeChecked}
                  checking={checking}
                  checkError={
                    checkError?.position === position
                      ? checkError.message
                      : undefined
                  }
                  evidence={activeEvidence}
                  choose={choose}
                  flag={toggle}
                  onCheck={() => void handleCheck()}
                  onJumpEvidence={jumpToEvidence}
                />
                {activeChecked && !activeChecked.explanation.explanation?.trim() &&
                  !activeChecked.explanation.explanationTranslationVi?.trim() && (
                  <AiFeedback key={position} scope="practice" id={session.id} position={position} autoGenerate />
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
        <Button variant="outline" disabled={!previous} onClick={() => previous && navigate(previous)}>
          ← Câu trước
        </Button>
        <Button variant="outline" ref={navigatorButton} aria-haspopup="dialog" onClick={() => navigator.current?.showModal()}>
          Danh sách câu <span className="exam-position" aria-hidden="true">{position}/{manifest.length}</span>
        </Button>
        <Button variant="outline" disabled={!next} onClick={() => next && navigate(next)}>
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
          <Button variant="outline" onClick={() => navigator.current?.close()}>
            Đóng
          </Button>
        </div>
        <Navigator {...navProps} />
      </dialog>
    </div>
    </DictionaryProvider>
  );
}
