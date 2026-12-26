import { describe, expect, it } from "vitest";
import { draftKey } from "@/features/reading/drafts";
import { SessionSync, type SyncView } from "@/features/reading/session-sync";
import {
  clockReading,
  warningMinutes,
  type ClockSample,
} from "@/features/reading/session-clock";
import {
  applyPatch,
  backoff,
  combine,
  fieldConflict,
  parseSync,
  pendingPatch,
  withoutCheckedChoices,
  type Draft,
} from "@/features/reading/sync-contract";
import type { Session } from "@/features/reading/contract";

const writerId = "00000000-0000-4000-8000-000000000801";
const base = { writerId, baseRevision: 2 };
const draft: Draft = {
  owner: writerId,
  epoch: 1,
  revision: 2,
  baseline: { 1: 1, 2: 3 },
  baselineFlags: [2],
  cursor: 2,
  pending: { changes: [{ position: 1, option: 4 }], cursor: 3 },
};
const stamp = "2026-12-10T00:00:00Z";
const clock: ClockSample = {
  mono: 1000,
  wall: 10000,
  transit: 50,
  timing: {
    revision: 0,
    status: "in_progress",
    serverNow: stamp,
    lastSavedAt: null,
    submission: null,
    deadlineAt: "2026-12-10T00:01:00Z",
    elapsedMs: 1500,
  },
};

