import type { Block, Part } from "@/features/imports/content-contract";
import type { Explanation } from "./result-contract";

export const readingParts = [5, 6, 7] as const;
export const practiceMinutes = [15, 30, 45, 60, 90, 120] as const;
export type Option = 1 | 2 | 3 | 4;
export type TestSummary = {
  id: string;
  slug: string;
  title: string;
  versionId: string;
  versionNo: number;
  collectionId: string;
  collectionTitle: string;
  kind: "full_reading" | "practice_set";
  isDemo: boolean;
  accessTier: "public" | "account";
  durationMinutes: number | null;
  publishedAt: string;
  examYear?: number | null;
  questionCount: number;
  partCounts: Partial<Record<Part, number>>;
  presets: {
    id: string;
    label: string;
    minutes: number;
    questionCount: number;
  }[];
};
export type CollectionSummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
};
type StartBase = { testId: string; versionId: string };
export type StartRequest = StartBase &
  (
    | { mode: "full_reading" }
    | { mode: "practice"; partNumbers: Part[]; durationMinutes: number | null }
    | { mode: "mini_reading"; presetId: string }
  );
export type SessionMode = StartRequest["mode"] | "wrong_retry";
export type ManifestEntry = {
  position: number;
  ordinal: number;
  part: Part;
  groupId: string | null;
  questionId: string;
};
export type Session = {
  id: string;
  actorId: string;
  testId: string;
  versionId: string;
  title: string;
  mode: SessionMode;
  status: "in_progress" | "paused" | "locked" | "completed";
  startedAt: string;
  elapsedMs: number;
  lastSavedAt: string | null;
  submission: {
    id: string;
    state: "queued" | "processed";
    cause: "manual" | "deadline";
    lockedAt: string;
  } | null;
  deadlineAt: string | null;
  serverNow: string;
  cursorPosition: number;
  selectedParts: Part[];
  revision: number;
  manifest: ManifestEntry[];
  answers: Record<number, Option>;
  flags: number[];
  checked?: PracticeCheck[];
  practicePassageTranslations?: PassageTranslation[];
};

export type PassageTranslation = {
  passageId: string;
  blocks: Extract<ExamBlock, { kind: "text" | "table" }>[];
};

export type PracticeCheck = {
  position: number;
  questionId: string;
  selectedOption: Option;
  correctOption: Option;
  firstAttemptCorrect: boolean;
  checkedAt: string;
  explanation: Explanation;
};

export type ResumableSession = Pick<
  Session,
  "id" | "testId" | "title" | "mode" | "status" | "deadlineAt" | "lastSavedAt"
> & {
  parts: Part[];
  answered: number;
  total: number;
};
export type ExamBlock = Block & { url?: string };
export type ExamPassage = {
  id: string;
  title: string;
  order: number;
  kind: string;
  blocks: ExamBlock[];
};
export type ExamQuestion = {
  position: number;
  id: string;
  part: Part;
  ordinal: number;
  prompt: string;
  completionKind?: "word" | "phrase" | "sentence" | null;
  options: { ordinal: Option; body: string }[];
};
export type ExamWindow = {
  groupId: string | null;
  questions: ExamQuestion[];
  passages: ExamPassage[];
};
export const modeLabels: Record<SessionMode, string> = {
  full_reading: "Full Reading",
  practice: "Luyện theo Part",
  mini_reading: "Mini Reading",
  wrong_retry: "Luyện lại câu sai",
};

export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value)
  );
}
export function isPosition(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 100
  );
}
export function isOption(value: unknown): value is Option {
  return value === 1 || value === 2 || value === 3 || value === 4;
}
export function isPart(value: unknown): value is Part {
  return value === 5 || value === 6 || value === 7;
}
export function fullReady(test: TestSummary) {
  return (
    test.kind === "full_reading" &&
    test.durationMinutes === 75 &&
    test.questionCount === 100 &&
    test.partCounts[5] === 30 &&
    test.partCounts[6] === 16 &&
    test.partCounts[7] === 54
  );
}
export function parseStart(input: unknown): StartRequest | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const data = input as Record<string, unknown>;
  if (!isUuid(data.testId) || !isUuid(data.versionId)) return null;
  const base = {
    testId: data.testId.toLowerCase(),
    versionId: data.versionId.toLowerCase(),
  };
  const count = Object.keys(data).length;
  if (data.mode === "full_reading" && count === 3)
    return { ...base, mode: data.mode };
  if (data.mode === "mini_reading" && count === 4 && isUuid(data.presetId))
    return { ...base, mode: data.mode, presetId: data.presetId.toLowerCase() };
  if (
    data.mode === "practice" &&
    count === 5 &&
    Array.isArray(data.partNumbers) &&
    data.partNumbers.length >= 1 &&
    data.partNumbers.length <= 3 &&
    data.partNumbers.every(isPart) &&
    new Set(data.partNumbers).size === data.partNumbers.length &&
    (data.durationMinutes === null ||
      practiceMinutes.some((value) => value === data.durationMinutes))
  ) {
    return {
      ...base,
      mode: data.mode,
      partNumbers: [...data.partNumbers].sort((a, b) => a - b),
      durationMinutes: data.durationMinutes as number | null,
    };
  }
  return null;
}
