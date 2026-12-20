import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { Client, type QueryResultRow } from "pg";
import sharp from "sharp";
import {
  stageImport,
  saveDraft,
  validateVersion,
  publishVersion,
} from "../../src/features/imports/content-service";
import type { ContentPackage } from "../../src/features/imports/content-contract";
import type { Query } from "../../src/features/imports/content-write";

let testTitle: string;

async function publishDemo(full = false) {
  const address = new URL(process.env.READING_07R_OWNER_URL ?? "");
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(address.hostname) ||
    address.pathname !==
      new URL(process.env.READING_07R_DATABASE_APP_URL ?? "").pathname
  )
    throw Error("Use matching dedicated loopback database URLs.");
  const db = new Client({ connectionString: address.href });
  await db.connect();
  try {
    const source = JSON.parse(
      await readFile(
        full
          ? "tests/fixtures/reading-full-demo.json"
          : "templates/reading-import-example.json",
        "utf8",
      ),
    ) as ContentPackage;
    const token = randomUUID().slice(0, 8);
    if (!full) source.test.slug = "demo-11r-learning-" + token;
    if (!full) source.test.title = "DEMO — Nhật ký Reading " + token;
    if (!full)
      source.questions[0].vocabulary = [
        {
          term: "comparative",
          meaningVi: "so sánh hơn",
          example: "The room is brighter.",
          context: "A practice sentence.",
        },
      ];
    if (
      full &&
      (
        await db.query("SELECT 1 FROM reading.tests WHERE slug=$1", [
          source.test.slug,
        ])
      ).rowCount
    )
      return source.test.title;
    const buffer = Buffer.from(JSON.stringify(source));
    await db.query("BEGIN");
    await db.query("SET LOCAL ROLE reading_author");
    await db.query("SET LOCAL reading.personal_access = 'on'");
    const { rows: [admin] } = await db.query<{ id: string }>(
      "SELECT reading.initialize_personal_actor(NULL) AS id",
    );
    const query: Query = async <T>(sql: string, args?: unknown[]) =>
      db.query<T & QueryResultRow>(sql, args);
    const staged = await stageImport(
      query,
      admin.id,
      randomUUID(),
      buffer,
      source,
      null,
    );
    const draft = await saveDraft(query, admin.id, staged.id);
    await validateVersion(query, admin.id, draft.id, draft.revision);
    await publishVersion(
      query,
      admin.id,
      draft.id,
      draft.revision,
      randomUUID(),
    );
    await db.query("COMMIT");
    return source.test.title;
  } finally {
    await db.end();
  }
}

