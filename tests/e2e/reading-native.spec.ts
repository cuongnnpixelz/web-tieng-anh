import { expect, test, type Page } from "@playwright/test";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { Client, type QueryResultRow } from "pg";
import {
  stageImport,
  saveDraft,
  validateVersion,
  publishVersion,
} from "../../src/features/imports/content-service";
import {
  canonicalJson,
  type Query,
} from "../../src/features/imports/content-write";
import { validateContent } from "../../src/features/imports/content-validation";
import type { ContentPackage } from "../../src/features/imports/content-contract";
import type { Session } from "../../src/features/reading/contract";

const artifacts = "artifacts/13R/screenshots";
const withheld =
  /correctOption|answer_keys|translationVi|evidence_refs|The clause uses a comparative followed by than\./;
const fullLink = /^Chọn đề DEMO . Full Reading structure fixture$/;
const newTitle = "DEMO — Workshop schedule";
const gradingArtifacts = "artifacts/13R/screenshots";

async function gradingSnapshot(page: Page, name: string) {
  if (process.env.E2E_GRADING_NO_ARTIFACTS === "1") return;
  await mkdir(gradingArtifacts, { recursive: true });
  await page.screenshot({
    path: gradingArtifacts + "/" + name + ".png",
    animations: "disabled",
  });
}

async function snapshot(page: Page, file: string) {
  if (process.env.E2E_READING_NO_ARTIFACTS === "1") return;
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({
    path: artifacts + "/" + file + ".png",
    animations: "disabled",
  });
}
const reviewTitle = "DEMO — Chữa bài Part 5–7";

async function publishDemo(review = false, full = false) {
  const addr = new URL(process.env.READING_07R_OWNER_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(addr.hostname))
    throw new Error("Use a dedicated loopback database.");
  const db = new Client({ connectionString: addr.href });
  await db.connect();
  try {
    const data = JSON.parse(
      await readFile(
        full
          ? "tests/fixtures/reading-full-demo.json"
          : "templates/reading-import-example.json",
        "utf8",
      ),
    ) as ContentPackage;
    if (!full) {
      data.test.title = review ? reviewTitle : newTitle;
      data.test.slug = review ? "demo-10r-reading-review" : "demo-07r-workshop";
      data.questions[1].translationVi = "Một nhân viên sẽ đón khách mới ở cửa chính.";
      const schedule = data.passages.find(
        (passage) => passage.id === "p71single",
      )!;
      const table = schedule.blocks[0];
      if (table.kind !== "table") throw new Error("Expected schedule table.");
      table.headers.push(
        "Workshop venue",
        "Check-in location",
        "Equipment",
        "Registration",
      );
      table.rows = [
        [
          "Bookbinding",
          "10:30",
          "Reading Room A",
          "North entrance desk",
          "Paper and thread",
          "Open",
        ],
        [
          "Catalog tour",
          "14:00",
          "Archive Studio",
          "West stair reception",
          "Library pass",
          "Open",
        ],
      ];
      if (review) {
        const partSix = data.passages.find((item) => item.id === "p6")!;
        partSix.translationVi = [{
          kind: "text",
          id: "review-part6-vi",
          text: "Thư viện sẽ mở cửa trở lại vào thứ Hai.",
        }];
        const question = data.questions.at(-1)!;
        question.translationVi = "Các thành viên nên sử dụng lối vào nào?";
        question.vocabulary = [{ term: "entrance", meaningVi: "lối vào" }];
        question.evidence = question.evidence?.map((ref) => ({
          ...ref,
          confirmed: true,
        }));
        const passage = data.passages.find((item) => item.id === "p71")!;
        if (passage.blocks[0].kind !== "text")
          throw Error("Expected a text block");
        const route = "use the north entrance";
        const prefix = "📚 At Café Lumière, ";
        passage.blocks[0].text =
          prefix + route + " for the reopening ceremony.";
        passage.translationVi = [
          {
            kind: "text",
            id: "review-vi",
            text: "Hãy vào lối phía bắc của Café Lumière để dự lễ mở cửa trở lại.",
          },
        ];
        question.evidence?.push({
          passageId: passage.id,
          blockId: passage.blocks[0].id,
          start: Array.from(prefix).length,
          end: Array.from(prefix + route).length,
          confirmed: true,
        });
        question.options[0].translationVi = "Lối vào phía bắc";
      }
    }
    const existing = await db.query<{
      id: string;
      revision: number;
      payload: ContentPackage;
    }>(
      `SELECT v.id,v.revision,p.payload FROM reading.tests t JOIN reading.test_versions v ON v.test_id=t.id
       JOIN reading.content_packages p ON p.version_id=v.id WHERE t.slug=$1 AND v.status='published'`,
      [data.test.slug],
    );
    const current = existing.rows[0];
    if (current) {
      const comparison = { ...current.payload };
      delete comparison.version;
      const normalized = validateContent(data, new Map()).package;
      if (normalized && canonicalJson(normalized) === canonicalJson(comparison))
        return;
      data.version = {
        id: current.id,
        revision: current.revision,
        mode: "supersede",
      };
    }
    const bytes = Buffer.from(JSON.stringify(data));
    await db.query("BEGIN");
    await db.query("SET LOCAL ROLE reading_author");
    await db.query("SET LOCAL reading.personal_access = 'on'");
    const { rows: [actor] } = await db.query<{ id: string }>(
      "SELECT reading.initialize_personal_actor(NULL) AS id",
    );
    const query: Query = async <T>(sql: string, args?: unknown[]) =>
      db.query<T & QueryResultRow>(sql, args);
    try {
      const job = await stageImport(
        query,
        actor.id,
        "native-07r-" + createHash("sha256").update(bytes).digest("hex"),
        bytes,
        data,
        null,
      );
      const draft = await saveDraft(query, actor.id, job.id);
      if (draft.status === "draft")
        await validateVersion(query, actor.id, draft.id, draft.revision);
      if (draft.status !== "published")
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
    }
  } finally {
    await db.end();
  }
}

test.beforeAll(async () => {
  test.skip(
    process.env.E2E_LEARNING_NATIVE !== "1",
    "Requires the dedicated PostgreSQL environment.",
  );
  await publishDemo();
  await publishDemo(false, true);
});

async function captureModes(page: Page, name: string) {
  const directory = "artifacts/CR06.2";
  await mkdir(directory, { recursive: true });
  await page.screenshot({
    path: directory + "/" + name + ".png",
    animations: "disabled",
  });
}

