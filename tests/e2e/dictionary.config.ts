import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.CR09_BASE_URL ?? "http://127.0.0.1:3159";
const address = new URL(baseURL);
if (!["127.0.0.1", "localhost", "[::1]"].includes(address.hostname)) {
  throw new Error("CR09 browser tests require an isolated loopback app.");
}

export default defineConfig({
  testDir: ".",
  testMatch: "dictionary.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  outputDir: "../../test-results/dictionary",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "dictionary-chromium", use: devices["Desktop Chrome"] }],
  // The orchestrator starts the explicitly isolated app/database, never this suite.
  webServer: undefined,
});
