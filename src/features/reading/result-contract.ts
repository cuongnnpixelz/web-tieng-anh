import type { Part } from "@/features/imports/content-contract";
import type {
  ExamBlock,
  ExamWindow,
  ManifestEntry,
  Option,
  SessionMode,
} from "./contract";

export type SubmissionStatus = {
  sessionId: string;
  status:
    | "in_progress"
    | "paused"
    | "locked"
    | "scoring"
    | "scoring_failed"
    | "completed";
  lockedAt: string | null;
  cause: "manual" | "deadline" | null;
  revision: number;
  resultId: string | null;
  accepted: number | null;
};

export type ScoreState = "correct" | "incorrect" | "unanswered";
export type BlockingMock = {
  id: string;
  title: string;
  mode: "full_reading" | "mini_reading";
  answered: number;
  total: number;
};
export type Counts = Record<ScoreState, number> & {
  total: number;
  accuracyPct: number;
};
export type PartResult = { part: Part; counts: Counts };
export type QuestionResult = ManifestEntry & {
  state: ScoreState;
  selectedOption: Option | null;
  flagged: boolean;
};
export type QuestionScore = Pick<
  QuestionResult,
  "position" | "ordinal" | "part" | "state"
>;
export type Result = {
  id: string;
  testId: string;
  versionId: string;
  mode: SessionMode;
  counts: Counts;
  durationMs: number;
  estimatedReading: number | null;
  conversionVersionId: string | null;
  conversionSource: string | null;
  startedAt: string;
  submittedAt: string;
  completedAt: string;
  testTitle: string;
  isDemo: boolean;
  canRetryWrong: boolean;
};
export type Evidence = {
  id: string;
  versionId: string;
  passageId: string;
  blockId: string;
  field?: string;
  start: number;
  end: number;
  needsReview: boolean;
};
export type Explanation = {
  questionId: string;
  correctOption: Option;
  selectedOption: Option | null;
  state: ScoreState;
  explanation: string | null;
  grammar: string | null;
  translationVi: string | null;
  explanationTranslationVi: string | null;
  optionExplanations: {
    ordinal: Option;
    text: string | null;
    translationVi: string | null;
  }[];
  evidence: Evidence[];
  vocabulary: {
    id: string;
    term: string;
    meaningVi: string | null;
    partOfSpeech: string | null;
    example: string | null;
    context: string | null;
  }[];
};
export type ReviewWindow = {
  resultId: string;
  content: ExamWindow;
  items: Explanation[];
  passageTranslations: {
    passageId: string;
    blocks: Extract<ExamBlock, { kind: "text" | "table" }>[];
  }[];
  nextCursor: string | null;
};

export const scoreLabels: Record<ScoreState, string> = {
  correct: "Đúng",
  incorrect: "Sai",
  unanswered: "Bỏ trống",
};
export const reviewFilters = {
  all: "Tất cả câu",
  correct: "Câu đúng",
  incorrect: "Câu sai",
  unanswered: "Câu bỏ trống",
  flagged: "Đã đánh dấu",
};
export type ReviewFilter = keyof typeof reviewFilters;
export function accepts(item: QuestionResult, filter: ReviewFilter) {
  return (
    filter === "all" ||
    (filter === "flagged" ? item.flagged : item.state === filter)
  );
}
