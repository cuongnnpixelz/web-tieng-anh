import {
  isUuid,
  modeLabels,
  type SessionMode,
} from "@/features/reading/contract";

export type Counts = {
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  accuracyPct: number | null;
};
export type Attempt = {
  id: string;
  version_id: string;
  title: string;
  collection: string;
  version_no: number;
  mode: SessionMode;
  status: string;
  started_at: string;
  submitted_at: string | null;
  completed_at: string | null;
  duration_ms: number | null;
  total: number | null;
  correct: number | null;
  incorrect: number | null;
  unanswered: number | null;
  estimated_reading: number | null;
  parts: number[];
};
export type Activity = {
  bucket: string;
  attempts: number;
  duration_ms: number;
  counts: Counts;
  estimate: number | null;
  parts: { part: number; accuracy: number }[];
};
export type PracticeStats = {
  checked: number;
  correct: number;
  incorrect: number;
  accuracyPct: number | null;
  duration_ms: number;
};
export type Analytics = {
  counts: Counts;
  attempts: number;
  duration_ms: number;
  average: number | null;
  best: number | null;
  answered: number;
  goal: number | null;
  latest_score: number | null;
  best_score: number | null;
  score_points: number;
  full_attempts: number;
  pending_wrong: number;
  repeated_wrong: number;
  parts: { part: number; attempts: number; counts: Counts; latest: number }[];
  activity: Activity[];
  practice_stats?: PracticeStats;
};
export const errorCauseLabels = {
  vocab: "Từ vựng",
  grammar: "Ngữ pháp",
  missed_evidence: "Bỏ sót dẫn chứng",
  paraphrase_trap: "Bẫy paraphrase",
  time_pressure: "Thiếu thời gian",
} as const;
export type ErrorCause = keyof typeof errorCauseLabels;

export type NotebookKind = "wrong-answers" | "saved-questions" | "vocabulary";
export type Entry = {
  id: string;
  version_id: string;
  source_result_id: string | null;
  title: string;
  prompt: string;
  part: number;
  version_no: number;
  collection: string;
  saved_at?: string;
  occurrence_count?: number;
  review_status?: keyof typeof reviewLabels;
  error_cause?: ErrorCause | null;
  flagged?: boolean;
  selected_option?: number;
  first_at?: string;
  last_at?: string;
  term?: string;
  meaning?: string;
  note?: string;
  studied?: boolean;
  example?: string;
  context?: string;
  part_of_speech?: string;
  question_id?: string;
};
export type PageData<T> = {
  items: T[];
  collections: { id: string; title: string }[];
};
export type Filters = Record<string, string | number>;
export const reviewLabels = {
  new: "Chưa ôn",
  reviewing: "Đang ôn",
  corrected: "Đã trả lời đúng",
  more: "Cần luyện thêm",
};
export const statusLabels: Record<string, string> = {
  in_progress: "Đang làm",
  paused: "Tạm dừng",
  locked: "Đã nộp / chờ chấm",
  completed: "Hoàn thành",
};
export const notebookLabels: Record<NotebookKind, string> = {
  "wrong-answers": "Sổ câu sai",
  "saved-questions": "Câu đã lưu",
  vocabulary: "Sổ từ vựng",
};
export const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});
const num = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
export const pct = (n: number | null) =>
  n === null ? "—" : num.format(n) + "%";
export const duration = (ms: number | null) =>
  ms === null
    ? "—"
    : Math.floor(ms / 60000) +
      " phút " +
      Math.floor((ms % 60000) / 1000) +
      " giây";
export function filtersFrom(params: URLSearchParams): Filters | null {
  const filters: Filters = {};
  const accepted: Record<string, string[]> = {
    mode: Object.keys(modeLabels),
    status: Object.keys(statusLabels),
    sort: ["newest", "oldest", "frequency"],
    part: ["5", "6", "7"],
    bucket: ["day", "week", "month"],
    review: Object.keys(reviewLabels),
    cause: Object.keys(errorCauseLabels),
    flagged: ["true"],
    studied: ["true", "false"],
  };
  for (const [key, values] of Object.entries(accepted)) {
    const raw = params.get(key);
    if (!raw) continue;
    if (!values.includes(raw)) return null;
    filters[key] = raw;
  }
  for (const key of [
    "q",
    "from",
    "to",
    "collectionId",
    "cursorAt",
    "cursorId",
    "offset",
    "minWrong",
  ]) {
    const value = params.get(key);
    if (!value) continue;
    if (key === "q" && value.length <= 80) filters[key] = value;
    else if (
      (key === "from" || key === "to") &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value + "T")
    )
      filters[key] = value;
    else if ((key === "collectionId" || key === "cursorId") && isUuid(value))
      filters[key] = value;
    else if (
      key === "cursorAt" &&
      /^\d{4}-\d\d-\d\dT/.test(value) &&
      value.length <= 40 &&
      Number.isFinite(Date.parse(value))
    )
      filters[key] = value;
    else if (
      (key === "offset" || key === "minWrong") &&
      /^\d{1,6}$/.test(value)
    )
      filters[key] = Number(value);
    else return null;
  }
  if (Boolean(filters.cursorAt) !== Boolean(filters.cursorId)) return null;
  if (filters.from && filters.to && filters.from > filters.to) return null;
  return filters;
}
export function pageFilters(
  raw: Record<string, string | string[] | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw))
    if (typeof value === "string") params.set(key, value);
  return filtersFrom(params);
}
export function recommendations(
  stats: Analytics,
  pendingWrong = stats.pending_wrong,
) {
  if (!stats.attempts)
    return [
      {
        text: "Làm một đề Reading để có mốc kết quả đầu tiên.",
        href: "/reading?kind=full_reading",
      },
    ];
  const items: { text: string; href: string }[] = [];
  if (pendingWrong >= 10 || stats.repeated_wrong > 0)
    items.push({
      text:
        pendingWrong >= 10
          ? "Bạn còn " + pendingWrong + " câu sai cần ôn."
          : "Ưu tiên ôn những câu đã sai nhiều lần.",
      href: "/dashboard/wrong-answers?sort=frequency",
    });
  const lowest = [...stats.parts]
    .filter(
      (p) =>
        p.counts.total >= 15 &&
        p.counts.accuracyPct !== null &&
        p.counts.accuracyPct < 60,
    )
    .sort((a, b) => a.counts.accuracyPct! - b.counts.accuracyPct!)[0];
  if (lowest)
    items.push({
      text:
        "Part " +
        lowest.part +
        " đạt " +
        pct(lowest.counts.accuracyPct) +
        " trên " +
        lowest.counts.total +
        " câu.",
      href: "/reading?part=" + lowest.part,
    });
  if (!stats.full_attempts)
    items.push({
      text: "Thử một bài Full Reading để có kết quả theo cấu hình 100 câu.",
      href: "/reading?kind=full_reading",
    });
  if (
    stats.goal &&
    stats.latest_score !== null &&
    stats.latest_score < stats.goal
  )
    items.push({
      text:
        "Còn " +
        (stats.goal - stats.latest_score) +
        " điểm ước tính đến mục tiêu Reading.",
      href: "/reading?kind=full_reading",
    });
  return items;
}
