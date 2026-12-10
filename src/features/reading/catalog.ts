import "server-only";
import { withContentDb } from "@/features/imports/content-runtime";
import {
  isPart,
  isUuid,
  type CollectionSummary,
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
};
type Search = Record<string, string | string[] | undefined>;
export function readFilters(search: Search): Filters {
  const { q, collection, part, kind, sort, year } = search;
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
  const token = cursorFor(cursor, filters);
  const { items, progress, hasNext } = await withContentDb(
    "app",
    async (query) => {
      const page = await query<{ item: TestSummary }>(
        "SELECT item FROM reading.reading_library($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) AS item",
        [
          testId ?? null,
          filters.collection ?? null,
          filters.q || null,
          filters.part ?? null,
          filters.kind ?? null,
          filters.sort === "oldest",
          size + 1,
          token?.time ?? null,
          token?.id ?? null,
          filters.year ?? null,
        ],
      );
      const items = page.rows.slice(0, size).map((row) => row.item);
      const progress =
        !testId && items.length
          ? (
              await query<LibraryProgress>(
                "SELECT * FROM reading.reading_library_progress($1)",
                [items.map((item) => item.id)],
              )
            ).rows
          : [];
      return { items, progress, hasNext: page.rows.length > size };
    },
  );
  const last = items.at(-1);
  return {
    items,
    progress,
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
