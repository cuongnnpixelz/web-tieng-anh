import {
  expect,
  test,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { Client, type QueryResultRow } from "pg";
import {
  stageImport,
  saveDraft,
  validateVersion,
  publishVersion,
} from "../../src/features/imports/content-service";
import type { ContentPackage } from "../../src/features/imports/content-contract";
import type { Query } from "../../src/features/imports/content-write";
import type { Session, TestSummary } from "../../src/features/reading/contract";
import { waitForNativeStartBudget } from "./cr10-native-budget";

// All exam content is self-authored DEMO; writes are restricted to a new CR10 DB.
const baseURL = "http://127.0.0.1:3160";
const run = randomUUID().slice(0, 8);
let fixture: TestSummary & { miniPresets: { id: string }[] };
async function config() {
  const value = JSON.parse(
    await readFile(
      process.env.CR10_ENV_FILE ?? ".local-run/cr10-test-env.json",
      "utf8",
    ),
  ) as { dbName: string; owner: string; app: string };
  if (!/^reading_cr10_\d+$/.test(value.dbName))
    throw Error("Dedicated CR10 database required");
  for (const connection of [value.owner, value.app]) {
    const url = new URL(connection);
    if (
      !["localhost", "127.0.0.1"].includes(url.hostname) ||
      url.port !== "56404" ||
      url.pathname !== "/" + value.dbName
    )
      throw Error("CR10 database identity mismatch");
  }
  return value;
}
async function headers(request: APIRequestContext) {
  const response = await request.get("/api/v1/exam-sessions/csrf");
  expect(response.status()).toBe(200);
  const { csrfToken } = await response.json();
  return {
    Origin: baseURL,
    "X-CSRF-Token": csrfToken,
    "Idempotency-Key": randomUUID(),
  };
}
async function seed(request: APIRequestContext) {
  const isolated = await config();
  const source = JSON.parse(
    await readFile("templates/reading-import-example.json", "utf8"),
  ) as ContentPackage;
  source.test.slug = "demo-cr10-acceptance-" + run;
  source.test.title = "DEMO / TEST DATA — CR10 " + run;
  source.test.isDemo = true;
  for (const question of source.questions)
    question.explanation ||= "DEMO / TEST DATA — authored explanation.";
  for (const passage of source.passages)
    for (const block of passage.blocks) {
      if (block.kind === "blank")
        block.inlineLabel = source.questions.find(
          (item) => item.id === block.questionId,
        )!.ordinal;
    }
  const original = source.questions.filter((item) => item.part === 7);
  for (let index = 0; index < original.length; index++) {
    const question = original[index];
    question.ordinal = 7 + index * 2;
    source.questions.push({
      ...structuredClone(question),
      id: question.id + "-second",
      ordinal: question.ordinal + 1,
      prompt: "DEMO second question: " + question.prompt,
    });
  }
  source.questions.sort((a, b) => a.ordinal - b.ordinal);
  source.miniPresets[0].questionIds = source.questions.map((item) => item.id);
  const db = new Client({ connectionString: isolated.owner });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SET LOCAL ROLE reading_author");
    await db.query("SET LOCAL reading.personal_access = 'on'");
    const {
      rows: [actor],
    } = await db.query<{ id: string }>(
      "SELECT reading.initialize_personal_actor(NULL) AS id",
    );
    const query: Query = async <T>(sql: string, args?: unknown[]) =>
      db.query<T & QueryResultRow>(sql, args);
    const staged = await stageImport(
      query,
      actor.id,
      randomUUID(),
      Buffer.from(JSON.stringify(source)),
      source,
      null,
    );
    const draft = await saveDraft(query, actor.id, staged.id);
    await validateVersion(query, actor.id, draft.id, draft.revision);
    await publishVersion(
      query,
      actor.id,
      draft.id,
      draft.revision,
      randomUUID(),
    );
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    await db.end();
  }
  const response = await request.get("/api/v1/tests");
  expect(response.ok()).toBeTruthy();
  const catalog = (await response.json()) as { items: (typeof fixture)[] };
  const item = catalog.items.find((item) => item.slug === source.test.slug);
  if (!item) throw Error("Published DEMO missing from catalog");
  return item;
}
async function start(
  request: APIRequestContext,
  parts = [5, 6, 7],
  mock = false,
) {
  const response = await request.post("/api/v1/exam-sessions", {
    headers: await headers(request),
    data: mock
      ? {
          testId: fixture.id,
          versionId: fixture.versionId,
          mode: "mini_reading",
          presetId: fixture.miniPresets[0].id,
        }
      : {
          testId: fixture.id,
          versionId: fixture.versionId,
          mode: "practice",
          partNumbers: parts,
          durationMinutes: null,
        },
  });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()) as Session;
}
function question(page: Page, position: number) {
  return page.locator(`.group-question[data-position="${position}"]`);
}
async function open(page: Page, session: Session) {
  await page.goto("/exam/" + session.id);
  await expect(page.locator(".question-prompt").first()).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Tiến độ trả lời" }),
  ).toBeVisible();
  await expect(question(page, 1).getByRole("radio").first()).toBeEnabled();
}
async function screenshot(page: Page, name: string) {
  const directory = process.env.CR10_EVIDENCE_DIR ?? "artifacts/CR10/browser";
  await mkdir(directory, { recursive: true });
  await page.screenshot({
    path: `${directory}/${name}.png`,
    fullPage: false,
    animations: "disabled",
  });
}
async function visualRegression(
  page: Page,
  name: string,
  preserveScroll = false,
) {
  if (process.env.CR10_VISUAL !== "1" && process.env.CR10_BASELINE !== "1")
    return;
  await expect(page.locator('.exam-status [role="status"]')).toHaveText(
    /^(Chưa có thay đổi|Đã lưu vào máy chủ)$/,
  );
  await page.evaluate(async (preserveScroll) => {
    await document.fonts.ready;
    if (!preserveScroll) {
      window.scrollTo(0, 0);
      document.querySelectorAll(".exam-pane").forEach((element) => {
        element.scrollTop = 0;
      });
    }
  }, preserveScroll);
  await page.mouse.move(0, 0);
  await page.addStyleTag({
    content:
      "*,*::before,*::after { animation:none!important; transition:none!important; } nextjs-portal { visibility:hidden!important; }",
  });
  await expect(page).toHaveScreenshot(name + ".png", {
    fullPage: false,
    animations: "disabled",
    caret: "hide",
    mask: [page.locator(".exam-heading h1"), page.locator(".exam-status")],
    maxDiffPixels: 80,
  });
}
async function selectText(element: Locator, text: string) {
  await element.scrollIntoViewIfNeeded();
  await element.evaluate((element, text) => {
    const start = element.textContent!.indexOf(text);
    if (start < 0) throw Error("Missing DEMO quote");
    const end = start + text.length;
    const walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let offset = 0;
    let begun = false;
    while (walk.nextNode()) {
      const node = walk.currentNode;
      const next = offset + node.textContent!.length;
      if (!begun && start >= offset && start < next) {
        range.setStart(node, start - offset);
        begun = true;
      }
      if (begun && end <= next) {
        range.setEnd(node, end - offset);
        break;
      }
      offset = next;
    }
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
  }, text);
}
async function submit(page: Page) {
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Xác nhận nộp bài" })
    .getByRole("button", { name: "Xác nhận nộp bài", exact: true })
    .click();
  await expect(page).toHaveURL(/\/results\//);
}
async function finishOpenMocks(request: APIRequestContext) {
  const isolated = await config();
  const db = new Client({ connectionString: isolated.owner });
  await db.connect();
  let ids: string[];
  try {
    ids = (
      await db.query<{ id: string }>(
        "SELECT s.id FROM reading.exam_sessions s JOIN reading.test_versions v ON v.id=s.version_id JOIN reading.tests t ON t.id=v.test_id WHERE t.slug LIKE 'demo-cr10-acceptance-%' AND s.mode IN ('mini_reading','full_reading') AND s.status IN ('in_progress','paused')",
      )
    ).rows.map((item) => item.id);
  } finally {
    await db.end();
  }
  for (const id of ids) {
    const writerId = randomUUID();
    await request.put(`/api/v1/exam-sessions/${id}/writer`, {
      headers: await headers(request),
      data: { writerId, action: "takeover" },
    });
    const current = (await (
      await request.get("/api/v1/exam-sessions/" + id)
    ).json()) as Session;
    const response = await request.post(`/api/v1/exam-sessions/${id}/submit`, {
      headers: await headers(request),
      data: { writerId, baseRevision: current.revision },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
  }
}

test.describe("CR10 native PostgreSQL acceptance — isolated DEMO/mock", () => {
  const pageErrors = new WeakMap<Page, string[]>();
  test.beforeEach(async ({ page }) => {
    await waitForNativeStartBudget();
    const errors: string[] = [];
    pageErrors.set(page, errors);
    page.on("pageerror", (error) => errors.push(error.message));
  });
  test.beforeAll(async ({ request }) => {
    await finishOpenMocks(request);
    fixture = await seed(request);
  });
  test.afterEach(async ({ request, page }) => {
    await finishOpenMocks(request);
    expect(pageErrors.get(page) ?? []).toEqual([]);
  });

  test("Part 6 renders four unique questions; blanks navigate; individual/group checks lock and persist", async ({
    page,
    request,
  }) => {
    const session = await start(request, [6]);
    await open(page, session);
    await expect(page.locator(".group-question")).toHaveCount(4);
    await expect(
      question(page, 1).getByRole("heading", { level: 2 }),
    ).toHaveText("Câu 103");
    await expect(page.locator(".blank-jump").first()).toHaveAttribute(
      "aria-label",
      "Đến câu 103",
    );
    expect(
      await page
        .locator(".group-question h2")
        .evaluateAll((items) => new Set(items.map((item) => item.id)).size),
    ).toBe(4);
    await page.locator(".blank-jump").nth(2).click();
    await expect(question(page, 3)).toHaveAttribute("data-active", "true");
    await expect(page.locator("#question-heading-3")).toBeFocused();
    await expect(page.locator("#question-heading-3")).toBeInViewport({
      ratio: 1,
    });
    await question(page, 3).getByRole("radio").first().check();
    await expect(page.locator(".practice-feedback")).toHaveCount(0);
    await question(page, 3)
      .getByRole("button", { name: "Kiểm tra", exact: true })
      .click();
    await expect(question(page, 3).locator(".practice-feedback")).toBeVisible();
    await expect(question(page, 3).getByRole("radio").first()).toBeDisabled();
    for (const pos of [1, 2, 4])
      await question(page, pos).getByRole("radio").first().check();
    await page
      .getByRole("button", { name: "Kiểm tra nhóm (3)", exact: true })
      .click();
    await expect(page.locator(".practice-feedback")).toHaveCount(4);
    await expect(page.getByRole("progressbar")).toHaveAttribute("value", "4");
    await expect(page.locator(".review-translation")).toHaveCount(1);
    await screenshot(page, "part6-group-checked-desktop");
    await page.reload();
    await expect(page.locator(".practice-feedback")).toHaveCount(4);
    for (let pos = 1; pos <= 4; pos++)
      await expect(
        question(page, pos).getByRole("radio").first(),
      ).toBeDisabled();
    const saved = (await (
      await request.get("/api/v1/exam-sessions/" + session.id)
    ).json()) as Session;
    expect(saved.checked).toHaveLength(4);
    expect(saved.manifest.map((item) => item.ordinal)).toEqual([3, 4, 5, 6]);
    expect(saved.manifest.map((item) => item.position)).toEqual([1, 2, 3, 4]);
    await page.getByLabel("Hiện cả nhóm câu").uncheck();
    await expect(page.locator(".group-question")).toHaveCount(1);
  });

  test("instant feedback is opt in; offline answers retry without changing the first checked answer", async ({
    page,
    request,
    context,
  }) => {
    const session = await start(request, [5]);
    await open(page, session);
    const q = question(page, 1);
    await q.getByRole("radio").nth(1).check();
    await expect(q.locator(".practice-feedback")).toHaveCount(0);
    await page.getByLabel("Hiện đáp án ngay sau khi chọn").check();
    await expect(q.locator(".practice-feedback")).toBeVisible();
    await expect(q.getByRole("radio").nth(1)).toBeDisabled();
    await page.getByRole("button", { name: "Câu cuối", exact: true }).click();
    await expect(question(page, 2)).toBeVisible();
    await context.setOffline(true);
    await question(page, 2).getByRole("radio").first().check();
    await expect(question(page, 2).locator(".practice-feedback")).toHaveCount(
      0,
    );
    await context.setOffline(false);
    await expect(question(page, 2).locator(".practice-feedback")).toBeVisible({
      timeout: 30000,
    });
    await page.reload();
    await expect(question(page, 2).getByRole("radio").first()).toBeDisabled();
    await screenshot(page, "instant-feedback-reconnected");
  });

  test("notes, saved question, highlight and underline survive reload with versioned anchors", async ({
    page,
    request,
  }) => {
    const session = await start(request, [6]);
    await open(page, session);
    const notes = page.locator(".study-notes");
    await notes.locator("summary").click();
    await notes
      .getByRole("button", { name: "Lưu câu hỏi", exact: true })
      .click();
    await notes
      .getByRole("textbox", { name: "Ghi chú câu 103" })
      .fill("DEMO CR10 note " + run);
    await notes
      .getByRole("button", { name: "Lưu ghi chú", exact: true })
      .click();
    const text = page.locator("[data-dictionary-block]").first();
    const quote = (await text.textContent())!.slice(0, 11);
    await selectText(text, quote);
    await notes.getByRole("button", { name: "Tô sáng", exact: true }).click();
    await selectText(text, quote);
    await notes.getByRole("button", { name: "Gạch chân", exact: true }).click();
    await expect(notes.locator("li")).toHaveCount(2);
    await expect
      .poll(() =>
        page.evaluate(() => ({
          highlight: CSS.highlights.get("study-highlight")?.size,
          underline: CSS.highlights.get("study-underline")?.size,
        })),
      )
      .toEqual({ highlight: 1, underline: 1 });
    await page.reload();
    await page.locator(".study-notes summary").click();
    await expect(
      page.getByRole("textbox", { name: "Ghi chú câu 103" }),
    ).toHaveValue("DEMO CR10 note " + run);
    await expect(
      page.getByRole("button", { name: "Bỏ lưu câu hỏi", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".study-notes li")).toHaveCount(2);
    await expect
      .poll(() =>
        page.evaluate(() => CSS.highlights.get("study-highlight")?.size),
      )
      .toBe(1);
    const keys = await page.evaluate(() =>
      Object.keys(localStorage).filter((key) =>
        key.startsWith("reading-study:v1:"),
      ),
    );
    expect(keys.some((key) => key.includes(session.versionId))).toBeTruthy();
    await screenshot(page, "annotations-restored");
    await page.locator(".blank-jump").nth(1).click();
    await page.locator(".study-notes summary").click();
    await expect(
      page.getByRole("textbox", { name: "Ghi chú câu 104" }),
    ).toHaveValue("");
    await expect(page.locator(".study-notes li")).toHaveCount(0);
    await page
      .getByRole("textbox", { name: "Ghi chú câu 104" })
      .fill("DEMO independent second question");
    await page.locator(".blank-jump").first().click();
    await page.locator(".study-notes summary").click();
    await expect(
      page.getByRole("textbox", { name: "Ghi chú câu 103" }),
    ).toHaveValue("DEMO CR10 note " + run);
    await expect(page.locator(".study-notes li")).toHaveCount(2);
    await expect
      .poll(() =>
        page.evaluate(() => CSS.highlights.get("study-highlight")?.size),
      )
      .toBe(1);
    await page.reload();
    await page.locator(".blank-jump").nth(1).click();
    await page.locator(".study-notes summary").click();
    await expect(
      page.getByRole("textbox", { name: "Ghi chú câu 104" }),
    ).toHaveValue("DEMO independent second question");
    await page.goto("/dashboard/saved-questions");
    await expect(
      page.getByRole("heading", {
        name: "Ghi chú & câu hỏi trên thiết bị",
        exact: true,
      }),
    ).toBeVisible();
    const saved = page
      .locator(".study-notebook article")
      .filter({ hasText: "DEMO CR10 note " + run });
    await expect(saved).toHaveCount(1);
    await expect(saved.locator("blockquote")).toHaveCount(2);
    await expect(
      saved.getByRole("link", { name: "Mở vị trí đã lưu" }),
    ).toHaveAttribute("href", `/exam/${session.id}?position=1`);
    await screenshot(page, "saved-notebook-native");
    await saved.getByRole("link", { name: "Mở vị trí đã lưu" }).click();
    await expect(page).toHaveURL(
      new RegExp("/exam/" + session.id + "\\?position=1$"),
    );
    await expect(question(page, 1)).toHaveAttribute("data-active", "true");
  });

  test("radio keyboard changes answer and active cursor; fullscreen and focus controls work", async ({
    page,
    request,
  }) => {
    await open(page, await start(request, [6]));
    const radio = question(page, 2).getByRole("radio").first();
    await radio.focus();
    await page.keyboard.press("Space");
    await expect(radio).toBeChecked();
    await expect(question(page, 2)).toHaveAttribute("data-active", "true");
    await radio.press("ArrowRight");
    await expect(question(page, 2).getByRole("radio").nth(1)).toBeChecked();
    await page
      .getByRole("button", { name: "Toàn màn hình", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Thoát toàn màn hình", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Thoát toàn màn hình", exact: true })
      .click();
    await page.getByRole("button", { name: "Tập trung", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Tập trung", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("Part 7 groups retain every passage and allow group checks", async ({
    page,
    request,
  }) => {
    const session = await start(request, [7]);
    await open(page, session);
    for (const [position, count] of [
      [1, 1],
      [3, 2],
      [5, 3],
    ]) {
      if (position > 1) {
        await page
          .getByRole("button", { name: "Câu cuối", exact: true })
          .click();
        if (position === 3)
          for (let step = 0; step < 3; step++)
            await page
              .getByRole("button", { name: "← Câu trước", exact: true })
              .click();
      }
      await expect(page.locator(".reading-paper")).toHaveCount(count);
      await expect(page.locator(".group-question")).toHaveCount(2);
      await expect(page.locator("[data-evidence-question]")).toHaveCount(0);
      const visible = page.locator(".group-question");
      for (let index = 0; index < 2; index++)
        await visible.nth(index).getByRole("radio").first().check();
      await page
        .getByRole("button", { name: "Kiểm tra nhóm (2)", exact: true })
        .click();
      await expect(page.locator(".practice-feedback")).toHaveCount(2);
      await screenshot(page, `part7-${count}-passages`);
      if (count === 3) {
        const first = page.getByRole("img", { name: "Dẫn chứng câu 111" });
        const second = page.getByRole("img", { name: "Dẫn chứng câu 112" });
        await expect(first).toBeVisible();
        await expect(second).toBeVisible();
        await expect(first).toHaveAttribute("data-evidence-color", "0");
        await expect(second).toHaveAttribute("data-evidence-color", "1");
        await expect(first.locator("..")).toHaveCSS(
          "background-image",
          /^linear-gradient/,
        );
        await expect(first).not.toHaveCSS(
          "background-color",
          await second.evaluate((element) => getComputedStyle(element).backgroundColor),
        );
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ colorScheme: "dark" });
        await expect(first).toBeVisible();
        await expect(second).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      }
    }
  });

  test("Mock hides feedback; submission opens result, grouped review, retry and completed catalog filter", async ({
    page,
    request,
  }) => {
    const catalogPath = "/reading?q=" + encodeURIComponent(fixture.title);
    await page.goto(catalogPath);
    const card = page.locator(".test-card").filter({ hasText: fixture.title });
    const practice = card.getByRole("link", { name: /^Luyện tập/ });
    const mock = card.getByRole("link", { name: /^Thi thử/ });
    await expect(card.getByRole("link")).toHaveCount(2);
    const viewport = page.viewportSize()!;
    for (const width of [1366, 390]) {
      await page.setViewportSize({ width, height: 844 });
      const practiceBox = (await practice.boundingBox())!;
      const mockBox = (await mock.boundingBox())!;
      expect(practiceBox.y).toBeCloseTo(mockBox.y, 0);
      expect(practiceBox.width).toBeCloseTo(mockBox.width, 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
    await page.setViewportSize(viewport);
    await practice.click();
    await expect(page.getByRole("heading", { name: "Luyện tập", exact: true })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /^Part 7/ })).toBeChecked();

    const session = await start(request, [5, 6, 7], true);
    await page.goto(catalogPath);
    await expect(card.getByText("Đang làm", { exact: true })).toBeVisible();
    await practice.click();
    const resume = page.getByRole("link", { name: "Tiếp tục làm bài", exact: true });
    await expect(resume).toHaveCount(0);
    await page.goto(catalogPath);
    await mock.click();
    await expect(page.getByRole("heading", { name: "Thi thử", exact: true })).toBeVisible();
    await expect(page.getByLabel("Bộ câu hỏi Mini Reading")).toBeVisible();
    await expect(resume).toHaveAttribute("href", "/exam/" + session.id);
    await resume.click();
    await expect(question(page, 1).getByRole("radio").first()).toBeEnabled();
    await expect(page.getByLabel("Hiện đáp án ngay sau khi chọn")).toHaveCount(
      0,
    );
    await expect(page.getByRole("button", { name: /^Kiểm tra/ })).toHaveCount(
      0,
    );
    await question(page, 1).getByRole("radio").first().check();
    await expect(
      page.locator(
        '.practice-feedback,[data-score="correct"],[data-score="incorrect"]',
      ),
    ).toHaveCount(0);
    const denied = await request.post(
      `/api/v1/exam-sessions/${session.id}/check-answer`,
      {
        headers: await headers(request),
        data: {
          writerId: randomUUID(),
          baseRevision: 0,
          position: 1,
          option: 1,
        },
      },
    );
    expect(denied.status()).toBe(403);
    await page.getByRole("button", { name: "Câu cuối", exact: true }).click();
    await expect(page.locator(".group-question")).toHaveCount(2);
    await question(page, 11).getByRole("radio").first().check();
    await question(page, 12).getByRole("radio").nth(1).check();
    await expect(
      page.locator(
        ".practice-feedback,[data-score=correct],[data-score=incorrect]",
      ),
    ).toHaveCount(0);
    await submit(page);
    await expect(page.locator(".result-stats dd")).toHaveText(["1/12", "2", "9", "8,3%"]);
    expect(await (await request.get("/api/v1/results/" + session.id)).json())
      .toMatchObject({ counts: { correct: 1, incorrect: 2, unanswered: 9 } });
    await expect(
      page.getByRole("heading", { name: "Kết quả theo Part" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Làm lại", exact: true }),
    ).toBeVisible();
    await screenshot(page, "mock-result");
    const review = page
      .getByRole("button", { name: "Xem lại bài thi" })
      .first();
    await expect(review).toBeVisible();
    await review.click();
    await expect(page).toHaveURL(/\/review/);
    await expect(
      page.getByRole("button", { name: "Luyện lại câu sai", exact: true }),
    ).toBeVisible();
    await page.getByLabel("Part", { exact: true }).selectOption("6");
    await expect(page.locator(".group-question")).toHaveCount(4);
    expect(
      await page
        .locator(".group-question h2")
        .evaluateAll((items) => new Set(items.map((item) => item.id)).size),
    ).toBe(4);
    await page.locator(".blank-jump").nth(2).click();
    await expect(
      page.locator('.group-question[data-active="true"]'),
    ).toContainText("Câu 105");
    await page.getByLabel("Hiện cả nhóm câu").uncheck();
    await expect(page.locator(".group-question")).toHaveCount(1);
    await page.getByLabel("Hiện cả nhóm câu").check();
    await page.getByLabel("Part", { exact: true }).selectOption("7");
    await page
      .getByLabel("Trạng thái", { exact: true })
      .selectOption("incorrect");
    await expect(page.locator(".group-question")).toHaveCount(1);
    await expect(page.locator(".group-question")).toContainText("Câu 112");
    await expect(page.locator(".reading-paper")).toHaveCount(3);
    await screenshot(page, "grouped-review");
    const evidence = page.getByRole("img", { name: "Dẫn chứng câu 112" });
    await expect(evidence).toHaveAttribute("data-evidence-color", "1");
    await expect(page.getByRole("img", { name: "Dẫn chứng câu 111" })).toHaveCount(0);
    await page.getByRole("button", { name: /^Dẫn chứng/ }).click();
    const focusedMark = page.locator("mark[data-evidence]:focus");
    await expect(focusedMark.getByRole("img", { name: "Dẫn chứng câu 112" })).toBeVisible();
    const mark = page.locator("mark[data-evidence]").filter({ has: evidence });
    const quote = (await mark.textContent())!;
    const notes = page.locator(".study-notes");
    await notes.locator("summary").click();
    await selectText(mark, quote);
    await notes.getByRole("button", { name: "Tô sáng", exact: true }).click();
    await expect(notes.locator("li")).toContainText(quote.trim());
    await page
      .getByRole("button", { name: "Luyện lại câu sai", exact: true })
      .click();
    await expect(page).toHaveURL(/\/exam\//);
    const retryId = page.url().split("/").at(-1)!;
    expect(retryId).not.toBe(session.id);
    const retry = (await (
      await request.get("/api/v1/exam-sessions/" + retryId)
    ).json()) as Session;
    expect(retry.mode).toBe("wrong_retry");
    expect(retry.versionId).toBe(session.versionId);
    expect(retry.manifest).toHaveLength(2);
    await page.goto("/reading?status=completed");
    await screenshot(page, "catalog-completed");
    await expect(
      page.getByText(fixture.title, { exact: true }).first(),
    ).toBeVisible();
  });

  test("a transient check failure can be retried and records exactly one immutable check", async ({
    page,
    request,
  }) => {
    const session = await start(request, [5]);
    await open(page, session);
    let interrupted = false;
    await page.route("**/check-answer", async (route) => {
      if (!interrupted) {
        interrupted = true;
        await route.abort("failed");
      } else await route.continue();
    });
    const q = question(page, 1);
    await q.getByRole("radio").nth(1).check();
    await q.getByRole("button", { name: "Kiểm tra", exact: true }).click();
    await expect(q.getByRole("alert")).toBeVisible();
    await expect(q.getByRole("radio").nth(1)).toBeEnabled();
    await q.getByRole("button", { name: "Kiểm tra", exact: true }).click();
    await expect(q.locator(".practice-feedback")).toBeVisible();
    await expect(q.getByRole("radio").nth(1)).toBeDisabled();
    await page.reload();
    await expect(page.locator(".practice-feedback")).toHaveCount(1);
    const current = (await (
      await request.get("/api/v1/exam-sessions/" + session.id)
    ).json()) as Session;
    expect(current.checked).toHaveLength(1);
    expect(current.checked![0]).toMatchObject({
      position: 1,
      selectedOption: 2,
      firstAttemptCorrect: true,
    });
  });

  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`Part 6 ${viewport.width}px ${colorScheme}: no overflow or page errors`, async ({
        page,
        request,
      }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await open(page, await start(request, [6, 7]));
        await expect(page.locator(".group-question")).toHaveCount(4);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(viewport.width);
        if (viewport.width >= 768)
          expect(
            await page.evaluate(
              () =>
                document.documentElement.scrollHeight -
                Math.ceil(document.body.getBoundingClientRect().height),
            ),
          ).toBeLessThanOrEqual(2);
        await screenshot(page, `part6-${viewport.width}-${colorScheme}`);
        await visualRegression(page, `part6-${viewport.width}-${colorScheme}`);
        if (viewport.width === 390) {
          await page
            .locator("#exam-question")
            .evaluate((element) => element.scrollIntoView({ block: "start" }));
          await expect(
            page.locator(".group-question h2").first(),
          ).toBeInViewport({ ratio: 1 });
          await expect(
            page.locator(".group-question").first().getByRole("radio").first(),
          ).toBeInViewport({ ratio: 1 });
          await visualRegression(
            page,
            `part6-390-${colorScheme}-questions`,
            true,
          );
        }
        await page
          .getByRole("button", { name: "Câu cuối", exact: true })
          .click();
        await expect(page.locator(".reading-paper")).toHaveCount(3);
        await expect(page.locator(".group-question")).toHaveCount(2);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(viewport.width);
        await visualRegression(page, `part7-${viewport.width}-${colorScheme}`);
        if (viewport.width === 390) {
          await page
            .locator("#exam-question")
            .evaluate((element) => element.scrollIntoView({ block: "start" }));
          await expect(
            page.locator(".group-question h2").first(),
          ).toBeInViewport({ ratio: 1 });
          await expect(
            page.locator(".group-question").first().getByRole("radio").first(),
          ).toBeInViewport({ ratio: 1 });
          await visualRegression(
            page,
            `part7-390-${colorScheme}-questions`,
            true,
          );
        }
        await screenshot(page, `part7-${viewport.width}-${colorScheme}`);
        expect(errors).toEqual([]);
      });
    }
  }
});