test("CR-07 persists one mock generation and shows it after approval and replay", async ({ page }) => {
  test.skip(process.env.AI_EXPLANATION_MOCK !== "1", "Requires the local mock provider.");
  test.setTimeout(55000);
  const endpoint = "/api/v1/ai-explanations";
  const directory = "artifacts/CR07";
  await mkdir(directory, { recursive: true });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/reading");
  const start = async () => {
    await page.getByRole("link", { name: "Chọn đề " + newTitle }).click();
    await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
    await expect(page.locator(".practice-feedback")).toContainText("Lời giải");
    await expect(page.getByRole("button", { name: "Giải thích bằng AI" })).toHaveCount(0);
    await page.getByRole("button", { name: "Câu tiếp →" }).click();
    await page.getByRole("radio").first().check();
    await expect(page.getByRole("button", { name: "Giải thích bằng AI" })).toHaveCount(0);
    const id = new URL(page.url()).pathname.split("/").at(-1);
    expect((await page.request.get(endpoint + "?scope=practice&id=" + id + "&position=2")).status()).toBe(404);
    await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
    await expect(page.locator(".practice-feedback")).toContainText("Chính xác");
    return id;
  };
  const id = await start();
  const examPath = new URL(page.url()).pathname;
  const session = await (await page.request.get("/api/v1/exam-sessions/" + id)).json() as Session;
  const item = session.manifest[1];
  await expect(page.getByText("Lời giải đang chờ duyệt trong Studio.")).toBeVisible();
  await page.screenshot({ path: directory + "/practice-before.png" });
  const csrf = await (await page.request.get("/api/v1/exam-sessions/csrf")).json();
  const headers = { origin: new URL(page.url()).origin, "x-csrf-token": csrf.csrfToken };
  const generate = (position: number) => page.request.post(endpoint, {
    headers, data: { scope: "practice", action: "generate", id, position },
  });
  expect(await (await generate(1)).json()).toMatchObject({ status: "official" });
  const results = await Promise.all([generate(2), generate(2)]);
  for (const result of results)
    expect(["running", "pending_review"]).toContain((await result.json()).status);
  await page.reload();
  await expect(page.getByText("Lời giải đang chờ duyệt trong Studio.")).toBeVisible();

  await page.goto("/admin/ai-explanations");
  await page.getByRole("combobox", { name: "Đề", exact: true }).selectOption(session.versionId, { timeout: 5000 });
  await page.getByRole("combobox", { name: "Câu", exact: true }).selectOption(item.questionId, { timeout: 5000 });
  await expect(page.getByRole("heading", { name: "Xem trước" })).toBeVisible();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ path: directory + "/studio-dark.png", fullPage: true });
  await page.getByRole("button", { name: "Duyệt lời giải" }).click();
  await expect(page.getByText("Đã duyệt lời giải.")).toBeVisible();
  await page.getByRole("combobox", { name: "Part", exact: true }).selectOption("5");
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Tạo hàng đợi" }).click();
  await page.getByRole("button", { name: "Chạy hoặc tiếp tục" }).click();
  await expect(page.getByText("1/1 câu", { exact: false })).toBeVisible();
  await page.goto(examPath);
  await expect(page.getByRole("heading", { name: "Lời giải AI", exact: true })).toBeVisible();
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByText("Lời giải mô phỏng để kiểm thử quy trình.", { exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: directory + "/practice-approved.png" });
  await page.goto("/reading");
  await page.getByRole("link", { name: fullLink }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await page.waitForURL("**/exam/**");
  const mockId = new URL(page.url()).pathname.split("/").at(-1);
  await expect(page.getByRole("button", { name: "Giải thích bằng AI" })).toHaveCount(0);
  expect((await page.request.get(endpoint + "?scope=result&id=" + mockId + "&position=1")).status()).toBe(404);
  await page.goto("/reading");
  await start();
  await expect(page.getByRole("heading", { name: "Lời giải AI", exact: true })).toBeVisible();
  const studio = await (await page.request.get(endpoint + "?scope=studio")).json();
  expect(studio.usage.find((row: { period: string; provider: string }) => row.period === "day" && row.provider === "mock"))
    .toMatchObject({ misses: 1, failures: 0 });
});

test("CR-07 keeps Practice usable when an AI request reports quota", async ({ page }) => {
  test.skip(process.env.AI_EXPLANATION_MOCK !== "1", "Requires the local mock setup.");
  await page.goto("/reading");
  await page.getByRole("link", { name: "Chọn đề " + newTitle }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await page.getByRole("button", { name: "Đến Part 6" }).click();
  await page.getByRole("radio").first().check();
  await page.route("**/api/v1/ai-explanations", (route) => route.fulfill({
    status: 429,
    json: { code: "QUOTA", message: "Provider đã báo hết hạn mức." },
  }), { times: 1 });
  await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
  await expect(page.getByText("Provider đã báo hết hạn mức.")).toBeVisible();
  await page.getByRole("button", { name: "Câu tiếp →" }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận nộp bài", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kết quả theo Part" })).toBeVisible();
});

