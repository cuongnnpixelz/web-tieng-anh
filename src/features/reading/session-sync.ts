import {
  checkAnswer as checkAnswerRequest,
  ExamRequestError,
  loadSession,
  syncSession,
  submitExam,
  updateWriter,
} from "./client";
import type {
  Option,
  PassageTranslation,
  PracticeCheck,
  Session,
} from "./contract";
import {
  acquireDraft,
  DraftOwnershipError,
  draftKey,
  readDraft,
  saveDraft,
} from "./drafts";
import { clockReading, sampleClock, type ClockSample } from "./session-clock";
import {
  applyPatch,
  backoff,
  combine,
  fieldConflict,
  hasPatch,
  pendingPatch,
  withoutCheckedChoices,
  type Draft,
  type Patch,
  type Timing,
  type WriterAction,
} from "./sync-contract";

export type SaveState =
  | "opening"
  | "idle"
  | "writing"
  | "device"
  | "syncing"
  | "synced"
  | "offline"
  | "failed"
  | "conflict"
  | "other"
  | "locked";
export type SyncView = ReturnType<typeof initialView> & {
  state: SaveState;
  conflict: boolean;
  owned: boolean;
  unsent: boolean;
  durable: boolean;
  offline: boolean;
  message: string;
  ready: boolean;
};

const EMPTY_TRANSLATIONS: PassageTranslation[] = [];

export function initialView(session: Session) {
  return {
    answers: session.answers,
    flags: new Set(session.flags),
    checked: new Map(
      (session.checked ?? []).map((item) => [item.position, item]),
    ),
    passageTranslations:
      session.practicePassageTranslations ?? EMPTY_TRANSLATIONS,
    position: session.cursorPosition,
    clock: sampleClock(session),
  };
}
export function viewBeforeSync(session: Session): SyncView {
  return {
    ...initialView(session),
    state: "opening",
    conflict: false,
    owned: false,
    unsent: false,
    durable: true,
    offline: false,
    message: "",
    ready: false,
  };
}

const emptyPatch = (): Patch => ({ changes: [] });
function fromServer(
  session: Session,
  owner: string,
  epoch = 0,
  pending = emptyPatch(),
): Draft {
  return {
    owner,
    epoch,
    revision: session.revision,
    baseline: session.answers,
    baselineFlags: session.flags,
    cursor: session.cursorPosition,
    pending,
  };
}

export class SessionSync {
  private draftLoaded = false;
  private submitAttempt?: { revision: number; key: string };
  private checkAttempt?: {
    position: number;
    option: Option;
    revision: number;
    key: string;
  };
  private checkTask?: Promise<PracticeCheck>;
  private readonly key: string;
  private snapshot: Session;
  private cachedCheckedSource?: PracticeCheck[];
  private cachedCheckedMap = new Map<number, PracticeCheck>();
  private clock: ClockSample;
  private draft: Draft;
  private writer = "";
  private epoch = 0;
  private owned = false;
  private initialized = false;
  private stop = false;
  private offline = false;
  private clockExpired = false;
  private conflict = false;
  private terminal = false;
  private writing = false;
  private durable = true;
  private message = "";
  private stored = Promise.resolve();
  private task?: Promise<void>;
  private refreshTask?: Promise<void>;
  private timer?: ReturnType<typeof setTimeout>;
  private pulse?: ReturnType<typeof setInterval>;
  private firstPending = 0;
  private retries = 0;
  private releaseDocumentLock?: () => void;
  private tabChannel?: BroadcastChannel;

  constructor(
    private readonly session: Session,
    private readonly onView: (view: SyncView) => void,
  ) {
    this.key = draftKey(session.actorId, session.id);
    this.snapshot = session;
    this.clock = sampleClock(session);
    this.draft = fromServer(session, "");
  }

