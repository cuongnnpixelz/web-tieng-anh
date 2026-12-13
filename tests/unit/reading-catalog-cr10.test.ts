import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ResumableSession,
  TestSummary,
} from "@/features/reading/contract";

const { query } = vi.hoisted(() => ({
  query:
    vi.fn<(sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/features/imports/content-runtime", () => ({
  withContentDb: (_role: string, work: (run: typeof query) => unknown) =>
    work(query),
}));
import {
  catalogTests,
  readFilters,
  type LibraryProgress,
} from "@/features/reading/catalog";

const id = (index: number) =>
  `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
const test = (index: number): TestSummary => ({
  id: id(index),
  slug: `demo-${index}`,
  title: `DEMO CR10 Test ${index}`,
  versionId: id(1000 + index),
  versionNo: 1,
  collectionId: id(900),
  collectionTitle: "DEMO CR10",
  kind: "full_reading",
  isDemo: true,
  accessTier: "public",
  durationMinutes: 75,
  publishedAt: "2026-12-01T00:00:00Z",
  examYear: 2024,
  questionCount: 100,
  partCounts: { 5: 30, 6: 16, 7: 54 },
  presets: [],
});
const session = (
  index: number,
  status: ResumableSession["status"] = "in_progress",
): ResumableSession => ({
  id: id(2000 + index),
  testId: id(index),
  title: "DEMO CR10",
  mode: "practice",
  status,
  parts: [5],
  answered: 3,
  total: 30,
  deadlineAt: null,
  lastSavedAt: null,
});
let tests: TestSummary[];
let sessions: ResumableSession[];
let progress: LibraryProgress[];
beforeEach(() => {
  tests = Array.from({ length: 110 }, (_, index) => test(110 - index));
  sessions = [];
  progress = [];
  query.mockReset();
  query.mockImplementation(async (sql, values = []) => {
    if (sql.includes("reading.reading_library(")) {
      const [key, , , , , oldest, limit, , after] = values;
      const items = tests.filter(
        (item) =>
          (!key || item.id === key) &&
          (!after ||
            (oldest ? item.id > String(after) : item.id < String(after))),
      );
      if (oldest) items.reverse();
      return { rows: items.slice(0, Number(limit)).map((item) => ({ item })) };
    }
    const ids = new Set(values[0] as string[]);
    if (sql.includes("reading_library_progress")) {
      expect(ids.size).toBeLessThanOrEqual(50);
      return { rows: progress.filter((item) => ids.has(item.test_id)) };
    }
    if (sql.includes("reading.exam_resumable"))
      return {
        rows: sessions
          .filter((item) => ids.has(item.testId))
          .map((value) => ({ value })),
      };
    throw new Error("Unexpected projection: " + sql);
  });
});

describe("CR10 catalog filters and pagination", () => {
  it("accepts precise statuses, keeps pending links, rejects repeated or invalid input", () => {
    for (const status of ["completed", "pending", "unstarted", "in_progress"])
      expect(readFilters({ status }).status).toBe(status);
    expect(
      readFilters({
        status: ["unstarted", "completed"],
        year: "2026x",
        collection: "bad",
        part: "8",
      }),
    ).toMatchObject({
      status: undefined,
      year: undefined,
      collection: undefined,
      part: undefined,
    });
    expect(readFilters({ q: "  " + "😀".repeat(90) + "  " }).q).toBe(
      "😀".repeat(80),
    );
  });

  it("finds active tests beyond the first catalog batch without skipping the next matching item", async () => {
    sessions = [session(58), session(24, "paused"), session(3)];
    const filters = readFilters({ status: "in_progress" });
    const first = await catalogTests(filters, undefined, 2);
    expect(first.items.map((item) => item.id)).toEqual([id(58), id(24)]);
    expect(first.sessions.map((item) => item.testId).sort()).toEqual([
      id(24),
      id(58),
    ]);
    expect(first.next).toBeTruthy();
    const next = await catalogTests(filters, first.next, 2);
    expect(next.items.map((item) => item.id)).toEqual([id(3)]);
    expect(next.next).toBeUndefined();
  });

  it("excludes completed, active, paused and locked attempts from never-started tests", async () => {
    tests = [test(5), test(4), test(3), test(2), test(1)];
    progress = [{ test_id: id(5), completed: 1, latest_accuracy: "70" }];
    sessions = [session(4), session(3, "paused"), session(2, "locked")];
    expect(
      (await catalogTests({ status: "unstarted" })).items.map(
        (item) => item.id,
      ),
    ).toEqual([id(1)]);
    expect(
      (await catalogTests({ status: "in_progress" })).items.map(
        (item) => item.id,
      ),
    ).toEqual([id(4), id(3)]);
    expect(
      (await catalogTests({ status: "completed" })).items.map(
        (item) => item.id,
      ),
    ).toEqual([id(5)]);
    expect(
      (await catalogTests({ status: "pending" })).items.map((item) => item.id),
    ).toEqual([id(4), id(3), id(2), id(1)]);
  });

  it("keeps a completed history visible while a new attempt is active", async () => {
    progress = [{ test_id: id(110), completed: 2, latest_accuracy: "75" }];
    sessions = [session(110)];
    const page = await catalogTests({ status: "completed" });
    expect(page.items.map((item) => item.id)).toEqual([id(110)]);
    expect(page.sessions[0].id).toBe(sessions[0].id);
    expect(page.progress).toEqual(progress);
  });

  it("keeps oldest-first status pagination stable and preserves every catalog filter", async () => {
    sessions = [session(2), session(55), session(104)];
    const filters = readFilters({
      status: "in_progress",
      sort: "oldest",
      year: "2024",
      collection: id(900),
      q: "DEMO",
      part: "6",
      kind: "full_reading",
    });
    const first = await catalogTests(filters, undefined, 2);
    expect(first.items.map((item) => item.id)).toEqual([id(2), id(55)]);
    expect(
      (await catalogTests(filters, first.next, 2)).items.map((item) => item.id),
    ).toEqual([id(104)]);
    const values = query.mock.calls.find(([sql]) =>
      sql.includes("reading.reading_library("),
    )?.[1];
    expect(values?.slice(0, 7)).toEqual([
      null,
      id(900),
      "DEMO",
      6,
      "full_reading",
      true,
      50,
    ]);
    expect(values?.[9]).toBe(2024);
  });

  it("rejects a cursor from another filter and handles malformed tokens", async () => {
    const first = await catalogTests({}, undefined, 1);
    for (const cursor of [
      first.next,
      "null",
      Buffer.from("null").toString("base64url"),
    ]) {
      const filtered = await catalogTests({ year: 2024 }, cursor, 1);
      expect(filtered.items[0].id).toBe(id(110));
    }
  });

  it("loads test-specific resume context and caps page sizes to the progress contract", async () => {
    sessions = Array.from({ length: 10 }, (_, index) => session(index + 1));
    const detail = await catalogTests({}, undefined, 1, id(1));
    expect(detail.sessions[0].testId).toBe(id(1));
    expect(
      query.mock.calls.some(([sql]) =>
        sql.includes("CROSS JOIN LATERAL reading.exam_resumable"),
      ),
    ).toBe(true);
    expect((await catalogTests({}, undefined, 500)).items).toHaveLength(50);
    expect((await catalogTests({}, undefined, Number.NaN)).items).toHaveLength(
      12,
    );
  });
});
