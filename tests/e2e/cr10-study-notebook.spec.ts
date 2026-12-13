import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
import type { ViteDevServer } from "vite";

// Component-only fixture: no Next server, database or provider is contacted.
let server: ViteDevServer;
let origin: string;
const version = "00000000-0000-4000-8000-000000000001";
const question = "00000000-0000-4000-8000-000000000002";
const session = "00000000-0000-4000-8000-000000000003";
const second = "00000000-0000-4000-8000-000000000004";
const key = `reading-study:v1:${version}:${question}`;

test.beforeAll(async () => {
  const { createServer } = await import("vite");
  server = await createServer({
    configFile: false,
    root: process.cwd(),
    server: { host: "127.0.0.1", port: 0, strictPort: true },
    resolve: {
      alias: [
        {
          find: "@/components/reading-ui",
          replacement: resolve("tests/fixtures/study-notebook-ui.tsx"),
        },
        { find: "@", replacement: resolve("src") },
      ],
    },
    plugins: [
      {
        name: "isolated-study-notebook",
        configureServer(vite) {
          vite.middlewares.use(async (request, response, next) => {
            if (request.url !== "/__study-notebook") return next();
            response.setHeader("Content-Type", "text/html");
            response.end(
              await vite.transformIndexHtml(
                "/__study-notebook",
                `<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font:16px sans-serif}main{padding:1rem;max-width:60rem}.stack{display:grid;gap:1rem}.card{padding:1rem;border:1px solid #aaa}.field{display:grid;gap:.5rem}.actions{display:flex;flex-wrap:wrap;gap:1rem}h2,h3,h4,p{margin:0}</style></head><body><main id="root"></main><script type="module">import React from 'react';import{createRoot}from'react-dom/client';import{StudyNotebook}from'/src/features/reading/study-notebook.tsx';createRoot(document.getElementById('root')).render(React.createElement(StudyNotebook));</script></body></html>`,
              ),
            );
          });
        },
      },
    ],
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("No isolated notebook server");
  origin = `http://127.0.0.1:${address.port}`;
});
test.afterAll(async () => {
  await server?.close();
});

test("retrieves local items, filters them and responds to same-tab/cross-tab updates without overwriting", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(
    ({ key, version, question, second, session }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          note: "DEMO personal note",
          saved: false,
          clips: [],
          title: "DEMO note",
          ordinal: 31,
          href: `/exam/${session}?position=31`,
          updatedAt: "2026-12-13T00:00:00.000Z",
        }),
      );
      localStorage.setItem(
        `reading-study:v1:${second}:${question}`,
        JSON.stringify({
          note: "",
          saved: true,
          clips: [{ quote: "DEMO quote", style: "highlight" }],
          title: "DEMO bookmark",
          href: "javascript:alert(1)",
        }),
      );
      localStorage.setItem(
        `reading-study:v1:${version}:${session}`,
        JSON.stringify({
          note: "",
          saved: false,
          clips: [{ quote: "DEMO legacy quote", style: "underline" }],
          ordinal: 131,
        }),
      );
      localStorage.setItem("unrelated", "DEMO unchanged");
    },
    { key, version, question, second, session },
  );
  await page.goto(origin + "/__study-notebook");
  await expect(
    page.getByText("3 mục trên thiết bị", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "DEMO note · Câu 131", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Reading · Câu 131", exact: true }),
  ).toBeVisible();
  const before = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất ghi chú thiết bị" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("toeic-reading-device-notes.json");
  const file = await download.path();
  if (!file) throw new Error("No notebook export downloaded");
  const exported = JSON.parse(await readFile(file, "utf8"));
  expect(exported.format).toBe("reading-study-notebook");
  expect(exported.version).toBe(1);
  expect(exported.entries).toHaveLength(3);
  expect(
    exported.entries.find((entry: { key: string }) => entry.key === key),
  ).toMatchObject({
    versionId: version,
    questionId: question,
    note: "DEMO personal note",
    ordinal: 31,
    href: `/exam/${session}?position=31`,
  });
  expect(
    exported.entries.find(
      (entry: { versionId: string }) => entry.versionId === second,
    ),
  ).not.toHaveProperty("href");
  expect(JSON.stringify(exported)).not.toContain("unrelated");
  expect(JSON.stringify(exported)).not.toContain("javascript:");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).toBe(
    before,
  );
  await expect(
    page.getByRole("link", { name: "Mở vị trí đã lưu" }),
  ).toHaveAttribute("href", `/exam/${session}?position=31`);
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
  await page.getByRole("combobox").selectOption("saved");
  await expect(
    page.getByRole("heading", { name: "DEMO bookmark" }),
  ).toBeVisible();
  await expect(
    page.getByText("DEMO personal note", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("combobox").selectOption("note");
  await expect(
    page.getByText("DEMO personal note", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "DEMO bookmark" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Đọc lại trên thiết bị" }).click();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).toBe(
    before,
  );
  await page.evaluate(
    ({ key }) => {
      const data = JSON.parse(localStorage.getItem(key)!);
      localStorage.setItem(
        key,
        JSON.stringify({ ...data, note: "DEMO changed same tab" }),
      );
      window.dispatchEvent(new Event("reading-study-changed"));
    },
    { key },
  );
  await expect(
    page.getByText("DEMO changed same tab", { exact: true }),
  ).toBeVisible();
  const otherTab = await page.context().newPage();
  await otherTab.goto(origin + "/__study-notebook");
  await otherTab.evaluate(
    ({ key }) => {
      const data = JSON.parse(localStorage.getItem(key)!);
      localStorage.setItem(
        key,
        JSON.stringify({ ...data, note: "DEMO changed cross tab" }),
      );
    },
    { key },
  );
  await expect(
    page.getByText("DEMO changed cross tab", { exact: true }),
  ).toBeVisible();
  await otherTab.close();
  await page.getByRole("combobox").selectOption("all");
  await expect(
    page.getByText("Ghi chú gắn với phiên bản đề tại thời điểm lưu.", {
      exact: true,
    }),
  ).toHaveCount(3);
  await expect(page.getByText(second, { exact: true })).toHaveCount(0);
  await expect(
    page.getByText("DEMO legacy quote", { exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("handles denied storage without losing the recoverable UI", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Denied", "SecurityError");
      },
    });
  });
  await page.goto(origin + "/__study-notebook");
  await expect(page.getByText(/Chưa đọc được đầy đủ/)).toBeVisible();
  await expect(page.getByText(/Chưa có câu hỏi/)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Xuất ghi chú thiết bị" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Đọc lại trên thiết bị" }).click();
  expect(errors).toEqual([]);
});

test("wraps long notes at mobile width in dark mode", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(
    ({ key }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          note: "DEMO".repeat(1000),
          saved: true,
          title: "DEMO".repeat(40),
          clips: [{ quote: "DEMO".repeat(500), style: "highlight" }],
        }),
      );
    },
    { key },
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(origin + "/__study-notebook");
  await expect(
    page.getByText("1 mục trên thiết bị", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
