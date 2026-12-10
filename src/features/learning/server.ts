import "server-only";
import { withContentDb } from "@/features/imports/content-runtime";
import type { Query } from "@/features/imports/content-write";
import type { ResumableSession } from "@/features/reading/contract";
import type {
  Analytics,
  Attempt,
  Entry,
  Filters,
  NotebookKind,
  PageData,
} from "./model";

export async function withLearning<T>(work: (query: Query) => Promise<T>) {
  return withContentDb("app", (query) => work(query));
}
export async function analyticsData(query: Query, filters: Filters = {}) {
  const {
    rows: [row],
  } = await query<{ value: Analytics }>(
    "SELECT reading.learning_analytics($1) AS value",
    [filters],
  );
  return row.value;
}
export async function historyData(query: Query, filters: Filters = {}) {
  const {
    rows: [row],
  } = await query<{ value: PageData<Attempt> }>(
    "SELECT reading.learning_history($1) AS value",
    [filters],
  );
  return row.value;
}
export async function notebookData(
  query: Query,
  kind: NotebookKind,
  filters: Filters = {},
) {
  const {
    rows: [row],
  } = await query<{ value: PageData<Entry> }>(
    "SELECT reading.learning_notebook($1,$2) AS value",
    [kind, filters],
  );
  return row.value;
}
export async function dashboardData(query: Query, filters: Filters = {}) {
  const stats = await analyticsData(query, filters);
  const recent = await historyData(query, { status: "completed" });
  const saved = await notebookData(query, "saved-questions");
  const vocabulary = await notebookData(query, "vocabulary");
  const {rows:[words]}=await query<{count:number}>("SELECT reading.personal_vocabulary_count() AS count");
  const { rows } = await query<{ value: ResumableSession }>(
    "SELECT value FROM reading.exam_resumable(NULL) AS value",
  );
  return {
    stats,
    recent: recent.items.slice(0, 5),
    saved: saved.items.slice(0, 3),
    vocabulary: vocabulary.items.slice(0, 3),
    vocabularyCount: words.count,
    resumable: rows.map((row) => row.value),
  };
}