test("CR-06.2 Practice checks Parts 5–7 and recovers feedback after navigation or a lost response", async ({
  page,
}) => {
  await publishDemo(true);
  const demo = JSON.parse(
    await readFile("templates/reading-import-example.json", "utf8"),
  ) as ContentPackage;
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/reading");
  await page.getByRole("link", { name: "Chọn đề " + reviewTitle }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  const options = page.locator(".exam-option");
  const check = page.getByRole("button", { name: "Kiểm tra", exact: true });
  const next = page.getByRole("button", { name: "Câu tiếp →" });
  const feedback = page.locator(".practice-feedback");

  await expect(check).toBeDisabled();
  await options
    .nth(demo.questions[0].correctOption - 1)
    .getByRole("radio")
    .check();
  await expect(feedback).toHaveCount(0);
  await expect(page.locator(".exam-option[data-score]")).toHaveCount(0);
  await captureModes(page, "practice-before-check");
  await check.click();
  await expect(feedback).toContainText("Chính xác!");
  await expect(
    page.locator(".exam-option[data-score=correct] svg"),
  ).toBeVisible();
  await expect(page.getByRole("radio").first()).toBeDisabled();
  await captureModes(page, "practice-correct-light");

  await next.click();
  await expect(
    page.getByRole("heading", { name: "Câu 2", exact: true }),
  ).toBeVisible();
  const wrong = demo.questions[1].correctOption % 4;
  await options.nth(wrong).getByRole("radio").check();
  await page.route(
    "**/check-answer",
    async (route) => {
      const accepted = await route.fetch();
      expect(accepted.ok()).toBeTruthy();
      await route.abort("failed");
    },
    { times: 1 },
  );
  await check.click();
  await expect(feedback).toContainText("Chưa đúng");
  await expect(options.nth(wrong)).toHaveAttribute("data-score", "incorrect");
  await expect(
    page.locator(".exam-option[data-score=incorrect] svg"),
  ).toBeVisible();
  await expect(page.locator(".exam-option:not([data-score])")).toHaveCount(2);
  await expect(feedback).toContainText("Chưa có lời giải");
  await expect(feedback).toContainText(
    "Một nhân viên sẽ đón khách mới ở cửa chính.",
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByRole("button", { name: "Danh sách câu", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Danh sách câu" }).locator(".navigator-item[aria-current]"),
  ).toHaveCSS("color", "rgb(248, 113, 113)");
  await page.keyboard.press("Escape");
  await captureModes(page, "practice-incorrect-dark");

  await page.getByRole("button", { name: "← Câu trước" }).click();
  await expect(feedback).toContainText("Chính xác!");
  const sessionUrl =
    "/api/v1/exam-sessions/" + new URL(page.url()).pathname.split("/").at(-1);
  await expect
    .poll(
      async () =>
        (await (await page.request.get(sessionUrl)).json()).cursorPosition,
    )
    .toBe(1);
  await page.reload();
  await expect(feedback).toContainText("Chính xác!");
  await next.click();
  await expect(feedback).toContainText("Chưa đúng");

  for (const question of demo.questions.slice(2)) {
    await next.click();
    await expect(
      page.getByRole("heading", {
        name: "Câu " + question.ordinal,
        exact: true,
      }),
    ).toBeVisible();
    if (question.part === 6)
      await expect(
        page.getByText("Bản dịch đoạn văn", { exact: true }),
      ).toHaveCount(0);
    await options
      .nth(question.correctOption - 1)
      .getByRole("radio")
      .check();
    await expect(feedback).toHaveCount(0);
    await check.click();
    await expect(feedback).toContainText("Chính xác!");
    if (question.part === 6)
      await expect(
        page.locator(".blank-marker[data-active=true]"),
      ).toContainText("A.");
    if (question.ordinal === 6) {
      await page.getByText("Bản dịch đoạn văn", { exact: true }).click();
      await expect(
        page.locator("details.review-translation[open] .structured-content"),
      ).toBeVisible();
      await expect(
        page.locator("details.review-translation[open]"),
      ).toContainText("Thư viện sẽ mở cửa trở lại vào thứ Hai.");
      await captureModes(page, "practice-part6-dark");
    }
  }
  await expect(
    page
      .locator("#exam-passages mark")
      .filter({ hasText: "use the north entrance" }),
  ).toBeVisible();
  await expect(
    page
      .locator("#exam-passages article")
      .filter({ has: page.getByRole("heading", { name: "Schedule", exact: true }) })
      .locator("mark"),
  ).toHaveCount(0);
  await feedback
    .getByRole("button", { name: /Xem dẫn chứng/ })
    .last()
    .click();
  await expect(page.locator("#exam-passages mark:focus")).toBeVisible();
  await page.reload();
  await expect(feedback).toContainText("Chính xác!");
  await page.getByText("Bản dịch đoạn văn", { exact: true }).click();
  await page.emulateMedia({ colorScheme: "light" });
  await captureModes(page, "practice-part7-light");
});

for (const mode of ["full", "mini"] as const) {
  test(
    "CR-06.2 Mock " +
      mode +
      " keeps feedback out of the exam and opens Review after submission",
    async ({ page }) => {
      await page.setViewportSize({ width: 1366, height: 900 });
      await page.emulateMedia({
        colorScheme: mode === "mini" ? "dark" : "light",
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      const examDocuments: string[] = [];
      const examPayloads: Promise<string>[] = [];
      cdp.on("Network.responseReceived", ({ response }) => {
        if (new URL(response.url).pathname.startsWith("/exam/"))
          examDocuments.push(response.url);
      });
      page.on("response", (response) => {
        const { pathname } = new URL(response.url());
        if (
          response.ok() &&
          (pathname.startsWith("/exam/") ||
            pathname.startsWith("/api/v1/exam-sessions"))
        )
          examPayloads.push(response.text().catch(() => ""));
      });
      await page.goto("/reading");
      await page
        .getByRole("link", {
          name: mode === "mini" ? "Chọn đề " + newTitle : fullLink,
        })
        .click();
      if (mode === "mini")
        await page.getByRole("tab", { name: /Mini/ }).click();
      await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
      const radios = page.getByRole("radio");
      await radios.nth(0).check();
      await radios.nth(1).check();
      await expect(radios.nth(1)).toBeChecked();
      await expect(
        page.getByRole("button", { name: "Kiểm tra", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.locator(".exam-option[data-score], .practice-feedback"),
      ).toHaveCount(0);
      await expect(page.locator(".exam-option").nth(1)).toHaveCSS(
        "border-top-color",
        mode === "mini" ? "rgb(135, 214, 164)" : "rgb(23, 99, 61)",
      );
      await expect(radios.nth(1)).toHaveCSS(
        "accent-color",
        mode === "mini" ? "rgb(135, 214, 164)" : "rgb(23, 99, 61)",
      );
      await page.getByRole("button", { name: "Danh sách câu", exact: true }).click();
      await expect(
        page.getByRole("dialog", { name: "Danh sách câu" }).locator(".navigator-item[aria-current]"),
      ).toHaveCSS(
        "color",
        mode === "mini" ? "rgb(135, 214, 164)" : "rgb(23, 99, 61)",
      );
      await page.keyboard.press("Escape");
      const examPath = new URL(page.url()).pathname;
      const id = examPath.split("/").at(-1);
      const session = "/api/v1/exam-sessions/" + id;
      const result = "/api/v1/results/" + id;
      for (const url of [
        examPath,
        session,
        session + "/content?position=1",
        session + "/submission",
      ]) {
        const response = await page.request.get(url);
        expect(response.ok()).toBeTruthy();
        expect(await response.text()).not.toMatch(withheld);
      }
      expect(
        (await page.request.get(result + "/review?position=1")).status(),
      ).toBe(404);
      await page.reload();
      await expect(radios.nth(1)).toBeChecked();
      expect(examDocuments).toEqual(
        expect.arrayContaining([expect.stringContaining(examPath)]),
      );
      const payloads = await Promise.all(examPayloads);
      expect(payloads.some((body) => body.includes("manifest"))).toBeTruthy();
      for (const body of payloads) expect(body).not.toMatch(withheld);
      await captureModes(page, "mock-" + mode + "-during");
      await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
      await page
        .getByRole("button", { name: "Xác nhận nộp bài", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Kết quả theo Part" }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Chữa toàn bộ đề" }).click();
      await expect(
        page.getByText("Đáp án đúng", { exact: true }),
      ).toBeVisible();
      const review = await page.request.get(result + "/review?position=1");
      expect(review.ok()).toBeTruthy();
      expect(await review.text()).toContain("correctOption");
      await captureModes(page, "mock-" + mode + "-review");
      await cdp.detach();
    },
  );
}

test("08R restores IndexedDB changes, fences tabs and queues exactly one deadline handoff", async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(90000);
  const writes = new Map<string, number>();
  const payloadBytes: number[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    const request = response.request();
    if (
      request.method() === "PUT" &&
      request.url().endsWith("/answers/batch")
    ) {
      const key = request.headers()["idempotency-key"];
      writes.set(key, (writes.get(key) ?? 0) + 1);
      payloadBytes.push(request.postDataBuffer()?.byteLength ?? 0);
    }
  });
  await page.goto("/reading?kind=full_reading");
  await page.getByRole("link", { name: fullLink }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(page.getByRole("radio").first()).toBeEnabled();
  const url = page.url();
  const id = url.split("/").at(-1)!;
  const endpoint = "/api/v1/exam-sessions/" + id;
  const read = async () =>
    (await (await page.request.get(endpoint)).json()) as Session;
  const initial = await read();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const heap = async () =>
    (await cdp.send("Performance.getMetrics")).metrics.find(
      (metric) => metric.name === "JSHeapUsedSize",
    )?.value;
  const heapBefore = await heap();
  expect(Date.parse(initial.deadlineAt!) - Date.parse(initial.startedAt)).toBe(
    75 * 60000,
  );

  const trace = await page.evaluate(
    async ({ actorId, sessionId }) => {
      const durations: number[] = [];
      const channels: Promise<number>[] = [];
      function until(check: () => boolean) {
        return new Promise<void>((resolve, reject) => {
          const start = performance.now();
          const step = () => {
            if (check()) resolve();
            else if (performance.now() - start > 3000)
              reject(new Error("Exam view did not update."));
            else requestAnimationFrame(step);
          };
          step();
        });
      }
      const open = indexedDB.open("reading-session-drafts", 1);
      const db: IDBDatabase = await new Promise((resolve, reject) => {
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      for (let position = 1; position <= 10; position++) {
        await until(
          () =>
            document.querySelector("#question-heading")?.textContent ===
            "Câu " + position,
        );
        const target = document.querySelector<HTMLInputElement>(
          ".exam-options input",
        )!;
        const start = performance.now();
        target.click();
        await until(
          () =>
            target.closest("label")?.getAttribute("data-selected") === "true",
        );
        durations.push(performance.now() - start);
        channels.push(
          (async () => {
            for (let frame = 0; frame < 120; frame++) {
              const saved = await new Promise<
                | {
                    baseline: Record<number, number>;
                    pending: {
                      changes: { position: number; option?: number }[];
                    };
                    flight?: {
                      patch: {
                        changes: { position: number; option?: number }[];
                      };
                    };
                  }
                | undefined
              >((resolve, reject) => {
                const request = db
                  .transaction("drafts")
                  .objectStore("drafts")
                  .get(actorId + "/" + sessionId);
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
              });
              if (
                saved?.baseline[position] === 1 ||
                saved?.pending.changes.some(
                  (item) => item.position === position && item.option === 1,
                ) ||
                saved?.flight?.patch.changes.some(
                  (item) => item.position === position && item.option === 1,
                )
              )
                return performance.now() - start;
              await new Promise(requestAnimationFrame);
            }
            throw new Error("IndexedDB did not persist the answer.");
          })(),
        );
        if (position === 1 || position === 3)
          document.querySelector<HTMLButtonElement>(".flag-button")!.click();
        if (position < 10)
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "]" }));
      }
      const persistence = await Promise.all(channels);
      db.close();
      return { selection: durations, persistence };
    },
    { actorId: initial.actorId, sessionId: id },
  );
  await expect
    .poll(async () => Object.keys((await read()).answers).length)
    .toBe(10);
  expect((await read()).flags).toEqual([1, 3]);
  expect(writes.size).toBeLessThanOrEqual(5);
  const firstBatches = writes.size;
  const firstRevision = (await read()).revision - initial.revision;
  const heapAfter = await heap();
  await cdp.detach();
  const beforeReload = (await read()).deadlineAt;
  const releaseWriter = Promise.withResolvers<void>();
  await page.route(
    "**/api/v1/exam-sessions/*/writer",
    async (route) => {
      await releaseWriter.promise;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Câu 10", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Đang đồng bộ phiên…", { exact: true }),
    ).toBeVisible();
    expect((await read()).deadlineAt).toBe(beforeReload);
    await page.getByRole("button", { name: "Đến Part 6" }).click();
    await expect(
      page.getByRole("heading", { name: "Câu 31", exact: true }),
    ).toBeVisible();
  } finally {
    releaseWriter.resolve();
  }
  await expect.poll(async () => (await read()).cursorPosition).toBe(31);
  await page.getByRole("button", { name: "Thoát", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Tiếp tục làm bài" }).first(),
  ).toBeVisible();
  const exactResume = page.locator('a[href="/exam/' + id + '"]');
  await expect(exactResume).toBeVisible();
  await exactResume.click();
  await expect(
    page.getByRole("heading", { name: "Câu 31", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("radio").first()).toBeEnabled();

  let failedOnce = false;
  await page.route("**/answers/batch", async (route) => {
    if (!failedOnce) {
      failedOnce = true;
      await route.fulfill({
        status: 503,
        json: { code: "READING_UNAVAILABLE", message: "Test outage" },
      });
    } else await route.continue();
  });
  await context.setOffline(true);
  await page.getByRole("radio").first().check();
  await expect(
    page.getByText("Mất kết nối · Đã lưu trên thiết bị"),
  ).toBeVisible();
  await context.setOffline(false);
  await expect
    .poll(async () => (await read()).answers[31], { timeout: 15000 })
    .toBe(1);
  expect(failedOnce).toBe(true);
  // The retry of the same logical write used the same Idempotency-Key.
  expect([...writes.values()].some((count) => count >= 2)).toBe(true);

  const second = await context.newPage();
  await second.goto(url);
  await expect(second.getByText("Tab khác đang giữ quyền ghi")).toBeVisible();
  await expect(second.getByRole("radio").first()).toBeDisabled();
  await second
    .getByRole("button", { name: "Chuyển quyền ghi sang tab này" })
    .click();
  await expect(second.getByRole("radio").first()).toBeEnabled();
  await expect(page.getByRole("radio").first()).toBeDisabled();
  await second.getByRole("radio").nth(1).check();
  await expect.poll(async () => (await read()).answers[31]).toBe(2);
  await second.close();
  await page.reload();
  await page
    .getByRole("button", { name: "Chuyển quyền ghi sang tab này" })
    .click();
  await expect(page.getByRole("radio").nth(1)).toBeChecked();

  const other = await browser.newContext();
  try {
    expect(
      (await other.request.get(new URL(endpoint, url).href)).status(),
    ).toBe(200);
  } finally {
    await other.close();
  }

  const db = new Client({
    connectionString: process.env.READING_07R_OWNER_URL,
  });
  await db.connect();
  try {
    await db.query(
      `UPDATE reading.exam_sessions SET started_at=statement_timestamp()-interval '74 minutes 35 seconds',
      active_segment_started_at=statement_timestamp()-interval '74 minutes 35 seconds',
      deadline_at=statement_timestamp()+interval '25 seconds' WHERE id=$1`,
      [id],
    );
    await page.clock.install();
    await page.reload();
    await expect(page.getByRole("radio").nth(2)).toBeEnabled();
    await context.setOffline(true);
    await page.getByRole("radio").nth(2).check();
    await expect(
      page.getByText("Mất kết nối · Đã lưu trên thiết bị"),
    ).toBeVisible();
    await page.clock.runFor(27000);
    await expect(
      page.getByText("Phiên đã khóa · Đã lưu trên thiết bị", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("radio").nth(2)).toBeDisabled();
    await db.query(
      `UPDATE reading.exam_sessions SET started_at=now()-interval '76 minutes',
      active_segment_started_at=now()-interval '76 minutes', deadline_at=now()-interval '1 minute' WHERE id=$1`,
      [id],
    );
    await context.setOffline(false);
    await expect(page).toHaveURL(/\/results\/[^?]+\?unsynced=1/);
    await expect(
      page.getByText(/thiết bị còn thay đổi chưa có xác nhận/),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Chữa toàn bộ đề" }),
    ).toBeVisible();
    await gradingSnapshot(page, "07-timeout-with-local-draft");
    expect((await read()).answers[31]).toBe(2);
    expect((await read()).submission).toMatchObject({
      state: "processed",
      cause: "deadline",
    });
    const count = await db.query(
      "SELECT 1 FROM reading.exam_submissions WHERE session_id=$1",
      [id],
    );
    expect(count.rowCount).toBe(1);
  } finally {
    await db.end();
  }
  const p95 = (items: number[]) =>
    items.sort((a, b) => a - b)[Math.ceil(items.length * 0.95) - 1];
  console.info("08R warm sequence", {
    selectionP95Ms: p95(trace.selection),
    indexedDbP95Ms: p95(trace.persistence),
    firstBatches,
    firstRevision,
    heapBefore,
    heapAfter,
    maxPayloadBytes: Math.max(...payloadBytes),
    batchKeys: writes.size,
    attempts: [...writes.values()].reduce((a, b) => a + b, 0),
  });
  expect(errors).toEqual([]);
});

test("08R holds an overlapping draft until the learner resolves a revision conflict", async ({
  page,
  context,
  browser,
}) => {
  await page.goto("/reading");
  await page.getByRole("link", { name: "Chọn đề " + newTitle }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(page.getByRole("radio").first()).toBeEnabled();
  const url = page.url();
  const id = url.split("/").at(-1);
  const endpoint = "/api/v1/exam-sessions/" + id;
  await context.setOffline(true);
  await page.getByRole("radio").first().check();
  await expect(
    page.getByText("Mất kết nối · Đã lưu trên thiết bị"),
  ).toBeVisible();
  // A separate Chromium context uses the same personal actor, with an
  // independent IndexedDB, as when a second device obtains the server lease.
  const device = await browser.newContext();
  try {
    const other = await device.newPage();
    await other.goto(url);
    await other
      .getByRole("button", { name: "Chuyển quyền ghi sang tab này" })
      .click();
    await other.getByRole("radio").nth(1).check();
    await expect
      .poll(
        async () =>
          ((await (await other.request.get(endpoint)).json()) as Session)
            .answers[1],
      )
      .toBe(2);
    await context.setOffline(false);
    await page
      .getByRole("button", { name: "Chuyển quyền ghi sang tab này" })
      .click();
    await expect(
      page.getByRole("button", { name: "Giữ thay đổi trên thiết bị" }),
    ).toBeVisible();
    await expect(page.getByRole("radio").first()).toBeDisabled();
    expect(
      ((await (await page.request.get(endpoint)).json()) as Session).answers[1],
    ).toBe(2);
    await page
      .getByRole("button", { name: "Giữ thay đổi trên thiết bị" })
      .click();
    await expect
      .poll(
        async () =>
          ((await (await page.request.get(endpoint)).json()) as Session)
            .answers[1],
      )
      .toBe(1);
  } finally {
    await device.close();
  }
});

test("08R untimed Practice pauses and resumes without creating a deadline", async ({
  page,
}) => {
  await page.goto("/reading");
  await page.getByRole("link", { name: "Chọn đề " + newTitle }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(page.getByLabel("Thời gian đã luyện")).toHaveText(/^\d+:\d\d$/);
  await expect(page.getByRole("radio").first()).toBeEnabled();
  const id = page.url().split("/").at(-1);
  const get = async () =>
    (await (
      await page.request.get("/api/v1/exam-sessions/" + id)
    ).json()) as Session;
  await page.getByRole("button", { name: "Tạm dừng", exact: true }).click();
  await expect.poll(async () => (await get()).status).toBe("paused");
  await expect(page.getByRole("radio").first()).toBeDisabled();
  const paused = await get();
  expect(paused.deadlineAt).toBeNull();
  await page.reload();
  expect((await get()).elapsedMs).toBe(paused.elapsedMs);
  await page.getByRole("button", { name: "Tiếp tục đồng hồ" }).click();
  await expect(page.getByRole("radio").first()).toBeEnabled();
  expect((await get()).status).toBe("in_progress");
  expect((await get()).deadlineAt).toBeNull();
});

test("newly Published content drives practice, supports five viewports and stays answer-safe", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const logs: string[] = [];
  const responseBodies: Promise<string>[] = [];
  page.on("pageerror", (error) => logs.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") logs.push(message.text());
  });
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (
      response.ok() &&
      (url.pathname.startsWith("/api/v1/exam-sessions/") ||
        url.pathname.startsWith("/exam/"))
    )
      responseBodies.push(response.text().catch(() => ""));
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Không gian học tập cá nhân" }),
  ).toBeVisible();
  await snapshot(page, "01-home-1366");
  await page.getByRole("link", { name: "Kho đề Reading", exact: true }).first().click();
  await expect(
    page.getByRole("heading", { name: "Kho đề Reading" }),
  ).toBeVisible();
  await snapshot(page, "02-library-1366");
  await page
    .getByRole("searchbox", { name: "Tìm đề" })
    .fill("Workshop schedule");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await page.getByRole("link", { name: "Chọn đề " + newTitle }).click();
  await expect(
    page.getByRole("tab", { name: "Luyện theo Part" }),
  ).toHaveAttribute("aria-selected", "true");
  await snapshot(page, "03-practice-config-1366");
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 1", exact: true }),
  ).toBeVisible();
  const sessionId = page.url().split("/").at(-1)!;
  await page.getByRole("radio").first().check();
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Đánh dấu", exact: true }).click();
  const questionList = page.getByRole("button", { name: "Danh sách câu", exact: true });
  await questionList.click();
  await expect(
    page.getByRole("button", { name: "Câu 1, đã chọn, đã đánh dấu" }),
  ).toHaveAttribute("aria-current", "step");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Đã lưu vào máy chủ")).toBeVisible();
  await snapshot(page, "04-part5-1366");
  await page.getByRole("button", { name: "Bỏ chọn đáp án" }).click();
  await questionList.click();
  await expect(
    page.getByRole("button", { name: "Câu 1, chưa trả lời, đã đánh dấu" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Đến Part 6" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 3", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Chỗ trống đang làm", { exact: true }),
  ).toHaveCount(1);
  await snapshot(page, "05-part6-1366");
  const panel = page.getByRole("region", { name: "Đoạn văn", exact: true });
  await panel.evaluate((element) => {
    element.scrollTop = 140;
  });
  const offset = await panel.evaluate((element) => element.scrollTop);
  await page.getByRole("button", { name: "Câu tiếp" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 4", exact: true }),
  ).toBeVisible();
  expect(await panel.evaluate((element) => element.scrollTop)).toBe(offset);
  await expect(
    page.getByLabel("Chỗ trống đang làm", { exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Đến Part 7" }).click();
  await expect(page.getByRole("table")).toBeVisible();
  await snapshot(page, "06-part7-single-table-1366");
  const passage = page.getByRole("region", { name: "Đoạn văn", exact: true });
  const sizeBefore = await passage.getByRole("cell").first().evaluate(
    (node) => Number.parseFloat(getComputedStyle(node).fontSize),
  );
  await page.getByLabel("Cỡ chữ khi làm bài").selectOption("large");
  expect(await passage.getByRole("cell").first().evaluate(
    (node) => Number.parseFloat(getComputedStyle(node).fontSize),
  )).toBeGreaterThan(sizeBefore);
  const widthBefore = (await passage.boundingBox())!.width;
  await page.getByRole("button", { name: "Đoạn văn rộng" }).click();
  expect((await passage.boundingBox())!.width).toBeGreaterThan(widthBefore);
  await page.getByRole("button", { name: "Tập trung", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "Danh sách câu" })).toBeHidden();
  await page.getByRole("button", { name: "Danh sách câu", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Danh sách câu" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Danh sách câu", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Tập trung", exact: true }).click();
  await page.getByRole("button", { name: "Đoạn văn rộng" }).click();
  await page.getByLabel("Cỡ chữ khi làm bài").selectOption("standard");
  await page.getByRole("button", { name: "Câu tiếp" }).click();
  await expect(page.getByRole("button", { name: "Văn bản 2" })).toBeVisible();
  await page.getByRole("button", { name: "Văn bản 2" }).click();
  await expect(
    page.getByRole("heading", { name: "Updated policy" }),
  ).toBeInViewport();
  await snapshot(page, "07-part7-double-1366");
  await page.getByRole("button", { name: "Câu tiếp" }).click();
  await expect(page.getByRole("button", { name: "Văn bản 3" })).toBeVisible();
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
    [768, 1024],
    [390, 844],
    [360, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(
      page.getByRole("heading", { name: "Câu 9", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.evaluate(() => scrollTo(0, 0));
    await snapshot(page, "08-part7-triple-" + width + "x" + height);
    await page.getByRole("button", { name: "Đến Part 5" }).click();
    await expect(
      page.getByRole("heading", { name: "Câu 1", exact: true }),
    ).toBeVisible();
    const option = await page.locator(".exam-option").first().boundingBox();
    expect(option?.height).toBeGreaterThanOrEqual(44);
    await page.getByRole("button", { name: "Đến Part 6" }).click();
    await expect(
      page.getByLabel("Chỗ trống đang làm", { exact: true }),
    ).toHaveCount(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "Đến Part 7" }).click();
    await expect(page.getByRole("table")).toBeVisible();
    if (width <= 390) {
      expect(
        await page
          .getByRole("region", { name: "Bảng trong đoạn văn" })
          .evaluate((table) => table.scrollWidth > table.clientWidth),
      ).toBe(true);
      await page.getByRole("button", { name: "Câu tiếp" }).click();
      await expect(
        page.getByRole("button", { name: "Văn bản 2" }),
      ).toBeVisible();
    }
    await page.getByRole("button", { name: "Câu cuối" }).click();
    await expect(
      page.getByRole("heading", { name: "Câu 9", exact: true }),
    ).toBeVisible();
  }
  const drawerButton = page.getByRole("button", {
    name: "Danh sách câu",
    exact: true,
  });
  await drawerButton.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await snapshot(page, "09-mobile-navigator-360");
  await page.keyboard.press("Escape");
  await expect(drawerButton).toBeFocused();
  await page.getByRole("button", { name: "Câu đầu" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 1", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Bỏ đánh dấu" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Nộp bài", exact: true }),
  ).toBeEnabled();
  await expect
    .poll(async () => {
      const state = await page.request.get(
        "/api/v1/exam-sessions/" + sessionId,
      );
      return ((await state.json()) as Session).cursorPosition;
    })
    .toBe(1);
  await page.reload();
  await expect(page.getByRole("button", { name: "Bỏ đánh dấu" })).toBeVisible();
  for (const body of await Promise.all(responseBodies))
    expect(body).not.toMatch(withheld);
  const storage = await page.evaluate(() =>
    JSON.stringify({ localStorage, sessionStorage }),
  );
  expect(storage).not.toMatch(withheld);
  const other = await browser.newContext();
  try {
    expect(
      (
        await other.request.get(
          new URL("/api/v1/exam-sessions/" + sessionId, page.url()).href,
        )
      ).status(),
    ).toBe(200);
    expect(
      (
        await other.request.get(
          new URL(
            "/api/v1/exam-sessions/" + sessionId + "/content?position=1",
            page.url(),
          ).href,
        )
      ).status(),
    ).toBe(200);
  } finally {
    await other.close();
  }
  expect(logs).toEqual([]);

  await page.goto("/reading");
  await page.getByRole("link", { name: "Chọn đề " + newTitle }).click();
  await page.getByRole("tab", { name: "Luyện theo Part" }).click();
  await page.getByRole("checkbox", { name: /^Part 5/ }).uncheck();
  await page.getByRole("checkbox", { name: /^Part 6/ }).uncheck();
  await page.getByLabel("Thời lượng").selectOption("15");
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 7", exact: true }),
  ).toBeVisible();
  expect(await page.getByText("Ngoài cấu hình").count()).toBeLessThanOrEqual(4);
  const timedId = page.url().split("/").at(-1)!;
  const timed = (await (
    await page.request.get("/api/v1/exam-sessions/" + timedId)
  ).json()) as Session;
  expect(timed.selectedParts).toEqual([7]);
  expect(timed.manifest).toHaveLength(3);
  expect(Date.parse(timed.deadlineAt!) - Date.parse(timed.startedAt)).toBe(
    900000,
  );
  expect(
    (
      await page.request.put("/api/v1/exam-sessions/" + timedId + "/answers", {
        data: { position: 1, option: 1 },
      })
    ).status(),
  ).toBe(403);
  await page.goto("/reading/" + timed.testId);
  await page.getByRole("tab", { name: "Mini Reading" }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 1", exact: true }),
  ).toBeVisible();
  const mini = (await (
    await page.request.get(
      "/api/v1/exam-sessions/" + page.url().split("/").at(-1),
    )
  ).json()) as Session;
  expect(mini.mode).toBe("mini_reading");
  expect(mini.manifest).toHaveLength(9);
});

test("Full Reading exposes 100 questions and measures warm interaction and payload budgets", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/reading?kind=full_reading&q=Full+Reading+structure+fixture");
  await page.getByRole("link", { name: fullLink }).click();
  await expect(page.getByRole("tab", { name: "Full Reading" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await snapshot(page, "10-full-config-1366");
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 1", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Danh sách câu", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Danh sách câu" }).locator(".navigator-item")).toHaveCount(100);
  await page.keyboard.press("Escape");
  const sessionId = page.url().split("/").at(-1)!;
  await expect(page.getByLabel("Thời gian còn lại")).toHaveText(
    /^\d{1,3}:\d\d$/,
  );
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 100,
    downloadThroughput: 1250000,
    uploadThroughput: 250000,
    connectionType: "wifi",
  });
  const start = Date.now();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Câu 1", exact: true }),
  ).toBeVisible();
  const coldQuestionMs = Date.now() - start;
  const scripts = await page.evaluate(() => [
    ...new Set(
      performance
        .getEntriesByType("resource")
        .filter(
          (entry) =>
            new URL(entry.name).pathname.startsWith("/_next/static/") &&
            new URL(entry.name).pathname.endsWith(".js"),
        )
        .map((entry) => entry.name),
    ),
  ]);
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
  await cdp.detach();
  let initialJsGzipBytes = 0;
  for (const script of scripts)
    initialJsGzipBytes += gzipSync(
      await (await page.request.get(script)).body(),
    ).length;
  await page.getByRole("button", { name: "Đến Part 6" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 31", exact: true }),
  ).toBeVisible();
  const measurement = await page.evaluate(async () => {
    const samples = { selection: [] as number[], navigation: [] as number[] };
    const frameUntil = async (done: () => boolean) => {
      for (let frame = 0; frame < 120; frame++) {
        if (done()) return;
        await new Promise(requestAnimationFrame);
      }
      throw new Error("Interaction did not update.");
    };
    for (let i = 0; i < 30; i++) {
      const direction = i % 2 === 0 ? "]" : "[";
      let start = performance.now();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: direction }));
      await frameUntil(
        () =>
          document.querySelector("#question-heading")?.textContent ===
          (i % 2 === 0 ? "Câu 32" : "Câu 31"),
      );
      samples.navigation.push(performance.now() - start);
      const radios = Array.from(
        document.querySelectorAll<HTMLInputElement>(".exam-options input"),
      );
      const pick = radios.find((radio) => !radio.checked)!;
      start = performance.now();
      pick.click();
      await frameUntil(
        () =>
          pick.checked &&
          pick.closest("label")?.getAttribute("data-selected") === "true",
      );
      samples.selection.push(performance.now() - start);
    }
    return samples;
  });
  await expect(page.getByText("Đã lưu vào máy chủ")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Danh sách câu", exact: true })
    .click();
  await expect(page.getByRole("dialog").locator(".navigator-item")).toHaveCount(
    100,
  );
  await snapshot(page, "11-full-navigator-390");
  const base = "/api/v1/exam-sessions/" + sessionId;
  const manifest = await (await page.request.get(base)).text();
  let windowMax = 0;
  for (let position = 1; position <= 100; position++) {
    const text = await (
      await page.request.get(base + "/content?position=" + position)
    ).text();
    expect(text).not.toMatch(withheld);
    windowMax = Math.max(windowMax, gzipSync(text).length);
  }
  const p95 = (values: number[]) =>
    values.sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];
  const result = {
    browser: browser.version(),
    desktop: "1366x768",
    server:
      "production build, local PostgreSQL, warm same-group, no network throttling",
    samples: 30,
    answerP95Ms: p95(measurement.selection),
    navigationP95Ms: p95(measurement.navigation),
    manifestGzipBytes: gzipSync(manifest).length,
    largestQuestionWindowGzipBytes: windowMax,
    initialJsGzipBytes,
    coldQuestionMs,
    coldNetwork:
      "Chromium cache disabled, 10 Mbps down, 2 Mbps up and 100 ms RTT, one sample",
  };
  if (process.env.E2E_READING_NO_ARTIFACTS !== "1")
    await writeFile(
      "artifacts/13R/performance.json",
      JSON.stringify(result, null, 2) + "\n",
    );
  else console.info("Reading regression budgets", result);
  expect(result.answerP95Ms).toBeLessThanOrEqual(100);
  expect(result.navigationP95Ms).toBeLessThanOrEqual(250);
  expect(result.manifestGzipBytes).toBeLessThanOrEqual(35 * 1024);
  expect(result.largestQuestionWindowGzipBytes).toBeLessThanOrEqual(80 * 1024);
  expect(result.initialJsGzipBytes).toBeLessThanOrEqual(180 * 1024);
});

test("09R Full Reading scores the 78/17/5 vector, handles repeated submission and protects the result", async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/reading?kind=full_reading");
  await page.getByRole("link", { name: fullLink }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Đến Part 6" }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Đến Part 7" }).click();
  await page.getByRole("radio").first().check();
  await expect(
    page.getByText("Đã lưu vào máy chủ", { exact: true }),
  ).toBeVisible();
  const exam = "/api/v1/exam-sessions/" + page.url().split("/").at(-1);
  const session = (await (await page.request.get(exam)).json()) as Session;
  const result = "/api/v1/results/" + session.id;
  const review = "/results/" + session.id + "/review";
  for (const url of [
    result,
    result + "/questions",
    result + "/review?position=47",
  ]) {
    expect((await page.request.get(url)).status()).toBe(404);
  }
  expect(
    (await page.request.post(exam + "/submit", { data: {} })).status(),
  ).toBe(403);
  const ban =
    /correctOption|answer_keys|translationVi|evidence_refs|score_reading_submission/;
  for (const url of [
    "/exam/" + session.id,
    exam,
    exam + "/content?position=47",
    review,
  ]) {
    const html = await page.request.get(url);
    expect(await html.text()).not.toMatch(ban);
    if (url.startsWith("/exam") || url === review) {
      const rsc = await page.request.get(url, { headers: { RSC: "1" } });
      expect(await rsc.text()).not.toMatch(ban);
    }
  }
  const storage = await page.evaluate(async () => {
    const draft = await new Promise<unknown>((resolve, reject) => {
      const open = indexedDB.open("reading-session-drafts");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const read = db.transaction("drafts").objectStore("drafts").getAll();
        read.onerror = () => {
          db.close();
          reject(read.error);
        };
        read.onsuccess = () => {
          db.close();
          resolve(read.result);
        };
      };
    });
    return JSON.stringify({ draft, localStorage, sessionStorage });
  });
  expect(storage).not.toMatch(ban);
  const { csrfToken } = await (
    await page.request.get("/api/v1/exam-sessions/csrf")
  ).json();
  const headers = {
    Origin: new URL(page.url()).origin,
    "X-CSRF-Token": csrfToken,
    "Idempotency-Key": randomUUID(),
  };
  const writerId = await page.evaluate(
    ({ actorId, id }) =>
      sessionStorage.getItem("reading-writer/" + actorId + "/" + id),
    session,
  );
  expect(writerId).not.toBeNull();
  const fixture = JSON.parse(
    await readFile("tests/fixtures/reading-full-demo.json", "utf8"),
  ) as ContentPackage;
  const changes = fixture.questions.slice(0, 95).map((q, index) => ({
    position: index + 1,
    option: index < 78 ? q.correctOption : (q.correctOption % 4) + 1,
    ...(index === 78 ? { flagged: true } : {}),
  }));
  const accepted = await page.request.put(exam + "/answers/batch", {
    headers,
    data: { writerId, baseRevision: session.revision, changes },
  });
  expect(accepted.status()).toBe(200);
  await page.reload();
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Xác nhận nộp bài" });
  await expect(dialog.getByText("95", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Đã đánh dấu")).toBeVisible();
  await gradingSnapshot(page, "01-confirm-full-desktop");
  const started = performance.now();
  const post = page.waitForRequest(
    (req) => req.url().endsWith("/submit") && req.method() === "POST",
  );
  await dialog
    .getByRole("button", { name: "Xác nhận nộp bài" })
    .dblclick({ delay: 5 });
  const submitted = await post;
  await expect(page.getByText("78% chính xác")).toBeVisible();
  console.info(
    "09R Chromium confirm to visible result (ms)",
    Math.round(performance.now() - started),
  );
  expect(await (await page.request.get(result)).json()).toMatchObject({
    counts: {
      total: 100,
      correct: 78,
      incorrect: 17,
      unanswered: 5,
      accuracyPct: 78,
    },
    estimatedReading: null,
  });
  const repeat = await page.request.post(exam + "/submit", {
    headers: {
      ...headers,
      "Idempotency-Key": submitted.headers()["idempotency-key"],
    },
    data: submitted.postDataJSON(),
  });
  expect(await repeat.json()).toMatchObject({
    status: "completed",
    resultId: session.id,
  });
  const reject = await page.request.post(exam + "/submit", {
    headers,
    data: { ...submitted.postDataJSON(), score: 100 },
  });
  expect(reject.status()).toBe(400);
  const late = await page.request.put(exam + "/answers/batch", {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: {
      writerId,
      baseRevision: session.revision + 2,
      changes: [{ position: 1, option: 4 }],
    },
  });
  expect(late.status()).toBe(409);
  expect(
    await (await page.request.get(result + "/parts")).json(),
  ).toMatchObject({ items: [{ part: 5 }, { part: 6 }, { part: 7 }] });
  const other = await browser.newContext();
  try {
    expect((await other.request.get(result)).status()).toBe(200);
    expect((await other.request.get(result + "/review")).status()).toBe(200);
    const freshReview = await other.request.get(review, { headers: { RSC: "1" } });
    expect(freshReview.ok()).toBe(true);
  } finally {
    await other.close();
  }
  await gradingSnapshot(page, "02-full-result-desktop");
});

test("10R exercises freshly imported content from the library to single, double and triple passage review", async ({
  page,
  context,
}) => {
  await publishDemo(true);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/reading");
  await page.getByRole("link", { name: "Chọn đề " + reviewTitle }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await context.setOffline(true);
  await expect(
    dialog.getByRole("button", { name: "Xác nhận nộp bài" }),
  ).toBeDisabled();
  await expect(dialog.getByText(/Mất kết nối/)).toBeVisible();
  await context.setOffline(false);
  await dialog.getByRole("button", { name: "Xác nhận nộp bài" }).click();
  await expect(
    page.getByRole("heading", { name: "Kết quả theo Part" }),
  ).toBeVisible();
  const resultPath = new URL(page.url()).pathname;
  await page.getByRole("link", { name: "Chữa câu sai" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 1", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("The clause uses a comparative followed by than."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Câu tiếp →" })).toBeDisabled();
  await gradingSnapshot(page, "03-part5-review");
  const reviewData = new Set<string>();
  page.on("request", (req) => {
    if (
      req.url().includes("/api/v1/results/") &&
      req.url().includes("/review?")
    )
      reviewData.add(req.url());
  });
  await page.getByLabel("Trạng thái").selectOption("all");
  await page.getByLabel("Part", { exact: true }).selectOption("6");
  await expect(
    page.getByRole("heading", { name: "Câu 3", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Điền đáp án đúng" }).click();
  await expect(page.locator(".blank-marker[data-active=true]")).toContainText(
    "at ten.",
  );
  await page.getByRole("button", { name: "Hiện bản dịch" }).click();
  await expect(
    page.getByRole("heading", { name: "Bản dịch đoạn văn" }),
  ).toBeVisible();
  const groupRequests = reviewData.size;
  await page.getByRole("button", { name: "Câu tiếp →" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 4", exact: true }),
  ).toBeVisible();
  expect(reviewData.size).toBe(groupRequests);
  const switchP95 = await page.evaluate(async () => {
    const deltas: number[] = [];
    for (let i = 0; i < 30; i++) {
      const previous = i % 2 === 0;
      const button = [
        ...document.querySelectorAll<HTMLButtonElement>(
          "#review-question .exam-step-controls button",
        ),
      ][previous ? 0 : 1];
      const expected = previous ? "Câu 3" : "Câu 4";
      const start = performance.now();
      button.click();
      while (
        document.getElementById("review-question-heading")?.textContent !==
        expected
      ) {
        if (performance.now() - start > 1000)
          throw Error("Cached group did not update");
        await new Promise(requestAnimationFrame);
      }
      deltas.push(performance.now() - start);
    }
    return deltas.sort((a, b) => a - b)[28];
  });
  console.info(
    "10R cached review switch p95 (ms)",
    Math.round(switchP95 * 10) / 10,
  );
  expect(reviewData.size).toBe(groupRequests);
  await gradingSnapshot(page, "04-part6-completed-passage");
  await page.getByLabel("Part", { exact: true }).selectOption("7");
  await expect(page.getByRole("table")).toBeVisible();
  await page.getByRole("button", { name: "Câu tiếp →" }).click();
  await expect(
    page.getByRole("link", { name: "Văn bản 2", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Văn bản 3", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Câu tiếp →" }).click();
  await expect(
    page.getByRole("link", { name: "Văn bản 3", exact: true }),
  ).toBeVisible();
  await expect(page.locator("mark[data-evidence]")).toHaveCount(2);
  await expect(
    page
      .locator("mark[data-evidence]")
      .filter({ hasText: "use the north entrance" }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Dẫn chứng 2", exact: true }).click();
  await expect(page.locator("mark:focus")).toHaveCount(1);
  const evidenceP95 = await page.evaluate(() => {
    const buttons = [
      ...document.querySelectorAll<HTMLButtonElement>(
        "#review-question button",
      ),
    ].filter((button) => /^Dẫn chứng \d+$/.test(button.getAttribute("aria-label") ?? ""));
    const deltas = Array.from({ length: 30 }, (_, index) => {
      const start = performance.now();
      buttons[index % 2].click();
      if (!document.activeElement?.matches("mark[data-evidence]"))
        throw Error("Expected evidence to receive focus");
      return performance.now() - start;
    });
    return deltas.sort((a, b) => a - b)[28];
  });
  console.info("10R evidence jump p95 (ms)", Math.round(evidenceP95 * 10) / 10);
  await expect(
    page.getByText(
      "Hãy vào lối phía bắc của Café Lumière để dự lễ mở cửa trở lại.",
    ),
  ).toBeAttached();
  await gradingSnapshot(page, "05-part7-evidence-desktop");
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Dẫn chứng 1", exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await gradingSnapshot(page, "06-part7-evidence-mobile");
  await page.goto(resultPath);
  await page.getByRole("button", { name: "Làm lại đề" }).click();
  await expect(
    page.getByRole("heading", { name: "Câu 1", exact: true }),
  ).toBeVisible();
  expect(new URL(page.url()).pathname).not.toEqual(
    resultPath.replace("/results/", "/exam/"),
  );
  await expect(page.getByRole("radio").first()).not.toBeChecked();

  // Practice one part goes through the same public setup, persistence and summary.
  await page.goto("/reading");
  await page.getByRole("link", { name: "Chọn đề " + reviewTitle }).click();
  await page.getByRole("checkbox", { name: /^Part 6/ }).uncheck();
  await page.getByRole("checkbox", { name: /^Part 7/ }).uncheck();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận nộp bài" }).click();
  await expect(
    page.getByRole("heading", { name: "Part 5", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Part 6", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Part 7", exact: true }),
  ).toHaveCount(0);
});

test("09R measures 30 Full Reading scoring and result requests and completes a closed session with the worker", async ({
  browser,
}) => {
  test.skip(
    !process.env.DATABASE_WORKER_URL,
    "Provide a separate local worker login.",
  );
  test.setTimeout(265000);
  const ownerUrl = process.env.READING_07R_OWNER_URL!;
  const db = new Client({ connectionString: ownerUrl });
  const workerUrl = new URL(process.env.DATABASE_WORKER_URL ?? "");
  expect(workerUrl.hostname).toMatch(/^(localhost|127\.0\.0\.1|\[::1\])$/);
  expect(workerUrl.pathname).toBe(new URL(ownerUrl).pathname);
  const worker = new Client({ connectionString: workerUrl.href });
  const submissionMs: number[] = [],
    resultMs: number[] = [],
    reviewMs: number[] = [],
    reviewBytes: number[] = [];
  let closed = "";
  const fixture = JSON.parse(
    await readFile("tests/fixtures/reading-full-demo.json", "utf8"),
  ) as ContentPackage;
  const changes = fixture.questions.slice(0, 95).map((q, index) => ({
    position: index + 1,
    option: index < 78 ? q.correctOption : (q.correctOption % 4) + 1,
  }));
  for (let pass = 0; pass < 3; pass++) {
    const context = await browser.newContext({
      baseURL: "http://127.0.0.1:3101",
    });
    try {
      const request = context.request;
      const { csrfToken } = await (
        await request.get("/api/v1/exam-sessions/csrf")
      ).json();
      const { items } = await (
        await request.get("/api/v1/tests?kind=full_reading")
      ).json();
      const fixtureId = items.find(
        (item: { slug: string }) => item.slug === "demo-full-reading",
      );
      const create = async () => {
        const options = {
          headers: {
            Origin: "http://127.0.0.1:3101",
            "X-CSRF-Token": csrfToken,
            "Idempotency-Key": randomUUID(),
          },
          data: {
            testId: fixtureId.id,
            versionId: fixtureId.versionId,
            mode: "full_reading",
          },
        };
        let response = await request.post("/api/v1/exam-sessions", options);
        if (response.status() === 429) {
          expect(await response.json()).toMatchObject({ code: "RATE_LIMITED" });
          await new Promise((resolve) => setTimeout(resolve, 61000));
          response = await request.post("/api/v1/exam-sessions", options);
        }
        expect(response.status()).toBe(201);
        return (await response.json()) as Session;
      };
      for (let i = 0; i < 10; i++) {
        const session = await create();
        const writerId = randomUUID();
        const exam = "/api/v1/exam-sessions/" + session.id;
        const mutateHeaders = () => ({
          Origin: "http://127.0.0.1:3101",
          "X-CSRF-Token": csrfToken,
          "Idempotency-Key": randomUUID(),
        });
        expect(
          (
            await request.put(exam + "/writer", {
              headers: mutateHeaders(),
              data: { writerId, action: "claim" },
            })
          ).status(),
        ).toBe(200);
        expect(
          (
            await request.put(exam + "/answers/batch", {
              headers: mutateHeaders(),
              data: { writerId, baseRevision: 0, changes },
            })
          ).status(),
        ).toBe(200);
        const startScore = performance.now();
        const response = await request.post(exam + "/submit", {
          headers: mutateHeaders(),
          data: { writerId, baseRevision: 1 },
        });
        expect(await response.json()).toMatchObject({ status: "completed" });
        submissionMs.push(performance.now() - startScore);
        const startResult = performance.now();
        const result = await request.get("/api/v1/results/" + session.id);
        expect(await result.json()).toMatchObject({
          counts: { correct: 78, incorrect: 17, unanswered: 5 },
        });
        resultMs.push(performance.now() - startResult);
        const startReview = performance.now();
        const review = await request.get(
          "/api/v1/results/" + session.id + "/review?position=47",
        );
        expect(review.status()).toBe(200);
        reviewBytes.push(gzipSync(await review.body()).length);
        reviewMs.push(performance.now() - startReview);
      }
      if (pass === 2) closed = (await create()).id;
    } finally {
      await context.close();
    }
  }
  const p95 = (values: number[]) =>
    Math.round(
      values.sort((a, b) => a - b)[Math.ceil(0.95 * values.length) - 1],
    );
  console.info("09R–10R warm Full Reading HTTP loopback", {
    samples: 30,
    submitToScoredP95Ms: p95(submissionMs),
    resultP95Ms: p95(resultMs),
    reviewP95Ms: p95(reviewMs),
    largestGroupGzipBytes: Math.max(...reviewBytes),
  });
  await db.connect();
  await worker.connect();
  try {
    await db.query(
      `UPDATE reading.exam_sessions SET started_at=now()-interval '76 minutes',
      active_segment_started_at=now()-interval '76 minutes',deadline_at=now()-interval '1 minute' WHERE id=$1`,
      [closed],
    );
    await worker.query("SELECT reading.exam_expire_due(100)");
    for (let i = 0; i < 100; i++) {
      const {
        rows: [job],
      } = await worker.query("SELECT * FROM reading.worker_claim_score()");
      if (!job) break;
      await worker.query("SELECT reading.worker_score_claim($1,$2)", [
        job.id,
        job.token,
      ]);
      if (job.id === closed) break;
    }
    expect(
      (
        await db.query(
          `SELECT s.cause,r.unanswered,r.duration_ms FROM reading.exam_submissions s
      JOIN reading.exam_results r USING(session_id) WHERE session_id=$1`,
          [closed],
        )
      ).rows,
    ).toEqual([{ cause: "deadline", unanswered: 100, duration_ms: "4500000" }]);
  } finally {
    await Promise.all([db.end(), worker.end()]);
  }
});