describe("08R exam synchronization", () => {
  it("drops only selections superseded by a Practice check when rebasing", () => {
    const patch = {
      changes: [
        { position: 1, option: null, flagged: true },
        { position: 2, option: 2 as const },
      ],
      cursor: 2,
    };
    const checked: NonNullable<Session["checked"]> = [
      {
        position: 1,
        questionId: writerId,
        selectedOption: 1,
        correctOption: 1,
        firstAttemptCorrect: true,
        checkedAt: stamp,
        explanation: {
          questionId: writerId,
          selectedOption: 1,
          correctOption: 1,
          state: "correct",
          explanation: null,
          grammar: null,
          translationVi: null,
          explanationTranslationVi: null,
          optionExplanations: [],
          evidence: [],
          vocabulary: [],
        },
      },
    ];
    expect(withoutCheckedChoices(patch, { mode: "practice", checked })).toEqual(
      {
        changes: [
          { position: 1, flagged: true },
          { position: 2, option: 2 },
        ],
        cursor: 2,
      },
    );
    expect(
      withoutCheckedChoices(patch, { mode: "full_reading", checked }),
    ).toBe(patch);
  });

  it("accepts only bounded, distinct position changes and a safe revision", () => {
    expect(
      parseSync({
        ...base,
        changes: [{ position: 1, option: null, flagged: false }],
        cursor: 3,
      })?.patch,
    ).toEqual({
      changes: [{ position: 1, option: null, flagged: false }],
      cursor: 3,
    });
    expect(parseSync({ ...base, baseRevision: -1, cursor: 1 })).toBeNull();
    expect(
      parseSync({
        ...base,
        changes: [
          { position: 1, option: 2 },
          { position: 1, flagged: true },
        ],
      }),
    ).toBeNull();
    expect(
      parseSync({ ...base, changes: [{ position: 101, option: 2 }] }),
    ).toBeNull();
    expect(
      parseSync({ ...base, changes: [{ position: 1, option: 7 }] }),
    ).toBeNull();
    expect(parseSync({ ...base, deadlineAt: stamp, cursor: 1 })).toBeNull();
    expect(parseSync({ ...base, changes: null, cursor: 1 })).toBeNull();
  });
  it("merges changed fields while retaining frozen operations for exact replay", () => {
    const flight = {
      id: writerId,
      revision: 2,
      patch: { changes: [{ position: 1, option: 3 as const, flagged: true }] },
    };
    const pending = pendingPatch({ ...draft, flight });
    expect(pending).toEqual({
      changes: [{ position: 1, option: 4, flagged: true }],
      cursor: 3,
    });
    expect(flight.patch.changes[0].option).toBe(3);
    const updated = applyPatch(
      draft,
      combine(pending, {
        changes: [
          { position: 1, option: null },
          { position: 2, flagged: false },
        ],
      }),
    );
    expect(updated.answers).toEqual({ 2: 3 });
    expect([...updated.flags]).toEqual([1]);
  });
  it("identifies overlap by field and keeps unrelated revisions rebasable", () => {
    const server = {
      answers: { 1: 1, 2: 4 },
      flags: [2],
      cursorPosition: 2,
    } satisfies Pick<Session, "answers" | "flags" | "cursorPosition">;
    expect(fieldConflict(draft, server, draft.pending)).toBe(false);
    expect(
      fieldConflict(draft, { ...server, answers: { 1: 2 } }, draft.pending),
    ).toBe(true);
    expect(
      fieldConflict(draft, { ...server, answers: { 1: 4 } }, draft.pending),
    ).toBe(false);
    expect(
      fieldConflict(draft, { ...server, cursorPosition: 4 }, draft.pending),
    ).toBe(true);
  });
  it("bounds exponential retry and separates account/session storage namespaces", () => {
    expect([0, 1, 2, 8].map((attempt) => backoff(attempt, 0))).toEqual([
      1000, 2000, 4000, 30000,
    ]);
    expect(draftKey("learner-a", "session-1")).not.toBe(
      draftKey("learner-b", "session-1"),
    );
    expect(draftKey("learner-a", "session-1")).not.toBe(
      draftKey("learner-a", "session-2"),
    );
  });
  it("counts down from the server deadline, detects drift and clamps expired display", () => {
    expect(clockReading(clock, 2000, 11000)).toMatchObject({
      remaining: 58950,
      drift: 0,
    });
    expect(clockReading(clock, 2000, 29000)).toMatchObject({
      remaining: 58950,
      drift: 18000,
    });
    expect(clockReading(clock, 2000, 81000, true).remaining).toBe(0);
    expect(
      clockReading(
        {
          ...clock,
          mono: 2000,
          wall: 11000,
          timing: { ...clock.timing, serverNow: "2026-12-10T00:00:40Z" },
        },
        2000,
        11000,
      ).remaining,
    ).toBe(19950);
    expect(warningMinutes).toEqual({
      full_reading: 5,
      mini_reading: 3,
      practice: 1,
      wrong_retry: 1,
    });
  });
  it("shows elapsed time for practice and stops accumulating time while paused", () => {
    const practice = {
      ...clock,
      timing: { ...clock.timing, deadlineAt: null },
    };
    expect(clockReading(practice, 2000, 11000)).toMatchObject({
      remaining: null,
      elapsed: 2550,
    });
    expect(
      clockReading(
        { ...practice, timing: { ...practice.timing, status: "paused" } },
        10000,
        19000,
      ).elapsed,
    ).toBe(1500);
  });

  it("preserves checked Map and passageTranslations references across non-check emits", () => {
    const views: SyncView[] = [];
    const session: Session = {
      id: writerId,
      actorId: "owner-1",
      testId: writerId,
      versionId: writerId,
      title: "Demo",
      mode: "practice",
      status: "in_progress",
      selectedParts: [5],
      revision: 1,
      cursorPosition: 1,
      startedAt: stamp,
      deadlineAt: null,
      serverNow: stamp,
      elapsedMs: 0,
      lastSavedAt: null,
      submission: null,
      answers: {},
      flags: [],
      manifest: [
        {
          position: 1,
          questionId: writerId,
          part: 5,
          ordinal: 1,
          groupId: null,
        },
      ],
    };
    const sync = new SessionSync(session, (view) => views.push(view));
    const emit = () => (sync as unknown as { emit(): void }).emit();
    emit();
    emit();
    expect(views).toHaveLength(2);
    expect(views[1]?.checked).toBe(views[0]?.checked);
    expect(views[1]?.passageTranslations).toBe(views[0]?.passageTranslations);
  });

  it("reverts an immediate option selection back to empty or previous answer cleanly", () => {
    const emptyDraft: Draft = {
      ...draft,
      baseline: {},
      pending: { changes: [] },
    };
    const selectedThenCleared = combine(
      { changes: [{ position: 1, option: 1 }] },
      { changes: [{ position: 1, option: null }] },
    );
    expect(applyPatch(emptyDraft, selectedThenCleared).answers).toEqual({});

    const existingDraft: Draft = {
      ...draft,
      baseline: { 1: 2 },
      pending: { changes: [] },
    };
    const changedThenReverted = combine(
      { changes: [{ position: 1, option: 1 }] },
      { changes: [{ position: 1, option: 2 }] },
    );
    expect(applyPatch(existingDraft, changedThenReverted).answers).toEqual({
      1: 2,
    });
  });
});
