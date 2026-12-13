import "server-only";
import { withContentDb } from "@/features/imports/content-runtime";
import {
  isPart,
  isUuid,
  type CollectionSummary,
  type ResumableSession,
  type TestSummary,
} from "./contract";
import type { Part } from "@/features/imports/content-contract";

export type Filters = {
  q?: string;
  year?: number;
  collection?: string;
  part?: Part;
  kind?: TestSummary["kind"];
  sort?: "oldest";
  status?: "completed" | "pending" | "unstarted" | "in_progress";
};
type Search = Record<string, string | string[] | undefined>;
export function readFilters(search: Search): Filters {
  const { q, collection, part, kind, sort, year, status } = search;
  const numericPart = typeof part === "string" ? Number(part) : undefined;
  return {
    year:
      typeof year === "string" && /^[1-9]\d{3}$/.test(year)
        ? Number(year)
        : undefined,
    q: typeof q === "string" ? [...q.trim()].slice(0, 80).join("") : undefined,
    collection: isUuid(collection) ? collection : undefined,
    part: isPart(numericPart) ? numericPart : undefined,
    kind: kind === "full_reading" || kind === "practice_set" ? kind : undefined,
    sort: sort === "oldest" ? sort : undefined,
    status:
      status === "completed" ||
      status === "pending" ||
      status === "unstarted" ||
      status === "in_progress"
        ? status
        : undefined,
  };
}
function cursorFor(raw: unknown, filters: Filters) {
  if (typeof raw !== "string" || raw.length > 1000) return null;
  try {
    const data = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (
      !isUuid(data.id) ||
      typeof data.time !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(
        data.time,
      ) ||
      !Number.isFinite(Date.parse(data.time)) ||
      data.filters !== JSON.stringify(filters)
    )
      return null;
    return { id: data.id as string, time: data.time as string };
  } catch {
    return null;
  }
}
export async function catalogTests(
  filters: Filters = {},
  cursor?: unknown,
  size = 12,
  testId?: string,
) {
  size = Number.isInteger(size) ? Math.max(1, Math.min(size, 50)) : 12;
  const token = cursorFor(cursor, filters);
  const { items, progress, sessions, hasNext } = await withContentDb(
    "app",
    async (query) => {
      const loadPage = async (limit: number, after: typeof token) => {
        const page = await query<{ item: TestSummary }>(
          "SELECT item FROM reading.reading_library($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) AS item",
          [
            testId ?? null,
            filters.collection ?? null,
            filters.q || null,
            filters.part ?? null,
            filters.kind ?? null,
            filters.sort === "oldest",
            limit,
            after?.time ?? null,
            after?.id ?? null,
            filters.year ?? null,
          ],
        );
        return page.rows.map((row) => row.item);
      };
      const loadProgress = async (items: TestSummary[]) => {
        if (!items.length) return { progress: [], sessions: [] };
        const ids = items.map((item) => item.id);
        const progress = await query<LibraryProgress>(
          "SELECT * FROM reading.reading_library_progress($1)",
          [ids],
        );
        // The global resume list is capped at eight. Query each visible test
        // through the existing actor-scoped projection so its status is exact.
        const sessions = await query<{ value: ResumableSession }>(
          "SELECT value FROM unnest($1::uuid[]) AS requested(test_id) CROSS JOIN LATERAL reading.exam_resumable(requested.test_id) AS value",
          [ids],
        );
        return {
          progress: progress.rows,
          sessions: sessions.rows.map(({ value }) => value),
        };
      };

      if (!filters.status || testId) {
        const page = await loadPage(size + 1, token);
        const items = page.slice(0, size);
        return {
          items,
          ...(await loadProgress(items)),
          hasNext: page.length > size,
        };
      }

      // Filter the existing catalog batches before committing to a page boundary.
      const matches: TestSummary[] = [];
      const progress: LibraryProgress[] = [];
      const sessions: ResumableSession[] = [];
      const batchSize = 50;
      let after = token;
      while (matches.length <= size) {
        const batch = await loadPage(batchSize, after);
        const context = await loadProgress(batch);
        const completed = new Set(
          context.progress
            .filter((item) => item.completed > 0)
            .map(({ test_id }) => test_id),
        );
        const started = new Set(context.sessions.map(({ testId }) => testId));
        const active = new Set(
          context.sessions
            .filter(
              (item) =>
                item.status === "in_progress" || item.status === "paused",
            )
            .map(({ testId }) => testId),
        );
        matches.push(
          ...batch.filter(({ id }) =>
            filters.status === "in_progress"
              ? active.has(id)
              : filters.status === "unstarted"
                ? !completed.has(id) && !started.has(id)
                : completed.has(id) === (filters.status === "completed"),
          ),
        );
        progress.push(...context.progress);
        sessions.push(...context.sessions);
        if (batch.length < batchSize) break;
        const last = batch[batch.length - 1];
        after = { time: last.publishedAt, id: last.id };
      }
      const items = matches.slice(0, size);
      const itemIds = new Set(items.map(({ id }) => id));
      return {
        items,
        progress: progress.filter(({ test_id }) => itemIds.has(test_id)),
        sessions: sessions.filter(({ testId }) => itemIds.has(testId)),
        hasNext: matches.length > size,
      };
    },
  );
  const last = items.at(-1);
  return {
    items,
    progress,
    sessions,
    next:
      last && hasNext
        ? Buffer.from(
            JSON.stringify({
              id: last.id,
              time: last.publishedAt,
              filters: JSON.stringify(filters),
            }),
          ).toString("base64url")
        : undefined,
  };
}
export async function catalogCollections() {
  const { rows } = await withContentDb("app", (query) =>
    query<{ item: CollectionSummary }>(
      "SELECT item FROM reading.list_content('collections',NULL,NULL,50,NULL,NULL) AS item",
    ),
  );
  return rows.map((row) => row.item);
}

export type LibraryProgress = {
  test_id: string;
  completed: number;
  latest_accuracy: string | null;
};

export async function catalogYears() {
  const { rows } = await withContentDb("app", (query) =>
    query<{ year: number }>(
      "SELECT year FROM reading.reading_library_years() AS year",
    ),
  );
  return rows.map((row) => row.year);
}