  async start() {
    this.offline = !navigator.onLine;
    this.writer = await this.documentWriter();
    if (this.stop) {
      this.releaseDocumentLock?.();
      return;
    }
    if (typeof BroadcastChannel !== "undefined") {
      this.tabChannel = new BroadcastChannel("reading-session/" + this.key);
      this.tabChannel.onmessage = ({ data }) => {
        if (
          !data ||
          data.writer === this.writer ||
          typeof data.epoch !== "number" ||
          data.epoch <= this.epoch
        )
          return;
        this.epoch = data.epoch;
        this.owned = false;
        clearTimeout(this.timer);
        this.emit();
      };
    }
    window.addEventListener("online", this.network);
    window.addEventListener("offline", this.network);
    window.addEventListener("focus", this.wake);
    document.addEventListener("visibilitychange", this.wake);
    this.pulse = setInterval(() => {
      if (document.visibilityState === "visible") void this.refresh();
    }, 8000);
    try {
      const existing = await readDraft(this.key);
      if (existing && !this.stop) this.draft = existing;
    } catch (error) {
      this.handle(error);
    }
    this.draftLoaded = true;
    this.emit();
    await this.refresh();
  }

  private async documentWriter() {
    if (!navigator.locks) return crypto.randomUUID();
    const key = "reading-writer/" + this.key;
    let id = crypto.randomUUID();
    try {
      id = sessionStorage.getItem(key) ?? id;
    } catch {}
    // Reload keeps the writer ID. A duplicated tab may copy sessionStorage,
    // so only the document that holds this browser lock may reuse that ID.
    const candidate = id;
    const acquired = await new Promise<boolean>((resolve) => {
      void navigator.locks
        .request(key + "/" + candidate, { ifAvailable: true }, (lock) => {
          if (!lock) {
            resolve(false);
            return;
          }
          resolve(true);
          return new Promise<void>((release) => {
            this.releaseDocumentLock = release;
          });
        })
        .catch(() => resolve(false));
    });
    if (!acquired) {
      id = crypto.randomUUID();
      // A copied tab needs a separate document lock as well.
      await new Promise<void>((resolve) => {
        void navigator.locks
          .request(key + "/" + id, { ifAvailable: true }, (lock) => {
            resolve();
            if (lock)
              return new Promise<void>((release) => {
                this.releaseDocumentLock = release;
              });
          })
          .catch(() => resolve());
      });
    }
    try {
      sessionStorage.setItem(key, id);
    } catch {}
    return id;
  }

  dispose() {
    this.stop = true;
    clearTimeout(this.timer);
    clearInterval(this.pulse);
    window.removeEventListener("online", this.network);
    window.removeEventListener("offline", this.network);
    window.removeEventListener("focus", this.wake);
    document.removeEventListener("visibilitychange", this.wake);
    this.tabChannel?.close();
    this.releaseDocumentLock?.();
  }

  private network = () => {
    this.offline = !navigator.onLine;
    this.emit();
    if (this.offline) clearTimeout(this.timer);
    else {
      this.retries = 0;
      void this.refresh();
    }
  };
  private wake = () => {
    if (document.visibilityState === "hidden") void this.flush();
    else void this.refresh();
  };
  private anchor(timing: Timing, start?: number) {
    this.clock = sampleClock(
      timing,
      start === undefined ? 0 : performance.now() - start,
    );
    this.clockExpired = false;
  }
  private get locked() {
    return (
      this.terminal ||
      this.clockExpired ||
      !["in_progress", "paused"].includes(this.clock.timing.status)
    );
  }
  private checkedMap() {
    const source = this.snapshot.checked;
    if (source !== this.cachedCheckedSource) {
      this.cachedCheckedSource = source;
      this.cachedCheckedMap = new Map(
        (source ?? []).map((item) => [item.position, item]),
      );
    }
    return this.cachedCheckedMap;
  }
  private emit() {
    const patch = withoutCheckedChoices(
      pendingPatch(this.draft),
      this.snapshot,
    );
    const unsent = hasPatch(patch);
    const shown = applyPatch(
      this.locked || !this.owned
        ? fromServer(this.snapshot, this.writer)
        : this.draft,
      !this.locked && this.owned ? patch : emptyPatch(),
    );
    let state: SaveState = "idle";
    if (this.locked) state = "locked";
    else if (this.conflict) state = "conflict";
    else if (this.offline) state = "offline";
    else if (this.message) state = "failed";
    else if (!this.initialized) state = "opening";
    else if (!this.owned) state = "other";
    else if (this.task) state = "syncing";
    else if (this.writing) state = "writing";
    else if (unsent) state = this.durable ? "device" : "failed";
    else if (this.clock.timing.lastSavedAt) state = "synced";
    this.onView({
      ...shown,
      checked: this.checkedMap(),
      passageTranslations:
        this.snapshot.practicePassageTranslations ?? EMPTY_TRANSLATIONS,
      clock: this.clock,
      state,
      conflict: this.conflict,
      owned: this.owned,
      unsent,
      durable: this.durable,
      offline: this.offline,
      message: this.message,
      ready: this.draftLoaded,
    });
  }

