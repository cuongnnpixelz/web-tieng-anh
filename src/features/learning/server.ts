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
  if (kind === "vocabulary" && (await vocabularyBlocked(query)))
    return { items: [], collections: [] } as PageData<Entry>;
  if (kind === "vocabulary")
    await query("SELECT reading.dictionary_assert_allowed()");
  const {
    rows: [row],
  } = await query<{ value: PageData<Entry> }>(
    "SELECT reading.learning_notebook($1,$2) AS value",
    [kind, filters],
  );
  return row.value;
}
export async function vocabularyBlocked(query: Query) {
  const {
    rows: [row],
  } = await query<{ blocked: boolean }>(
    "SELECT reading.dictionary_mock_active() AS blocked",
  );
  return row.blocked;
}
export async function dashboardData(query: Query, filters: Filters = {}) {
  const stats = await analyticsData(query, filters);
  const recent = await historyData(query, { status: "completed" });
  const saved = await notebookData(query, "saved-questions");
  const vocabulary = await notebookData(query, "vocabulary");
  const words = (await vocabularyBlocked(query))
    ? { count: 0 }
    : (
        await query<{ count: number }>(
          "SELECT reading.personal_vocabulary_count() AS count",
        )
      ).rows[0];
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
