import {
  isOption,
  isPosition,
  isUuid,
  type Option,
  type PassageTranslation,
  type PracticeCheck,
  type Session,
} from "./contract";

export type Timing = Pick<
  Session,
  | "revision"
  | "status"
  | "deadlineAt"
  | "serverNow"
  | "elapsedMs"
  | "lastSavedAt"
  | "submission"
>;
export type WriterAction = "claim" | "takeover" | "release";
export type Writer = Timing & { owned: boolean; epoch: number };
export type Ack = Timing & { acceptedAt: string };
export type CheckAnswerAck = Ack & {
  check: PracticeCheck;
  practicePassageTranslations?: PassageTranslation[];
};
export type Change = {
  position: number;
  option?: Option | null;
  flagged?: boolean;
};
export type Patch = {
  changes: Change[];
  cursor?: number;
  transition?: "pause" | "resume";
};
export type Flight = { id: string; revision: number; patch: Patch };
export type Draft = {
  owner: string;
  epoch: number;
  revision: number;
  baseline: Record<number, Option>;
  baselineFlags: number[];
  cursor: number;
  pending: Patch;
  flight?: Flight;
};

export function parseSync(input: Record<string, unknown>) {
  if (
    !isUuid(input.writerId) ||
    typeof input.baseRevision !== "number" ||
    !Number.isSafeInteger(input.baseRevision) ||
    input.baseRevision < 0 ||
    Object.keys(input).some(
      (field) =>
        ![
          "writerId",
          "baseRevision",
          "changes",
          "cursor",
          "transition",
        ].includes(field),
    )
  )
    return null;
  const changes = input.changes === undefined ? [] : input.changes;
  if (
    !Array.isArray(changes) ||
    changes.length > 100 ||
    (input.cursor !== undefined && !isPosition(input.cursor)) ||
    (input.transition !== undefined &&
      input.transition !== "pause" &&
      input.transition !== "resume") ||
    (!changes.length &&
      input.cursor === undefined &&
      input.transition === undefined)
  )
    return null;
  const positions = new Set<number>();
  const valid: Change[] = [];
  for (const item of changes) {
    if (
      !item ||
      typeof item !== "object" ||
      !isPosition(item.position) ||
      positions.has(item.position) ||
      Object.keys(item).some(
        (field) => !["position", "option", "flagged"].includes(field),
      ) ||
      (!Object.hasOwn(item, "option") && !Object.hasOwn(item, "flagged")) ||
      (Object.hasOwn(item, "option") &&
        item.option !== null &&
        !isOption(item.option)) ||
      (Object.hasOwn(item, "flagged") && typeof item.flagged !== "boolean")
    )
      return null;
    positions.add(item.position);
    valid.push({
      position: item.position,
      ...(Object.hasOwn(item, "option") ? { option: item.option } : {}),
      ...(Object.hasOwn(item, "flagged") ? { flagged: item.flagged } : {}),
    });
  }
  return {
    writerId: input.writerId,
    baseRevision: input.baseRevision,
    patch: {
      changes: valid,
      ...(input.cursor !== undefined ? { cursor: input.cursor } : {}),
      ...(input.transition !== undefined
        ? { transition: input.transition }
        : {}),
    } satisfies Patch,
  };
}

export function combine(older: Patch, newer: Patch): Patch {
  const result = new Map(older.changes.map((item) => [item.position, item]));
  for (const item of newer.changes)
    result.set(item.position, { ...result.get(item.position), ...item });
  return {
    ...older,
    ...newer,
    changes: [...result.values()].sort((a, b) => a.position - b.position),
  };
}
export function applyPatch(baseline: Draft, patch: Patch) {
  const answers = { ...baseline.baseline };
  const flags = new Set(baseline.baselineFlags);
  for (const change of patch.changes) {
    if (change.option === null) delete answers[change.position];
    else if (change.option !== undefined)
      answers[change.position] = change.option;
    if (change.flagged === true) flags.add(change.position);
    else if (change.flagged === false) flags.delete(change.position);
  }
  return { answers, flags, position: patch.cursor ?? baseline.cursor };
}
export const hasPatch = (patch: Patch) =>
  patch.changes.length > 0 ||
  patch.cursor !== undefined ||
  patch.transition !== undefined;
export const pendingPatch = (draft: Draft) =>
  combine(draft.flight?.patch ?? { changes: [] }, draft.pending);

export function withoutCheckedChoices(
  patch: Patch,
  session: Pick<Session, "mode" | "checked">,
): Patch {
  if (session.mode !== "practice" || !session.checked?.length) return patch;
  const checked = new Set(session.checked.map(({ position }) => position));
  return {
    ...patch,
    changes: patch.changes.flatMap((change) => {
      if (!checked.has(change.position)) return [change];
      const { position, flagged } = change;
      return flagged === undefined ? [] : [{ position, flagged }];
    }),
  };
}
export function fieldConflict(
  draft: Draft,
  session: Pick<Session, "answers" | "flags" | "cursorPosition">,
  patch: Patch,
) {
  const oldFlags = new Set(draft.baselineFlags);
  const newFlags = new Set(session.flags);
  return (
    (patch.cursor !== undefined &&
      session.cursorPosition !== draft.cursor &&
      session.cursorPosition !== patch.cursor) ||
    patch.transition !== undefined ||
    patch.changes.some(
      (change) =>
        (change.option !== undefined &&
          session.answers[change.position] !==
            draft.baseline[change.position] &&
          (session.answers[change.position] ?? null) !== change.option) ||
        (change.flagged !== undefined &&
          newFlags.has(change.position) !== oldFlags.has(change.position) &&
          newFlags.has(change.position) !== change.flagged),
    )
  );
}
export const backoff = (attempt: number, random = Math.random()) =>
  Math.min(30000, 1000 * 2 ** Math.min(attempt, 5) * (1 + random * 0.25));