  private async authoritative() {
    const started = performance.now();
    const value = await loadSession(this.session.id);
    if (
      value.actorId !== this.session.actorId ||
      value.versionId !== this.session.versionId
    ) {
      throw new ExamRequestError(
        "NOT_FOUND",
        "Bạn không còn quyền truy cập phiên này.",
      );
    }
    this.snapshot = value;
    this.anchor(value, started);
    return value;
  }

  refresh(action: WriterAction = "claim"): Promise<void> {
    if (this.stop || this.terminal || this.offline) return Promise.resolve();
    if (this.checkTask)
      return this.checkTask.catch(() => {}).then(() => this.refresh(action));
    if (this.refreshTask)
      return action === "claim"
        ? this.refreshTask
        : this.refreshTask.then(() => this.refresh(action));
    this.refreshTask = this.refreshWriter(action).finally(() => {
      this.refreshTask = undefined;
      if (!this.stop) {
        this.emit();
        this.schedule();
      }
    });
    return this.refreshTask;
  }

  private async refreshWriter(action: WriterAction) {
    if (this.task) await this.task;
    if (this.stop || this.offline) return;
    try {
      const started = performance.now();
      const lease = await updateWriter(this.session.id, this.writer, action);
      if (this.stop) return;
      this.anchor(lease, started);
      this.message = "";
      const acquired = lease.owned && (!this.owned || !this.initialized);
      this.epoch = Math.max(this.epoch, lease.epoch);
      this.owned = lease.owned;
      this.initialized = true;
      if (
        lease.revision !== this.snapshot.revision ||
        (this.locked && this.snapshot.status !== lease.status)
      )
        await this.authoritative();
      if (acquired) {
        const memoryOnly = this.durable ? undefined : pendingPatch(this.draft);
        this.draft = await acquireDraft(
          this.key,
          this.writer,
          lease.epoch,
          fromServer(this.snapshot, this.writer, lease.epoch),
        );
        if (this.epoch !== lease.epoch) {
          this.owned = false;
          return;
        }
        this.durable = true;
        this.tabChannel?.postMessage({
          writer: this.writer,
          epoch: lease.epoch,
        });
        if (memoryOnly && hasPatch(memoryOnly)) {
          this.conflict = true;
          this.draft = {
            ...this.draft,
            pending: combine(this.draft.pending, memoryOnly),
          };
          await this.persist(this.draft);
        }
      } else if (!this.owned && !hasPatch(pendingPatch(this.draft))) {
        // A read-only tab follows acknowledged changes from the server.
        this.draft = fromServer(this.snapshot, this.writer, this.epoch);
      }
      if (
        this.owned &&
        !this.conflict &&
        !this.draft.flight &&
        this.draft.revision !== this.snapshot.revision
      )
        await this.reconcile(this.snapshot);
    } catch (error) {
      this.handle(error);
    }
  }

  private persist(draft: Draft) {
    this.writing = true;
    this.durable = false;
    const write = this.stored
      .catch(() => {})
      .then(() => saveDraft(this.key, draft));
    this.stored = write;
    void write
      .then(
        () => {
          if (this.stored === write) {
            this.writing = false;
            this.durable = true;
          }
        },
        (error: unknown) => {
          if (this.stored === write) this.writing = false;
          this.handle(error);
        },
      )
      .finally(() => {
        if (!this.stop) this.emit();
      });
    return write;
  }

