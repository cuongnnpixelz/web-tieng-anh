import { defineConfig, devices } from "@playwright/test";

const port = 3101;
const origin = "http://127.0.0.1:" + port;
const nativeLearning = process.env.E2E_LEARNING_NATIVE === "1" || process.env.E2E_13R_EMPTY === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: origin, trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testMatch: "**/foundation.spec.ts",
    },
    {
      name: "reading-native",
      use: { ...devices["Desktop Chrome"] },
      testMatch: "**/reading-native.spec.ts",
    },
    {
      name: "learning-native",
      use: { ...devices["Desktop Chrome"] },
      testMatch: ["**/learning-native.spec.ts", "**/final-audit.spec.ts"],
    },
  ],
  webServer: {
    command: "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port " + port,
    url: origin,
    env: {
      APP_ORIGIN: origin,
      DATABASE_APP_URL: nativeLearning ? process.env.READING_07R_DATABASE_APP_URL ?? "" : "",
      DATABASE_AUTHOR_URL: nativeLearning ? process.env.DATABASE_AUTHOR_URL ?? "" : "",
      CSRF_SECRET: nativeLearning ? process.env.READING_07R_CSRF ?? "" : "",
      READING_MEDIA_DIR: nativeLearning ? process.env.E2E_OWNER_MEDIA_DIR ?? "" : "",
      LEGACY_OWNER_AUTH_USER_ID: "",
      OWNER_AUTH_USER_ID: "",
    },
    reuseExistingServer: false,
    timeout: 60000,
  },
});
