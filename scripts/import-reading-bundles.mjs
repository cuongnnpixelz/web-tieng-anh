import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const args = process.argv.slice(2);
const publish = args.includes("--publish");
const files = args.filter((arg) => arg !== "--publish");
const origin = new URL(process.env.READING_IMPORT_ORIGIN || process.env.APP_ORIGIN);
if (!files.length || !["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname))
  throw Error("Pass reviewed bundle files and a loopback READING_IMPORT_ORIGIN.");
const cookies = new Map();
let csrf;
async function api(path, body, key) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(new URL("/api/v1" + path, origin), {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Cookie: [...cookies].map(([k, v]) => k + "=" + v).join("; "),
        ...(body === undefined ? {} : {
          Origin: origin.origin,
          "Content-Type": "application/json",
          "X-CSRF-Token": csrf,
          "Idempotency-Key": key,
        }),
      },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(120000),
    });
    for (const line of response.headers.getSetCookie()) {
      const pair = line.split(";", 1)[0];
      const at = pair.indexOf("=");
      cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    if (response.status === 429) {
      console.log("Rate limit reached; waiting before retry.");
      await delay(55000);
      continue;
    }
    const result = await response.json();
    if (!response.ok) throw Error(path + ": " + response.status + " " + JSON.stringify(result));
    return result;
  }
  throw Error("Rate limit retries exhausted.");
}
csrf = (await api("/exam-sessions/csrf")).csrfToken;
for (const file of files) {
  const bytes = await readFile(file);
  const input = JSON.parse(bytes);
  const content = input.content ?? input;
  const fingerprint = createHash("sha256").update(bytes).digest("hex");
  const key = "bundle-" + fingerprint;
  const job = await api("/admin/imports", bytes, key);
  if (job.status === "invalid")
    throw Error(file + " invalid: " + JSON.stringify(job.issues.filter((i) => i.severity === "error")));
  let version = await api("/admin/imports/" + job.id + "/draft", "{}", key + "-draft");
  const revision = JSON.stringify({ revision: version.revision });
  if (version.status === "draft") {
    const checked = await api("/admin/versions/" + version.id + "/validate", revision, key + "-validate");
    version = checked.version;
    const errors = checked.issues.filter((i) => i.severity === "error");
    if (errors.length) throw Error(JSON.stringify(errors));
  }
  if (publish && version.status === "ready")
    version = await api("/admin/versions/" + version.id + "/publish", revision, key + "-publish");
  if (!['ready', 'published'].includes(version.status)) throw Error("Unexpected version status: " + version.status);
  const result = { file, fingerprint, jobId: job.id, versionId: version.id,
    testId: version.testId, status: version.status, title: content.test.title,
    examYear: content.test.examYear, questions: content.questions.length };
  await writeFile(file + ".receipt.json", JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result));
}
