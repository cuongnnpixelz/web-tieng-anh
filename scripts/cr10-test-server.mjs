import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadCr10Config, repoRoot } from "./cr10-test-config.mjs";
import { frozenBuildRoot } from "./cr10-frozen-build.mjs";
const { cfg } = await loadCr10Config();
const env = {
  ...process.env,
  APP_ORIGIN: "http://127.0.0.1:3160",
  DATABASE_APP_URL: cfg.app,
  DATABASE_AUTHOR_URL: cfg.author,
  DATABASE_WORKER_URL: cfg.worker,
  READING_07R_OWNER_URL: cfg.owner,
  READING_07R_DATABASE_APP_URL: cfg.app,
  CSRF_SECRET: randomBytes(32).toString("hex"),
  AI_DEFAULT_PROVIDER: "mock",
  AI_EXPLANATION_MOCK: "1",
  AI_AUTO_APPROVE: "1",
  AI_ALLOW_CONTENT: "0",
  DICTIONARY_AI_ENABLED: "1",
  DICTIONARY_PROVIDER: "mock",
  DICTIONARY_ALLOW_PAID: "0",
  E2E_LEARNING_NATIVE: "1",
  GROQ_API_KEY: "",
  DEEPSEEK_API_KEY: "",
  GEMINI_API_KEY: "",
  GOOGLE_API_KEY: "",
};
env.AI_MOCK_REQUESTS_PER_MINUTE = "120";
env.READING_MEDIA_DIR = join(tmpdir(), "toeic-cr10-security-media");
for (const provider of ["GROQ", "DEEPSEEK", "GEMINI"]) {
  env["AI_" + provider + "_ENABLED"] = "0";
  env["AI_" + provider + "_API_KEY"] = "";
}
const child = spawn(
  process.execPath,
  [
    join(repoRoot, "node_modules/next/dist/bin/next"),
    process.argv.includes("--production") ? "start" : "dev",
    ...(process.argv.includes("--production") ? [frozenBuildRoot()] : []),
    "--hostname",
    "127.0.0.1",
    "--port",
    "3160",
  ],
  { cwd: repoRoot, env, stdio: "inherit", windowsHide: true },
);
console.log(
  "CR10 isolated server starting; providers=mock; mockQuota=120/min; media=temp",
);
process.stdin.setEncoding("utf8");
process.stdin.on("data", (data) => {
  if (data.trim() === "stop") child.kill("SIGTERM");
});
process.on("message", (message) => {
  if (message?.type === "cr10-stop") child.kill("SIGTERM");
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => {
  process.stdin.pause();
  if (process.connected) process.disconnect();
  process.exitCode = code || 0;
});
