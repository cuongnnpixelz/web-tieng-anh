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
import { ReviewQuestionDrawer } from "@/features/reading/review-question-drawer";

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
  it("keeps two mode links across unstarted, completed and active attempts", () => {
    expect(renderToStaticMarkup(createElement(TestCard, { test }))).toContain(
      'data-status="unstarted"',
    );
    const completed = renderToStaticMarkup(
      createElement(TestCard, { test, progress }),
    );
    expect(completed).toContain('data-status="completed"');
    expect(completed).toContain('?mode=practice"');
    expect(completed).toContain('?mode=mock"');
    const active = renderToStaticMarkup(
      createElement(TestCard, { test, progress, sessions: [session] }),
    );
    expect(active).toContain('data-status="in_progress"');
    expect(active.match(/<a\b/g)).toHaveLength(2);
    expect(active).toContain('?mode=practice"');
    expect(active).toContain('?mode=mock"');
    expect(active).not.toContain("/exam/" + session.id);
    expect(active).not.toContain("3/30 câu đã lưu");
    expect(active).not.toContain("Lần gần nhất");
    expect(active).toContain("100 câu");
    expect(active).toContain("75 phút");
  });

  it("indicates that scoring is pending and ignores another test's session", () => {
    const locked = renderToStaticMarkup(
      createElement(TestCard, {
        test,
        sessions: [{ ...session, status: "locked" }],
      }),
    );
    expect(locked).toContain('data-status="submitted"');
    expect(locked).toContain("Đã nộp · Chờ kết quả");
    expect(locked).not.toContain("/results/" + session.id);
    const other = renderToStaticMarkup(
      createElement(TestCard, {
        test,
        sessions: [{ ...session, testId: "other" }],
      }),
    );
    expect(other).toContain('data-status="unstarted"');
    expect(other).not.toContain("Tiếp tục làm bài");
  });

  it("offers a practice-only link for a partial test without a Mini preset", () => {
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
    expect(card.match(/<a\b/g)).toHaveLength(1);
    expect(card).toContain('?mode=practice"');
    expect(card).not.toContain("?mode=mock");
    expect(card).not.toContain("&amp;part=");
  });

  it("preserves per-test resume links and makes a failed resume read visible", async () => {
    const locked = await ResumeList({
      items: [{ ...session, status: "locked" }],
    });
    expect(renderToStaticMarkup(locked)).toContain(
      'href="/results/' + session.id + '"',
    );
    expect(renderToStaticMarkup(locked)).toContain("Xem trạng thái chấm");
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
      createElement(Configuration, { test, view: "practice", part: 6 }),
    );
    expect(html).toContain("<h2>Luyện tập</h2>");
    expect(html).not.toContain('role="tablist"');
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
      renderToStaticMarkup(
        createElement(Configuration, { test: withMini, view: "mock" }),
      ),
    ).toContain("mode-mini_reading");
    const miniOnly = { ...withMini, kind: "practice_set" as const };
    expect(
      renderToStaticMarkup(createElement(TestCard, { test: miniOnly })),
    ).toContain('?mode=mock"');
    const mini = renderToStaticMarkup(
      createElement(Configuration, { test: miniOnly, view: "mock" }),
    );
    expect(mini).toContain("<h2>Thi thử</h2>");
    expect(mini).toContain("Bộ câu hỏi Mini Reading");
    expect(mini).not.toContain("Chọn Part");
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
describe("CR10 existing results remain authoritative", () => {
  it("shows the approved score, Part breakdown and links to the next actions", () => {
    const html = renderToStaticMarkup(
      createElement(ResultSummary, { result, parts }),
    );
    expect(html).toMatch(
      /<dt>Câu đúng<\/dt><dd class="result-count-correct"><svg [^>]*aria-hidden="true"[^>]*>.*<\/svg>70\/100<\/dd>/,
    );
    expect(html).toMatch(
      /<dt>Câu sai<\/dt><dd class="result-count-incorrect"><svg [^>]*aria-hidden="true"[^>]*>.*<\/svg>20<\/dd>/,
    );
    expect(html).toMatch(
      /<dt>Bỏ trống<\/dt><dd class="result-count-unanswered"><svg [^>]*aria-hidden="true"[^>]*>.*<\/svg>10<\/dd>/,
    );
    expect(html).toContain("<dt>Độ chính xác</dt><dd>70%</dd>");
    expect(html).toContain("75 phút 0 giây");
    expect(html).toContain("350");
    expect(html).toContain("/ 495");
    expect(html).toContain(result.conversionSource);
    expect(html).toContain("10/16 đúng (62,5%)");
    expect(html).toContain("Xem lại bài thi");
    expect(html).toContain("Làm lại");
    expect(html).toContain("Quay lại danh sách");
    expect(html).not.toContain("/review?");
  });

  it("shows the raw score when there is no approved conversion", () => {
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
        parts,
      }),
    );
    expect(html).toContain("Chưa có bảng quy đổi phù hợp");
    expect(html).toContain("</svg>100/100</dd>");
    expect(html).not.toContain("/ 495");
  });

  it.each([
    [
      "0%",
      { total: 16, correct: 0, incorrect: 0, unanswered: 16, accuracyPct: 0 },
    ],
    [
      "62,5%",
      {
        total: 16,
        correct: 10,
        incorrect: 4,
        unanswered: 2,
        accuracyPct: 62.5,
      },
    ],
  ] as const)(
    "shows saved counts with accuracy %s",
    (formattedAccuracy, counts) => {
      const html = renderToStaticMarkup(
        createElement(ResultSummary, {
          result: { ...result, counts },
          parts,
        }),
      );
      expect(html).toContain(`</svg>${counts.correct}/${counts.total}</dd>`);
      expect(html).toContain(`</svg>${counts.incorrect}</dd>`);
      expect(html).toContain(`</svg>${counts.unanswered}</dd>`);
      expect(html).toContain(
        `<dt>Độ chính xác</dt><dd>${formattedAccuracy}</dd>`,
      );
    },
  );

  it("labels the saved states using original Reading numbers in a Mini preset", () => {
    const questions: QuestionResult[] = (
      ["correct", "incorrect", "unanswered"] as const
    ).map((state, index) => ({
      position: index + 1,
      ordinal: 31 + index * 4,
      part: 6,
      groupId: test.id,
      questionId: test.id,
      state,
      selectedOption: state === "unanswered" ? null : 1,
      flagged: false,
    }));
    const counts = {
      total: 3,
      correct: 1,
      incorrect: 1,
      unanswered: 1,
      accuracyPct: 100 / 3,
    };
    const html = renderToStaticMarkup(
      createElement(ResultSummary, {
        result: { ...result, mode: "mini_reading", counts },
        parts: [{ part: 6, counts }],
        questions,
      }),
    );

    expect(html).toContain("Part 6 <small>3 câu</small>");
    expect(html).toContain('aria-label="Câu 131, Đúng"');
    expect(html).toContain('aria-label="Câu 135, Sai"');
    expect(html).toContain('aria-label="Câu 139, Bỏ trống"');
    expect(html).toContain(
      `/results/${result.id}?position=2#result-selected-question`,
    );
    for (const state of ["correct", "incorrect", "unanswered"]) {
      expect(html).toContain(
        `/results/${result.id}?filter=${state}#result-question-detail`,
      );
    }
  });

  it("keeps the summary available when the question grid fails to load", () => {
    const unavailable = renderToStaticMarkup(
      createElement(ResultSummary, {
        result,
        parts,
        questions: "unavailable",
        unsynced: true,
      }),
    );
    expect(unavailable).toContain("Chưa tải được kết quả từng câu.");
    expect(unavailable).toContain("Tải lại");
    expect(unavailable).toContain('name="unsynced" value="1"');
    expect(unavailable).toContain("350");
    expect(unavailable).not.toContain("?filter=");
  });

  it.each([
    ["practice", "Luyện theo Part"],
    ["wrong_retry", "Luyện lại câu sai"],
  ] as const)(
    "renders question grid and clickable score filters for %s mode",
    (mode, badgeLabel) => {
      const questions: QuestionResult[] = [
        {
          position: 1,
          ordinal: 1,
          part: 5,
          groupId: null,
          questionId: test.id,
          state: "correct",
          selectedOption: 1,
          flagged: false,
        },
        {
          position: 2,
          ordinal: 5,
          part: 5,
          groupId: null,
          questionId: test.id,
          state: "incorrect",
          selectedOption: 2,
          flagged: false,
        },
        {
          position: 3,
          ordinal: 10,
          part: 5,
          groupId: null,
          questionId: test.id,
          state: "unanswered",
          selectedOption: null,
          flagged: false,
        },
      ];
      const counts = {
        total: 3,
        correct: 1,
        incorrect: 1,
        unanswered: 1,
        accuracyPct: 100 / 3,
      };
      const html = renderToStaticMarkup(
        createElement(ResultSummary, {
          result: { ...result, mode, estimatedReading: null, counts },
          parts: [{ part: 5, counts }],
          questions,
        }),
      );

      expect(html).toContain(badgeLabel);
      expect(html).toContain("Bảng câu hỏi");
      expect(html).toContain("Part 5 <small>3 câu</small>");
      expect(html).toContain('aria-label="Câu 101, Đúng"');
      expect(html).toContain('aria-label="Câu 105, Sai"');
      expect(html).toContain('aria-label="Câu 110, Bỏ trống"');
      expect(html).toContain(
        `/results/${result.id}?position=2#result-selected-question`,
      );
      for (const state of ["correct", "incorrect", "unanswered"]) {
        expect(html).toContain(
          `/results/${result.id}?filter=${state}#result-question-detail`,
        );
      }
    },
  );

  it("renders bottom navigation trigger with current index and prev/next links in ReviewQuestionDrawer", () => {
    const html = renderToStaticMarkup(
      createElement(ReviewQuestionDrawer, {
        items: [
          { position: 1, ordinal: 1, part: 5, state: "correct", flagged: false },
          { position: 2, ordinal: 2, part: 5, state: "incorrect", flagged: true },
          { position: 3, ordinal: 31, part: 6, state: "unanswered", flagged: false },
        ],
        activePosition: 2,
        activePart: 5,
        activeOrdinal: 2,
        counts: { correct: 1, incorrect: 1, unanswered: 1 },
        previousHref: `/results/${result.id}/review?position=1`,
        nextHref: `/results/${result.id}/review?position=3`,
        hrefPrefix: `/results/${result.id}/review?position=`,
      }),
    );

    expect(html).toContain("Part 5");
    expect(html).toContain("Câu 102");
    expect(html).toContain("2/3");
    expect(html).toContain('aria-label="Câu trước"');
    expect(html).toContain('aria-label="Câu tiếp"');
    expect(html).toContain('aria-label="Danh sách câu hỏi (2/3)"');
    expect(html).toContain(`/results/${result.id}/review?position=1`);
    expect(html).toContain(`/results/${result.id}/review?position=3`);
    // Drawer starts closed so the reading workspace is unobstructed on initial load
    expect(html).not.toContain("review-drawer-backdrop");
  });
});
