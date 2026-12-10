import { expect, test } from "@playwright/test";

test("home opens the personal Dashboard at desktop and mobile sizes", async ({
  page,
}) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 360, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("heading", { name: "Không gian học tập cá nhân" }),
    ).toBeVisible();
    expect(await page.evaluate(() =>
      document.documentElement.scrollWidth <= window.innerWidth,
    )).toBe(true);
    await expect(page.getByLabel("Email")).toHaveCount(0);
    for (const path of ["/login", "/register", "/auth/callback", "/api/v1/auth/login"]) {
      expect((await page.request.get(path)).status()).toBe(404);
    }
  }
});

test("local management opens directly and refuses non-local requests", async ({
  page,
  request,
}) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Quản lý ngân hàng đề" })).toBeVisible();
  expect((await request.get("/api/v1/me")).status()).toBe(503);
  expect((await request.get("/", { headers: { Host: "external.example:3101" } })).status()).toBe(403);
  expect((await request.post("/api/v1/admin/collections", {
    headers: { Origin: "http://127.0.0.1:3102" },
    data: { slug: "blocked", title: "Blocked" },
  })).status()).toBe(403);
  expect((await request.get("/api/v1/me", {
    headers: { "Sec-Fetch-Site": "cross-site" },
  })).status()).toBe(403);
});
