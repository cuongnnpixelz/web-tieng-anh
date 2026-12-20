import { expect, test, type Page } from "@playwright/test";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { Client } from "pg";
import sharp from "sharp";
import type { ContentPackage } from "../../src/features/imports/content-contract";
import type { Session } from "../../src/features/reading/contract";

test.skip(
  process.env.E2E_13R_EMPTY !== "1",
  "Run against a freshly migrated audit database.",
);

test.beforeAll(async () => {
  const url = new URL(process.env.READING_07R_OWNER_URL ?? "");
  if (
    url.hostname !== "127.0.0.1" ||
    !/^\/reading_13r_[a-f0-9]+$/.test(url.pathname)
  )
    throw new Error("Expected an empty loopback audit database.");
  const db = new Client({ connectionString: url.href });
  await db.connect();
  try {
    const {
      rows: [counts],
    } = await db.query(`
      SELECT (SELECT count(*)::int FROM reading.tests) AS tests,
             (SELECT count(*)::int FROM reading.exam_results) AS results
    `);
    expect(counts).toEqual({ tests: 0, results: 0 });
  } finally {
    await db.end();
  }
});

async function acceptDraft(page: Page) {
  await page.getByRole("button", { name: "Lưu bản nháp", exact: true }).click();
  await page.getByRole("button", { name: "Xác thực bản nháp" }).click();
  await page.getByRole("button", { name: "Xem trước phiên bản" }).click();
  await expect(
    page.getByRole("region", { name: "Nội dung xem trước" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Xuất bản", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Phiên bản đề" }),
  ).toContainText("Đã xuất bản");
}

