import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type {
  ResumableSession,
  TestSummary,
} from "@/features/reading/contract";
import type {
  PartResult,
  QuestionResult,
  Result,
} from "@/features/reading/result-contract";

const { resumable } = vi.hoisted(() => ({ resumable: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/features/reading/server", () => ({ resumable }));
import { TestCard } from "@/features/reading/test-card";
import { Configuration } from "@/features/reading/configuration";
import { ResumeList } from "@/features/reading/resume-list";
import { ResultSummary } from "@/features/reading/result-summary";

const test: TestSummary = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "demo-cr10",
  title: "DEMO CR10",
  versionId: "00000000-0000-4000-8000-000000000002",
  versionNo: 2,
  collectionId: "00000000-0000-4000-8000-000000000003",
  collectionTitle: "DEMO collection",
  kind: "full_reading",
  isDemo: true,
  accessTier: "public",
  durationMinutes: 75,
  publishedAt: "2026-12-01T00:00:00Z",
  examYear: 2024,
  questionCount: 100,
  partCounts: { 5: 30, 6: 16, 7: 54 },
  presets: [],
};
const session: ResumableSession = {
  id: "00000000-0000-4000-8000-000000000004",
  testId: test.id,
  title: test.title,
  mode: "practice",
  status: "paused",
  deadlineAt: null,
  lastSavedAt: null,
  parts: [5],
  answered: 3,
  total: 30,
};
const progress = { test_id: test.id, completed: 2, latest_accuracy: "72.5" };

describe("CR10 test cards and resume", () => {
  it("distinguishes unstarted, completed and an active new attempt while keeping the latest accuracy", () => {
    expect(renderToStaticMarkup(createElement(TestCard, { test }))).toContain(
      'data-status="unstarted"',
    );
    const completed = renderToStaticMarkup(
      createElement(TestCard, { test, progress }),
    );
    expect(completed).toContain('data-status="completed"');
    expect(completed).toContain("Lần gần nhất 72,5%");
    expect(completed).toContain("Làm lại đề");
    const active = renderToStaticMarkup(
      createElement(TestCard, { test, progress, sessions: [session] }),
    );
    expect(active).toContain('data-status="in_progress"');
    expect(active).toContain('href="/exam/' + session.id + '"');
    expect(active).toContain("3/30 câu đã lưu");
    expect(active).toContain("2 lượt hoàn thành");
    expect(active).toContain("Đang tạm dừng");
    expect(active).toContain("Năm 2024");
    expect(active).toContain("100 câu");
    expect(active).toContain("75 phút");
  });

  it("links locked sessions to scoring, never labels them resumable, and ignores another test", () => {
    const locked = renderToStaticMarkup(
      createElement(TestCard, {
        test,
        sessions: [{ ...session, status: "locked" }],
      }),
    );
    expect(locked).toContain('data-status="submitted"');
    expect(locked).toContain('href="/results/' + session.id + '"');
    expect(locked).not.toContain("Tiếp tục làm bài");
    const other = renderToStaticMarkup(
      createElement(TestCard, {
        test,
        sessions: [{ ...session, testId: "other" }],
      }),
    );
    expect(other).toContain('data-status="unstarted"');
    expect(other).not.toContain("Tiếp tục làm bài");
  });

  it("does not offer unavailable Parts or full mock mode on a partial test", () => {
    const partial = {
      ...test,
      kind: "practice_set" as const,
      partCounts: { 6: 4 },
      questionCount: 4,
      durationMinutes: null,
    };
    const card = renderToStaticMarkup(
      createElement(TestCard, { test: partial }),
    );
    expect(card).toContain("?mode=practice&amp;part=6");
    expect(card).not.toContain("?mode=practice&amp;part=5");
    expect(card).not.toContain("Full Reading");
  });

  it("preserves per-test resume links and makes a failed resume read visible", async () => {
    const locked = await ResumeList({
      items: [{ ...session, status: "locked" }],
    });
    expect(renderToStaticMarkup(locked)).toContain(
      'href="/results/' + session.id + '"',
    );
    const paused = await ResumeList({ items: [session] });
    expect(renderToStaticMarkup(paused)).toContain(
      'href="/exam/' + session.id + '"',
    );
    expect(await ResumeList({ items: [] })).toBeNull();
    resumable.mockRejectedValueOnce(new Error("Offline"));
    expect(renderToStaticMarkup(await ResumeList({}))).toContain(
      "Chưa tải được phiên đang dở",
    );
  });
});

describe("CR10 configuration retains the published mode contract", () => {
  it("defaults full mock to 100 questions and 75 minutes with delayed review", () => {
    const html = renderToStaticMarkup(createElement(Configuration, { test }));
    expect(html).toContain(
      'id="mode-full_reading" role="tab" aria-selected="true"',
    );
    expect(html).toContain("100 câu");
    expect(html).toContain("75 phút");
    expect(html).toContain("chỉ mở sau khi nộp bài");
    expect(html).not.toContain("mode-mini_reading");
  });

  it("honors a Part deep link and defaults practice to unlimited time", () => {
    const html = renderToStaticMarkup(
      createElement(Configuration, { test, practice: true, part: 6 }),
    );
    expect(html).toContain(
      'id="mode-practice" role="tab" aria-selected="true"',
    );
    expect(html).toContain("<strong>16 câu</strong>");
    expect(html).toContain(
      '<option value="" selected="">Không giới hạn</option>',
    );
    expect(html).toContain('value="120"');
  });

  it("offers mini only with a published preset and blocks an empty selection", () => {
    const withMini = {
      ...test,
      presets: [
        {
          id: test.versionId,
          label: "DEMO Mini",
          minutes: 20,
          questionCount: 25,
        },
      ],
    };
    expect(
      renderToStaticMarkup(createElement(Configuration, { test: withMini })),
    ).toContain("mode-mini_reading");
    const html = renderToStaticMarkup(
      createElement(Configuration, {
        test: {
          ...test,
          kind: "practice_set",
          partCounts: {},
          questionCount: 0,
        },
      }),
    );
    expect(html).toContain("Chọn ít nhất một Part");
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  });
});

const result: Result = {
  id: session.id,
  testId: test.id,
  versionId: test.versionId,
  mode: "full_reading",
  counts: {
    total: 100,
    correct: 70,
    incorrect: 20,
    unanswered: 10,
    accuracyPct: 70,
  },
  durationMs: 4_500_000,
  estimatedReading: 350,
  conversionVersionId: test.id,
  conversionSource: "DEMO approved conversion",
  startedAt: "2026-12-01T00:00:00Z",
  submittedAt: "2026-12-01T01:15:00Z",
  completedAt: "2026-12-01T01:15:01Z",
  testTitle: "DEMO CR10 result",
  isDemo: true,
  canRetryWrong: true,
};
const parts: PartResult[] = [
  {
    part: 6,
    counts: {
      total: 16,
      correct: 10,
      incorrect: 4,
      unanswered: 2,
      accuracyPct: 62.5,
    },
  },
];
const questions: QuestionResult[] = [
  {
    position: 31,
    ordinal: 131,
    questionId: "one",
    groupId: null,
    part: 6,
    state: "incorrect",
    selectedOption: 1,
    flagged: true,
  },
  {
    position: 32,
    ordinal: 132,
    questionId: "two",
    groupId: null,
    part: 6,
    state: "unanswered",
    selectedOption: null,
    flagged: false,
  },
];

describe("CR10 existing results remain authoritative", () => {
  it("displays ETS numbers for DEMO source ordinals without changing review positions or result data", () => {
    const source: QuestionResult[] = [
      { ...questions[0], ordinal: 1, position: 1, questionId: "demo-first" },
      { ...questions[1], ordinal: 100, position: 2, questionId: "demo-last" },
      { ...questions[0], ordinal: 131, position: 3, questionId: "ets-inline" },
    ];
    const original = JSON.stringify({ result, source });
    const html = renderToStaticMarkup(
      createElement(ResultSummary, { result, parts, questions: source }),
    );
    expect(html).toContain('aria-label="Câu 101, Sai, đã đánh dấu"');
    expect(html).toContain('aria-label="Câu 200, Bỏ trống"');
    expect(html).toContain('aria-label="Câu 131, Sai, đã đánh dấu"');
    expect(html).toContain('/review?position=1"');
    expect(html).toContain('/review?position=2"');
    expect(html).not.toContain('/review?position=200"');
    expect(html).toContain("<small> / 100</small>");
    expect(JSON.stringify({ result, source })).toBe(original);
  });

  it("shows server counts, per-Part breakdown, elapsed time, approved score and review/retry paths", () => {
    const html = renderToStaticMarkup(
      createElement(ResultSummary, { result, parts, questions }),
    );
    expect(html).toContain("70% chính xác");
    expect(html).toContain(
      'data-score="correct"><p>Đúng</p><strong>70</strong>',
    );
    expect(html).toContain(
      'data-score="incorrect"><p>Sai</p><strong>20</strong>',
    );
    expect(html).toContain(
      'data-score="unanswered"><p>Bỏ trống</p><strong>10</strong>',
    );
    expect(html).toContain("75 phút 0 giây");
    expect(html).toContain("350");
    expect(html).toContain("/ 495");
    expect(html).toContain(result.conversionSource);
    expect(html).toContain("10/16 đúng · 4 sai · 2 bỏ trống");
    expect(html).toContain("/review?filter=incorrect");
    expect(html).toContain("/review?filter=unanswered");
    expect(html).toContain("/review?position=31");
    expect(html).toContain("Câu 131, Sai, đã đánh dấu");
    expect(html).toContain("Câu 132, Bỏ trống");
    expect(html).toContain("Luyện lại câu sai");
    expect(html).toContain("Làm lại đề");
  });

  it("does not invent a converted score or offer wrong/blank review when there are none", () => {
    const html = renderToStaticMarkup(
      createElement(ResultSummary, {
        result: {
          ...result,
          estimatedReading: null,
          conversionSource: null,
          canRetryWrong: false,
          counts: {
            total: 100,
            correct: 100,
            incorrect: 0,
            unanswered: 0,
            accuracyPct: 100,
          },
        },
        parts: [],
        questions: [],
      }),
    );
    expect(html).toContain("Chưa có bảng quy đổi phù hợp");
    expect(html).not.toContain("/ 495");
    expect(html).not.toContain("?filter=incorrect");
    expect(html).not.toContain("?filter=unanswered");
    expect(html).not.toContain("Luyện lại câu sai");
  });
});
