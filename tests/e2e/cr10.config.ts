import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";
export default defineConfig({
  testDir: ".",
  testMatch: /cr10.*\.spec\.ts/,
  workers: 1,
  retries: 0,
  updateSnapshots: process.env.CR10_BASELINE === "1" ? "all" : "none",
  snapshotPathTemplate: "{testDir}/cr10-visual-snapshots/{arg}{ext}",
  timeout: 90000,
  expect: { timeout: 15000 },
  outputDir: process.env.CR10_EVIDENCE_DIR
    ? resolve(process.cwd(), process.env.CR10_EVIDENCE_DIR, "test-results")
    : "../../artifacts/CR10/test-results",
  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: resolve(
          process.cwd(),
          process.env.CR10_REPORT ?? "artifacts/CR10/round.json",
        ),
      },
    ],
  ],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:3160",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