test("13R fresh database to Full Reading, portable V2 and pinned V1", async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  const dir = test.info().outputPath("screenshots");
  await mkdir(dir, { recursive: true });
  expect((await request.get("/api/v1/admin/tests")).status()).toBe(200);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Không gian học tập cá nhân" })).toBeVisible();
  await expect(
    page.getByText("Chưa có bài hoàn thành trong phạm vi này.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.goto("/reading");
  await expect(page.getByText("Không tìm thấy đề phù hợp")).toBeVisible();
  await page.screenshot({ path: dir + "/empty-library.png" });
  await page.goto("/admin");
  const { csrfToken } = await (
    await page.request.get("/api/v1/exam-sessions/csrf")
  ).json();
  expect(
    await (await page.request.get("/api/v1/exam-sessions/csrf")).json(),
  ).toEqual({ csrfToken });
  const origin = new URL(page.url()).origin;
  const jsonHeaders = () => ({
    Origin: origin,
    "X-CSRF-Token": csrfToken,
    "Idempotency-Key": randomUUID(),
  });
  const suffix = randomUUID().slice(0, 8);
  const fixture = JSON.parse(
    await readFile("tests/fixtures/reading-full-demo.json", "utf8"),
  ) as ContentPackage;
  fixture.collection = {
    slug: "demo-audit-" + suffix,
    title: "DEMO Audit " + suffix,
  };
  fixture.test.slug = "full-" + suffix;
  fixture.test.title = "DEMO Full Reading " + suffix;
  fixture.test.examYear = 2024;
  const collection = await page.request.post("/api/v1/admin/collections", {
    headers: jsonHeaders(),
    data: fixture.collection,
  });
  expect(collection.ok()).toBe(true);
  expect(
    (
      await page.request.post("/api/v1/admin/collections", {
        headers: { ...jsonHeaders(), Origin: "https://example.test" },
        data: fixture.collection,
      })
    ).status(),
  ).toBe(403);
  for (const file of [
    "part5.xlsx",
    "part6.xlsx",
    "part7.xlsx",
    "full-reading.xlsx",
  ]) {
    const template = await page.request.get(
      "/api/v1/admin/templates?file=" + file,
    );
    expect(template.status()).toBe(200);
    const headers = {
      ...jsonHeaders(),
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
    const buffer = await template.body();
    const stage = await page.request.post("/api/v1/admin/imports", {
      headers,
      data: buffer,
    });
    expect(await stage.json()).toMatchObject({ status: "preview_ready" });
    const retry = await page.request.post("/api/v1/admin/imports", {
      headers,
      data: buffer,
    });
    expect(await retry.json()).toMatchObject({ id: (await stage.json()).id });
  }
  const image = await sharp({
    create: { width: 16, height: 16, channels: 3, background: "#173b54" },
  })
    .png()
    .toBuffer();
  const badMedia = await page.request.post("/api/v1/admin/uploads", {
    headers: { ...jsonHeaders(), "Content-Type": "image/png" },
    data: Buffer.from("invalid"),
  });
  expect(badMedia.status()).toBe(422);
  const photoHeaders = { ...jsonHeaders(), "Content-Type": "image/png" };
  const photo = await page.request.post("/api/v1/admin/uploads", {
    headers: photoHeaders,
    data: image,
  });
  expect(photo.status()).toBe(201);
  const { uploadId, sha256 } = await photo.json();
  const photoRetry = await page.request.post("/api/v1/admin/uploads", {
    headers: photoHeaders,
    data: image,
  });
  expect(await photoRetry.json()).toMatchObject({ uploadId });
  const disposableHeaders = { ...jsonHeaders(), "Content-Type": "image/png" };
  const disposable = await (
    await page.request.post("/api/v1/admin/uploads", {
      headers: disposableHeaders,
      data: image,
    })
  ).json();
  expect(
    (
      await page.request.post(
        "/api/v1/admin/media/" + disposable.uploadId + "/remove",
        { headers: jsonHeaders(), data: {} },
      )
    ).ok(),
  ).toBe(true);
  expect(
    (
      await page.request.post("/api/v1/admin/uploads", {
        headers: disposableHeaders,
        data: image,
      })
    ).status(),
  ).toBe(410);
  const damaged = Buffer.from("damaged image");
  const existingFiles = (
    await readdir(process.env.E2E_OWNER_MEDIA_DIR!)
  ).sort();
  const rejectedBundle = await page.request.post("/api/v1/admin/imports", {
    headers: jsonHeaders(),
    data: {
      format: "reading-content-bundle-v1",
      content: {
        media: [
          {
            id: "valid",
            sha256: createHash("sha256").update(image).digest("hex"),
          },
          {
            id: "invalid",
            sha256: createHash("sha256").update(damaged).digest("hex"),
          },
        ],
      },
      assets: [
        { id: "valid", type: "image/png", bytes: image.toString("base64") },
        { id: "invalid", type: "image/png", bytes: damaged.toString("base64") },
      ],
    },
  });
  expect(rejectedBundle.status()).toBe(422);
  expect((await readdir(process.env.E2E_OWNER_MEDIA_DIR!)).sort()).toEqual(
    existingFiles,
  );
  fixture.media = [{ id: "roster-photo", uploadId, sha256 }];
  const question = fixture.questions.find((q) => q.part === 7)!;
  const passage = fixture.passages.find((p) => p.groupId === question.groupId)!;
  const text = "📚 Équipe: The driver meets the team at the depot.";
  passage.blocks = [
    { kind: "text", id: "source", text },
    {
      kind: "table",
      id: "schedule",
      headers: ["Route", "Time"],
      rows: [["North", "10:00"]],
    },
    {
      kind: "image",
      id: "poster",
      mediaId: "roster-photo",
      alt: "Ảnh lịch DEMO",
    },
  ];
  question.explanation = "DEMO V1 explanation " + suffix;
  question.translationVi = "Tài xế gặp nhóm ở đâu?";
  question.options[0].explanation =
    "The notice says the team meets at the depot.";
  question.vocabulary = [{ term: "depot", meaningVi: "kho hàng" }];
  question.evidence = [
    {
      passageId: passage.id,
      blockId: "source",
      start: Array.from(text.slice(0, text.indexOf("at the depot"))).length,
      end: Array.from(text).length - 1,
    },
  ];
  const upload = page.getByLabel("Tệp Excel hoặc JSON");
  await upload.setInputFiles({
    name: "audit-demo.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  const [staged] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/admin/imports") &&
        response.request().method() === "POST",
    ),
    page.getByRole("button", { name: "Tải tệp và kiểm tra" }).click(),
  ]);
  expect(await staged.json()).toMatchObject({ status: "preview_ready" });
  await page.getByRole("button", { name: "Chỉnh sửa gói nhập" }).click();
  const editor = page.getByRole("region", { name: "Soạn đề" });
  await editor.getByRole("button", { name: "Part 7", exact: true }).click();
  const explanation = question.explanation + " (đã chỉnh)";
  await editor
    .getByRole("textbox", { name: "Lời giải", exact: true })
    .fill(explanation);
  await editor.getByRole("button", { name: "Xem trước lời giải" }).click();
  await expect(editor.locator("mark")).toHaveText("at the depot");
  await editor
    .getByRole("button", { name: "Kiểm tra để lưu bản nháp" })
    .click();
  await acceptDraft(page);
  const href = await page
    .getByRole("link", { name: "Xuất JSON kèm ảnh" })
    .getAttribute("href");
  const bundle = (await (await page.request.get(href!)).json()) as {
    format: string;
    content: ContentPackage;
    assets: unknown[];
  };
  expect(bundle).toMatchObject({
    format: "reading-content-bundle-v1",
    assets: [{ id: "roster-photo" }],
  });

  async function startExam() {
    await page.goto("/reading?q=" + encodeURIComponent(fixture.test.title));
    await page
      .getByRole("link", { name: "Thi thử · " + fixture.test.title, exact: true })
      .click();
    await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
    await expect(page.getByRole("radio").first()).toBeVisible();
    const id = new URL(page.url()).pathname.split("/").at(-1)!;
    return (await (
      await page.request.get("/api/v1/exam-sessions/" + id)
    ).json()) as Session;
  }
  const versionOne = await startExam();
  expect(versionOne.manifest).toHaveLength(100);
  expect(
    versionOne.manifest.reduce<Record<number, number>>((counts, entry) => {
      counts[entry.part] = (counts[entry.part] ?? 0) + 1;
      return counts;
    }, {}),
  ).toEqual({ 5: 30, 6: 16, 7: 54 });
  await expect(page.getByLabel("Thời gian còn lại")).toHaveText(/^7[45]:\d\d$/);
  const exam = "/api/v1/exam-sessions/" + versionOne.id;
  const result = "/api/v1/results/" + versionOne.id;
  expect((await request.get(exam)).status()).toBe(200);
  expect((await request.get("/api/v1/admin/media/" + uploadId)).status()).toBe(
    200,
  );
  for (const [path, headers] of [
    [exam + "/content?position=47", {}],
    ["/exam/" + versionOne.id, {}],
    ["/exam/" + versionOne.id, { RSC: "1" }],
  ] as const) {
    expect(
      await (await page.request.get(path, { headers })).text(),
    ).not.toMatch(
      /correctOption|DEMO V1 explanation|answer_keys|evidence_refs/,
    );
  }
  await page.getByRole("button", { name: "Đến Part 7" }).click();
  await expect(page.getByRole("img", { name: "Ảnh lịch DEMO" })).toBeVisible();
  await page.getByRole("radio").nth(1).check();
  await expect(
    page.getByText("Đã lưu vào máy chủ", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  const resumable = await request.get("/api/v1/exam-sessions/resumable");
  expect((await resumable.json()).items).toContainEqual(
    expect.objectContaining({ id: versionOne.id }),
  );
  await page.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận nộp bài" }).click();
  await page.waitForURL("**/results/" + versionOne.id);
  const original = await (await page.request.get(result)).json();
  expect(original).toMatchObject({
    counts: { correct: 0, incorrect: 1, unanswered: 99 },
    estimatedReading: null,
  });
  await page.getByRole("button", { name: "Xem lại bài thi" }).click();
  await page.getByLabel("Trạng thái", { exact: true }).selectOption("incorrect");
  await expect(page.getByText(explanation, { exact: true })).toBeVisible();
  await expect(page.locator("mark[data-evidence]")).toHaveText("at the depot");
  await page.screenshot({ path: dir + "/full-review-version-1.png" });

  await page.goto("/reading");
  await page.getByRole("link", { name: "Năm 2024", exact: true }).click();
  const card = page.locator(".test-card").filter({ hasText: fixture.test.title });
  await expect(card.getByText("Đã hoàn thành", { exact: true })).toBeVisible();
  const practice = card.getByRole("link", { name: /^Luyện tập/ });
  await practice.click();
  await expect(page.getByRole("heading", { name: "Luyện tập" })).toBeVisible();
  await page.getByRole("checkbox", { name: /^Part 5/ }).uncheck();
  await page.getByRole("checkbox", { name: /^Part 6/ }).uncheck();
  await expect(page.getByRole("checkbox", { name: /^Part 7/ })).toBeChecked();
  await page.goto(page.url() + "&part=7");
  await expect(page.getByRole("checkbox", { name: /^Part 7/ })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: /^Part [56]/ }).first()).not.toBeChecked();
  await page.goto("/reading?year=1999");
  await expect(page.getByText("Không tìm thấy đề phù hợp")).toBeVisible();
  await page.goto("/dashboard/history");
  await expect(
    page.getByText(fixture.test.title, { exact: true }),
  ).toBeVisible();
  await page.goto("/dashboard/analytics");
  await expect(
    page.getByRole("heading", { name: "Hiệu suất theo Part" }),
  ).toBeVisible();
  await page.goto("/dashboard/wrong-answers");
  await expect(
    page.getByRole("heading", { name: question.prompt, exact: true }),
  ).toBeVisible();
  await page.goto("/results/" + versionOne.id);
  await page.getByRole("button", { name: "Luyện lại câu sai" }).click();
  await expect(page).toHaveURL(/\/exam\//);

  await page.goto("/admin");
  bundle.content.version = {
    id: versionOne.versionId,
    revision: 1,
    mode: "supersede",
  };
  const updated = bundle.content.questions.find((q) => q.id === question.id)!;
  updated.correctOption = 2;
  updated.explanation = "DEMO V2 explanation " + suffix;
  const versionTwoStaged = await page.request.post("/api/v1/admin/imports", {
    headers: jsonHeaders(),
    data: bundle,
  });
  const stagedTwo = await versionTwoStaged.json();
  expect(stagedTwo).toMatchObject({ status: "preview_ready" });
  const draft = await (
    await page.request.post(
      "/api/v1/admin/imports/" + stagedTwo.id + "/draft",
      { headers: jsonHeaders(), data: {} },
    )
  ).json();
  const versionPath = "/api/v1/admin/versions/" + draft.id;
  for (const action of ["validate", "publish"]) {
    const response = await page.request.post(versionPath + "/" + action, {
      headers: jsonHeaders(),
      data: { revision: draft.revision },
    });
    expect(response.ok(), await response.text()).toBe(true);
  }
  const versionTwo = await startExam();
  expect(versionTwo.versionId).toBe(draft.id);
  expect(versionTwo.versionId).not.toBe(versionOne.versionId);
  expect(await (await page.request.get(result)).json()).toEqual(original);
  await page.goto("/results/" + versionOne.id + "/review?position=" + question.ordinal);
  await expect(page.getByText(explanation, { exact: true })).toBeVisible();
  await expect
    .poll(async () =>
      page
        .getByRole("img", { name: "Ảnh lịch DEMO" })
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Đăng xuất" })).toHaveCount(0);
  const { actorId } = await (await page.request.get("/api/v1/me")).json();
  expect((await (await request.get("/api/v1/me")).json()).actorId).toBe(actorId);
  expect((await request.get(exam)).status()).toBe(200);
  await writeFile(
    test.info().outputPath("zero-code.json"),
    JSON.stringify(
      {
        empty: true,
        fixture: fixture.test.title,
        versionOne: versionOne.versionId,
        versionTwo: versionTwo.versionId,
        result: original.counts,
        images: 1,
        signedOut: true,
      },
      null,
      2,
    ) + "\n",
  );
});