  edit(patch: Patch) {
    if (
      !this.owned ||
      this.conflict ||
      this.locked ||
      (this.clock.timing.status === "paused" && patch.transition !== "resume")
    )
      return;
    const reading = clockReading(
      this.clock,
      performance.now(),
      Date.now(),
      this.offline,
    );
    if (reading.remaining === 0) {
      this.expire();
      return;
    }
    this.firstPending ||= performance.now();
    this.message = "";
    this.draft = { ...this.draft, pending: combine(this.draft.pending, patch) };
    void this.persist(this.draft).catch(() => {});
    this.emit();
    this.schedule();
  }

  expire = () => {
    if (this.clockExpired || this.locked) return;
    this.clockExpired = true;
    this.emit();
    void this.refresh();
  };

  private schedule() {
    if (
      this.stop ||
      this.task ||
      this.checkTask ||
      this.offline ||
      this.locked ||
      this.conflict ||
      !this.owned ||
      !this.hasSendableDraft()
    )
      return;
    clearTimeout(this.timer);
    this.firstPending ||= performance.now();
    const delay = this.retries
      ? backoff(this.retries - 1)
      : Math.max(
          0,
          Math.min(650, 10000 - (performance.now() - this.firstPending)),
        );
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  flush(forCheck = false): Promise<void> {
    clearTimeout(this.timer);
    if (this.task) return this.task;
    if (this.checkTask && !forCheck)
      return this.checkTask.then(
        () => {},
        () => {},
      );
    if (
      this.offline ||
      !this.owned ||
      this.locked ||
      this.conflict ||
      !this.hasSendableDraft()
    )
      return this.stored.catch(() => {});
    const task = this.send().finally(() => {
      this.task = undefined;
      if (!this.stop) {
        this.emit();
        this.schedule();
      }
    });
    this.task = task;
    this.emit();
    return task;
  }

  private hasSendableDraft() {
    return (
      hasPatch(pendingPatch(this.draft)) &&
      (this.clock.timing.status !== "paused" ||
        this.draft.flight !== undefined ||
        this.draft.pending.transition === "resume")
    );
  }

  private async send() {
    try {
      if (!this.draft.flight) {
        const pending = this.draft.pending;
        const resume =
          this.clock.timing.status === "paused" &&
          pending.transition === "resume";
        const queuedQuestions: Patch = {
          changes: pending.changes,
          ...(pending.cursor !== undefined ? { cursor: pending.cursor } : {}),
        };
        const flight = {
          id: crypto.randomUUID(),
          revision: this.draft.revision,
          patch: resume
            ? { changes: [], transition: "resume" as const }
            : pending,
        };
        this.draft = {
          ...this.draft,
          flight,
          pending: resume ? queuedQuestions : emptyPatch(),
        };
        await this.persist(this.draft);
      } else await this.persist(this.draft);
      if (
        this.stop ||
        !this.owned ||
        this.offline ||
        this.locked ||
        !this.draft.flight
      )
        return;
      const flight = this.draft.flight;
      const started = performance.now();
      const ack = await syncSession(this.session.id, this.writer, flight);
      if (this.stop) return;
      const baseline = applyPatch(this.draft, flight.patch);
      // A lost ACK can arrive after a different writer has already advanced
      // the revision. Never replace a newer authoritative snapshot with it.
      if (ack.revision >= this.snapshot.revision) {
        this.snapshot = {
          ...this.snapshot,
          ...ack,
          answers: baseline.answers,
          flags: [...baseline.flags],
          cursorPosition: baseline.position,
        };
        if (
          Date.parse(ack.serverNow) >= Date.parse(this.clock.timing.serverNow)
        )
          this.anchor(ack, started);
      }
      this.draft = {
        ...this.draft,
        revision: ack.revision,
        baseline: baseline.answers,
        baselineFlags: [...baseline.flags],
        cursor: baseline.position,
        flight: undefined,
      };
      this.message = "";
      this.firstPending = 0;
      this.retries = 0;
      if (this.draft.revision !== this.snapshot.revision)
        await this.reconcile(this.snapshot);
      else await this.persist(this.draft);
    } catch (error) {
      if (
        error instanceof ExamRequestError &&
        ["REVISION_CONFLICT", "ANSWER_LOCKED"].includes(error.code)
      ) {
        try {
          await this.reconcile(await this.authoritative());
        } catch (exception) {
          this.handle(exception);
        }
      } else {
        this.handle(error);
        if (
          error instanceof ExamRequestError &&
          ["SESSION_EXPIRED", "SESSION_LOCKED"].includes(error.code)
        ) {
          try {
            await this.authoritative();
          } catch (exception) {
            this.handle(exception);
          }
        }
      }
    }
  }

  private async reconcile(session: Session) {
    const patch = withoutCheckedChoices(pendingPatch(this.draft), session);
    if (this.locked) return;
    if (fieldConflict(this.draft, session, patch)) {
      this.conflict = true;
      return;
    }
    this.draft = fromServer(session, this.writer, this.epoch, patch);
    await this.persist(this.draft);
  }

  async resolve(keep: boolean) {
    if (!this.conflict || !this.owned || this.locked) return;
    try {
      const latest = await this.authoritative();
      if (this.locked) {
        this.emit();
        return;
      }
      const patch = withoutCheckedChoices(pendingPatch(this.draft), latest);
      if (
        latest.deadlineAt ||
        (patch.transition === "pause" && latest.status === "paused") ||
        (patch.transition === "resume" && latest.status === "in_progress")
      )
        delete patch.transition;
      this.draft = fromServer(
        latest,
        this.writer,
        this.epoch,
        keep ? patch : emptyPatch(),
      );
      await this.persist(this.draft);
      this.conflict = false;
      this.message = "";
      this.emit();
      this.schedule();
    } catch (error) {
      this.handle(error);
      this.emit();
    }
  }

  async leave() {
    await this.flush();
    await this.stored.catch(() => {});
    const pending = hasPatch(pendingPatch(this.draft));
    return { pending, durable: this.durable };
  }

  checkAnswer(position: number, option: Option): Promise<PracticeCheck> {
    if (this.checkTask) return this.checkTask;
    const task = this.performCheck(position, option).finally(() => {
      this.checkTask = undefined;
      if (!this.stop) {
        this.emit();
        this.schedule();
      }
    });
    this.checkTask = task;
    return task;
  }

  private async performCheck(position: number, option: Option) {
    if (this.refreshTask) await this.refreshTask;
    for (let batch = 0; batch < 2 && this.hasSendableDraft(); batch++) {
      await this.flush(true);
      if (this.message) break;
    }
    const confirmed = this.snapshot.checked?.find(
      (item) => item.position === position,
    );
    if (confirmed) return confirmed;
    if (
      hasPatch(pendingPatch(this.draft)) ||
      this.conflict ||
      this.offline ||
      !this.owned ||
      this.locked ||
      this.snapshot.status !== "in_progress" ||
      this.snapshot.mode !== "practice" ||
      this.snapshot.answers[position] !== option
    ) {
      throw new Error(
        "Còn thay đổi chưa được máy chủ xác nhận hoặc tab đã mất quyền ghi. Hãy đồng bộ trước khi kiểm tra.",
      );
    }
    const revision = this.snapshot.revision;
    if (
      this.checkAttempt?.revision !== revision ||
      this.checkAttempt.position !== position ||
      this.checkAttempt.option !== option
    )
      this.checkAttempt = {
        revision,
        position,
        option,
        key: crypto.randomUUID(),
      };
    const started = performance.now();
    let ack: Awaited<ReturnType<typeof checkAnswerRequest>>;
    try {
      ack = await checkAnswerRequest(
        this.session.id,
        this.writer,
        revision,
        position,
        option,
        this.checkAttempt.key,
      );
    } catch (error) {
      if (this.stop) throw error;
      try {
        const latest = await this.authoritative();
        if (latest.revision !== this.draft.revision)
          await this.reconcile(latest);
        const recovered = latest.checked?.find(
          (item) => item.position === position,
        );
        if (recovered) {
          this.checkAttempt = undefined;
          return recovered;
        }
      } catch (refreshError) {
        this.handle(refreshError);
      }
      if (error instanceof ExamRequestError && error.code === "WRITER_CONFLICT")
        this.handle(error);
      throw error;
    }
    this.checkAttempt = undefined;
    const { check, acceptedAt, practicePassageTranslations, ...timing } = ack;
    void acceptedAt;
    if (this.stop) return check;
    if (!this.owned || timing.revision < this.snapshot.revision) {
      const latest = await this.authoritative();
      if (this.owned) await this.reconcile(latest);
      return (
        latest.checked?.find((item) => item.position === position) ?? check
      );
    }
    const translations = new Map(
      (this.snapshot.practicePassageTranslations ?? []).map((item) => [
        item.passageId,
        item,
      ]),
    );
    for (const item of practicePassageTranslations ?? [])
      translations.set(item.passageId, item);
    this.snapshot = {
      ...this.snapshot,
      ...timing,
      answers: {
        ...this.snapshot.answers,
        [position]: check.selectedOption,
      },
      checked: [
        ...(this.snapshot.checked ?? []).filter(
          (item) => item.position !== position,
        ),
        check,
      ].sort((a, b) => a.position - b.position),
      practicePassageTranslations: [...translations.values()],
    };
    this.draft = {
      ...this.draft,
      revision: timing.revision,
      baseline: {
        ...this.draft.baseline,
        [position]: check.selectedOption,
      },
      pending: withoutCheckedChoices(this.draft.pending, this.snapshot),
    };
    if (
      !this.clockExpired &&
      Date.parse(timing.serverNow) >= Date.parse(this.clock.timing.serverNow)
    )
      this.anchor(timing, started);
    await this.persist(this.draft).catch(() => {});
    this.emit();
    return check;
  }

  async submit() {
    if (this.checkTask) await this.checkTask.catch(() => {});
    if (this.refreshTask) await this.refreshTask;
    // At most the in-flight batch and the queued edits remain once the dialog opens.
    for (let batch = 0; batch < 2 && this.hasSendableDraft(); batch++) {
      await this.flush();
      if (this.message) break;
    }
    if (this.snapshot.submission) return;
    if (
      hasPatch(pendingPatch(this.draft)) ||
      this.conflict ||
      this.offline ||
      !this.owned
    )
      throw new Error(
        "Còn thay đổi chưa được máy chủ xác nhận hoặc tab đã mất quyền ghi. Hãy quay lại và đồng bộ trước khi nộp.",
      );
    const revision = this.snapshot.revision;
    if (this.submitAttempt?.revision !== revision)
      this.submitAttempt = { revision, key: crypto.randomUUID() };
    try {
      return await submitExam(
        this.session.id,
        this.writer,
        revision,
        this.submitAttempt.key,
      );
    } catch (error) {
      await this.refresh();
      throw error;
    }
  }
  async release() {
    if (this.offline || !this.owned) return;
    try {
      await updateWriter(this.session.id, this.writer, "release");
    } catch {}
  }

  private handle(error: unknown) {
    if (error instanceof DraftOwnershipError) {
      this.owned = false;
      this.message =
        "Tab khác đang giữ bản nháp. Những thao tác chưa ghi trên thiết bị này chưa được lưu.";
      return;
    }
    if (error instanceof ExamRequestError) {
      if (error.code === "WRITER_CONFLICT") {
        this.owned = false;
        return;
      }
      if (["SESSION_EXPIRED", "SESSION_LOCKED"].includes(error.code)) {
        this.clockExpired = true;
        return;
      }
      if (error.code === "NOT_FOUND") {
        this.terminal = true;
        this.owned = false;
        this.draft = fromServer(this.snapshot, this.writer);
        this.message = error.message;
        return;
      }
      if (
        [
          "INVALID_REQUEST",
          "INVALID_OPTION",
          "QUESTION_OUTSIDE_MANIFEST",
          "SESSION_PAUSED",
          "INVALID_TRANSITION",
          "IDEMPOTENCY_MISMATCH",
          "ANSWER_LOCKED",
          "CHECK_ONLY_IN_PRACTICE",
        ].includes(error.code)
      ) {
        this.conflict = true;
        this.message = error.message;
        return;
      }
    }
    this.offline = !navigator.onLine;
    this.retries++;
    this.message = "Chưa đồng bộ được. Thao tác sẽ được thử lại.";
  }
}