test.beforeAll(async () => {
  test.skip(
    process.env.E2E_LEARNING_NATIVE !== "1",
    "Requires the dedicated PostgreSQL environment.",
  );
  testTitle = await publishDemo();
  await publishDemo(true);
});
async function shot(page: Page, name: string) {
  if (process.env.E2E_READING_NO_ARTIFACTS === "1") return;
  await mkdir("artifacts/13R/screenshots", { recursive: true });
  await page.screenshot({
    path: "artifacts/13R/screenshots/" + name + ".png",
    animations: "disabled",
  });
}
test("Learner submits published DEMO, studies a wrong answer and manages personal notebooks", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(page.getByText(/Chưa có bài hoàn thành/)).toBeVisible();
  await page.goto("/reading");
  await page.getByRole("link", { name: "Luyện tập · " + testTitle }).click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận nộp bài" }).click();
  await expect(page.getByRole("button", { name: "Xem lại bài thi" })).toBeVisible();
  const path = new URL(page.url()).pathname;
  const id = path.split("/").at(-1);
  await page.getByRole("button", { name: "Xem lại bài thi" }).click();
  await page.getByLabel("Trạng thái", { exact: true }).selectOption("incorrect");
  await page.getByRole("button", { name: "Lưu câu hỏi" }).click();
  await expect(
    page.getByRole("button", { name: "Bỏ lưu", exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Lưu từ", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Bỏ lưu", exact: true }),
  ).toHaveCount(2);
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Tổng quan Reading" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: testTitle })).toBeVisible();
  await page.getByLabel("Mục tiêu điểm Reading").fill("400");
  await page.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect(page.getByText("Đã lưu hồ sơ.")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Mục tiêu Reading" }),
  ).toContainText("400");
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "01-dashboard");
  await page.goto("/dashboard/history?mode=practice");
  await expect(page.getByRole("table")).toContainText(testTitle);
  await shot(page, "02-history");
  await page.goto("/dashboard/analytics?mode=practice&bucket=day");
  await expect(
    page.getByRole("heading", { name: "Hiệu suất theo Part" }),
  ).toBeVisible();
  const metrics = await (
    await page.request.get("/api/v1/analytics/progress?mode=practice")
  ).json();
  expect(metrics).toMatchObject({
    attempts: 1,
    counts: { total: 9, incorrect: 1, unanswered: 8 },
  });
  await shot(page, "03-analytics");
  await page.goto("/dashboard/vocabulary");
  await page.getByLabel("Ghi chú cá nhân").fill("Ôn cấu trúc so sánh");
  await page.getByLabel("Đã học", { exact: true }).check();
  await page.getByRole("button", { name: "Cập nhật" }).click();
  await expect(page.getByText("Đã cập nhật.")).toBeVisible();
  await page.goto("/dashboard/vocabulary?studied=true");
  await expect(
    page.getByRole("heading", { name: "comparative" }),
  ).toBeVisible();
  await expect(page.getByLabel("Ghi chú cá nhân")).toHaveValue(
    "Ôn cấu trúc so sánh",
  );
  await shot(page, "04-vocabulary");
  await page.goto("/dashboard/saved-questions");
  await expect(
    page.getByRole("link", { name: "Xem câu trong bài gốc" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Bỏ lưu", exact: true }).click();
  await expect(page.getByText(/Chưa có mục phù hợp/)).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/dashboard/wrong-answers");
  await page.getByRole("checkbox").last().check();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await shot(page, "05-wrong-answers-mobile");
  await page.getByRole("button", { name: "Luyện câu đã chọn" }).click();
  await expect(page).toHaveURL(/\/exam\//);
  const retryId = page.url().split("/").at(-1);
  const retry = await (
    await page.request.get("/api/v1/exam-sessions/" + retryId)
  ).json();
  expect(retry).toMatchObject({
    mode: "wrong_retry",
    manifest: [{ ordinal: 1 }],
    answers: {},
  });
  expect(JSON.stringify(retry)).not.toContain("correctOption");
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận nộp bài" }).click();
  await expect(page.locator(".result-stats").getByText("100%", { exact: true })).toBeVisible();
  await page.goto("/dashboard/wrong-answers?review=corrected");
  await expect(page.getByText(/Đã trả lời đúng · 1 lần sai/)).toBeVisible();
  expect(
    await (await page.request.get("/api/v1/results/" + id)).json(),
  ).toMatchObject({ counts: { incorrect: 1, correct: 0 } });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(path);
  await page.getByRole("button", { name: "Làm lại", exact: true }).click();
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận nộp bài" }).click();
  await expect(
    page.getByRole("heading", { name: "Kết quả theo Part" }),
  ).toBeVisible();
  // The prior completed result supplies a second calendar bucket on the isolated test database.
  const fixtureDb = new Client({
    connectionString: process.env.READING_07R_OWNER_URL,
  });
  await fixtureDb.connect();
  try {
    await fixtureDb.query(
      "UPDATE reading.exam_results SET completed_at=completed_at-interval '1 day' WHERE session_id=$1",
      [id],
    );
  } finally {
    await fixtureDb.end();
  }
  await page.goto("/dashboard/analytics?mode=practice&bucket=day");
  const trend = page
    .getByRole("heading", { name: "Độ chính xác toàn bộ câu theo kỳ" })
    .locator("..");
  await expect(trend.locator("polyline")).toBeVisible();
  await trend.scrollIntoViewIfNeeded();
  await shot(page, "06-accuracy-trend");
  const filtered = await (
    await page.request.get("/api/v1/history?mode=wrong_retry")
  ).json();
  expect(filtered.items).toHaveLength(1);
  expect(
    (await page.request.get("/api/v1/notebook/vocabulary?part=4")).status(),
  ).toBe(400);
  const other = await browser.newPage({ baseURL: new URL(page.url()).origin });
  try {
    await other.goto("/");
    await expect(other.getByRole("heading", { name: "Không gian học tập cá nhân" })).toBeVisible();
    expect(await (await other.request.get("/api/v1/me")).json()).toEqual(
      await (await page.request.get("/api/v1/me")).json(),
    );
    expect((await other.request.get("/api/v1/results/" + id)).status()).toBe(200);
    expect((await other.request.get("/api/v1/notebook/vocabulary")).status()).toBe(200);
  } finally {
    await other.close();
  }
});

test("Local authoring imports Excel, edits passages and evidence, publishes and resumes learning", async ({
  page,
  request,
}) => {
  test.setTimeout(110000);
  expect((await request.get("/api/v1/tests")).status()).toBe(200);
  expect((await request.get("/api/v1/admin/templates?file=part7.xlsx")).status()).toBe(200);
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Quản lý ngân hàng đề" }),
  ).toBeVisible();
  const template = await page.request.get(
    "/api/v1/admin/templates?file=part7.xlsx",
  );
  expect(template.ok()).toBe(true);
  await page.getByLabel("Tệp Excel hoặc JSON").setInputFiles({
    name: "part7.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: await template.body(),
  });
  const [imported] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/admin/imports") &&
        response.request().method() === "POST",
    ),
    page.getByRole("button", { name: "Tải tệp và kiểm tra" }).click(),
  ]);
  const importedBody = await imported.json();
  expect(imported.status(), JSON.stringify(importedBody)).toBe(201);
  expect(importedBody, JSON.stringify(importedBody)).toMatchObject({
    status: "preview_ready",
  });
  await page
    .getByRole("button", { name: "Chỉnh sửa gói nhập" })
    .click({ timeout: 7000 });
  const editor = page.getByRole("region", { name: "Soạn đề" });
  const title = "DEMO Personal " + randomUUID().slice(0, 8);
  await editor.getByLabel("Tên đề", { exact: true }).fill(title);
  await editor.getByRole("button", { name: "Part 7", exact: true }).click();
  await editor
    .getByLabel("Lời giải", { exact: true })
    .fill("DEMO: lời giải được sửa trong trình soạn.");
  const image = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#173b54" },
  })
    .png()
    .toBuffer();
  await page
    .getByLabel("Tệp ảnh", { exact: true })
    .setInputFiles({ name: "demo.png", mimeType: "image/png", buffer: image });
  await page.getByRole("button", { name: "Lưu ảnh", exact: true }).click();
  await expect(
    page.getByText("Đã lưu ảnh. Bạn có thể chọn ảnh trong trình soạn."),
  ).toBeVisible();
  const block = editor.getByLabel("Khối văn bản").first();
  await block.focus();
  await block.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 8));
  await block.press("Control+Enter");
  await expect(
    editor.getByText("Đã thêm dẫn chứng.", { exact: true }),
  ).toBeVisible();
  await editor.getByRole("button", { name: "Chèn ảnh" }).click();
  const mediaSelect = editor.getByLabel("Ảnh", { exact: true });
  await mediaSelect.selectOption({ index: 1 });
  await editor.getByLabel("Mô tả ảnh (alt)").fill("Ảnh bảng giờ DEMO");
  await editor.getByRole("button", { name: "Xem trước lời giải" }).click();
  await expect(editor.locator("mark")).toBeVisible();
  await editor
    .getByRole("button", { name: "Kiểm tra để lưu bản nháp" })
    .click();
  await page.getByRole("button", { name: "Lưu bản nháp", exact: true }).click();
  await page.getByRole("button", { name: "Xác thực bản nháp" }).click();
  await page.getByRole("button", { name: "Xem trước phiên bản" }).click();
  await expect(
    page.getByRole("region", { name: "Nội dung xem trước", exact: true }),
  ).toContainText(title);
  await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Phiên bản đề" }),
  ).toContainText("Đã xuất bản");
  const bundleHref = await page
    .getByRole("link", { name: "Xuất JSON kèm ảnh" })
    .getAttribute("href");
  const bundleResponse = await page.request.get(bundleHref!);
  expect(bundleResponse.ok()).toBe(true);
  const bundle = await bundleResponse.json();
  expect(bundle).toMatchObject({
    format: "reading-content-bundle-v1",
    content: { test: { title } },
    assets: [{ type: "image/png" }],
  });
  bundle.content.test.slug += "-copy";
  bundle.content.test.title += " (sao lưu)";
  const csrf = await (await page.request.get("/api/v1/exam-sessions/csrf")).json();
  expect(
    (
      await page.request.post("/api/v1/admin/imports", {
        headers: {
          Origin: new URL(page.url()).origin,
          "X-CSRF-Token": csrf.csrfToken,
          "Idempotency-Key": randomUUID(),
        },
        data: bundle,
      })
    ).status(),
  ).toBe(201);
  await shot(page, "owner-editor");
  await page.goto("/reading?q=" + encodeURIComponent(title));
  await page
    .getByRole("link", { name: "Luyện tập · " + title, exact: true })
    .click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect
    .poll(
      async () =>
        await page
          .getByRole("img", { name: "Ảnh bảng giờ DEMO" })
          .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  const href = new URL(page.url());
  const id = href.pathname.split("/").at(-1);
  expect(
    await (
      await page.request.get(
        "/api/v1/exam-sessions/" + id + "/content?position=1",
      )
    ).text(),
  ).not.toMatch(/correctOption|lời giải được sửa/);
  await page.getByRole("radio").first().check();
  await expect(
    page.getByText("Đã lưu vào máy chủ", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận nộp bài" }).click();
  await page.getByRole("button", { name: "Xem lại bài thi" }).click();
  await page.getByLabel("Trạng thái", { exact: true }).selectOption("incorrect");
  await expect(
    page.getByText("DEMO: lời giải được sửa trong trình soạn."),
  ).toBeVisible();
  await expect(page.locator("mark[data-evidence]")).toBeVisible();
  await page.getByText("Ghi chú câu cần sửa", { exact: true }).click();
  await page.getByLabel("Ghi chú cá nhân").fill("Kiểm tra lại ví dụ DEMO.");
  await page.getByRole("button", { name: "Đánh dấu cần sửa" }).click();
  await expect(page.getByText("Đã lưu ghi chú.")).toBeVisible();
  await page.getByRole("link", { name: "Mở trình soạn câu" }).click();
  await expect(
    page
      .getByRole("region", { name: "Soạn đề" })
      .getByRole("textbox", { name: "Lời giải", exact: true }),
  ).toHaveValue("DEMO: lời giải được sửa trong trình soạn.", {
    timeout: 15000,
  });
  await page.goto("/dashboard/analytics");
  await expect(
    page.getByRole("heading", { name: "Hiệu suất theo Part" }),
  ).toBeVisible();
  await page.goto("/results/" + id);
  await page.getByRole("button", { name: "Luyện lại câu sai" }).click();
  await expect(page).toHaveURL(/\/exam\//);
});

test("Personal workspace creates and validates a Part 5 draft on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/admin");
  await page.getByRole("button", { name: "Tạo đề mới", exact: true }).click();
  const editor = page.getByRole("region", { name: "Soạn đề" });
  const title = "DEMO Part 5 " + randomUUID().slice(0, 8);
  await editor.getByLabel("Tên đề", { exact: true }).fill(title);
  await editor
    .getByLabel("Tên bộ đề", { exact: true })
    .fill("DEMO Soạn trên điện thoại");
  await editor.getByRole("checkbox", { name: "DEMO" }).check();
  await editor.getByRole("button", { name: "Thêm câu Part 5" }).click();
  await editor
    .getByLabel("Nội dung câu hỏi")
    .fill("The office will _____ at noon.");
  for (const [letter, option] of Object.entries({
    A: "opens",
    B: "open",
    C: "opening",
    D: "opened",
  })) {
    await editor
      .getByLabel("Phương án " + letter, { exact: true })
      .fill(option);
  }
  await editor.getByRole("combobox", { name: /Đáp án đúng/ }).selectOption("2");
  await editor
    .getByLabel("Lời giải", { exact: true })
    .fill("DEMO: Sau will dùng động từ nguyên mẫu.");
  await editor
    .getByLabel("Dịch câu", { exact: true })
    .fill("Văn phòng sẽ mở cửa vào buổi trưa.");
  await editor.getByRole("button", { name: "Xem trước làm bài" }).click();
  await expect(
    editor
      .getByRole("region", { name: "Xem trước nội dung" })
      .getByText("The office will _____ at noon."),
  ).toBeVisible();
  await editor
    .getByRole("button", { name: "Kiểm tra để lưu bản nháp" })
    .click();
  await page.getByRole("button", { name: "Lưu bản nháp", exact: true }).click();
  await page.getByRole("button", { name: "Xác thực bản nháp" }).click();
  await expect(
    page.getByRole("region", { name: "Phiên bản đề" }),
  ).toContainText(title);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("Personal Full Reading preserves the timer, acknowledged answer, flag and timeout result", async ({
  page,
}) => {
  await page.goto("/");
  await page.goto("/reading?kind=full_reading");
  await page
    .getByRole("link", {
      name: /^Thi thử · DEMO . Full Reading structure fixture$/,
    })
    .click();
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(page.getByLabel("Thời gian còn lại")).toHaveText(/^7[45]:\d\d$/);
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Đánh dấu", exact: true }).click();
  await expect(
    page.getByText("Đã lưu vào máy chủ", { exact: true }),
  ).toBeVisible();
  const examUrl = new URL(page.url()),
    id = examUrl.pathname.split("/").at(-1);
  const deadline = await (
    await page.request.get("/api/v1/exam-sessions/" + id)
  ).json();
  expect(deadline.manifest).toHaveLength(100);
  await page.reload();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Bỏ đánh dấu", exact: true }),
  ).toBeVisible();
  const db = new Client({
    connectionString: process.env.READING_07R_OWNER_URL,
  });
  await db.connect();
  try {
    await db.query(
      `UPDATE reading.exam_sessions SET started_at=now()-interval '76 minutes',
      active_segment_started_at=now()-interval '76 minutes',deadline_at=now()-interval '1 minute' WHERE id=$1`,
      [id],
    );
    await db.query(
      "UPDATE reading.user_answers SET accepted_at=now()-interval '2 minutes' WHERE session_id=$1",
      [id],
    );
  } finally {
    await db.end();
  }
  await page.goto(examUrl.pathname);
  await page.waitForURL("**/results/" + id);
  await expect(
    page.getByRole("heading", { name: "Kết quả theo Part" }),
  ).toBeVisible();
  const result = await (await page.request.get("/api/v1/results/" + id)).json();
  expect(result).toMatchObject({
    counts: { total: 100, unanswered: 99 },
    durationMs: 4500000,
  });
});
