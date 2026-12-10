import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const target = new URL(process.env.APP_ORIGIN ?? "http://127.0.0.1:3000");
const loopback = ["localhost", "127.0.0.1", "[::1]"];
const appDatabase =
  process.env.DATABASE_APP_URL && new URL(process.env.DATABASE_APP_URL);
const authorDatabase =
  process.env.DATABASE_AUTHOR_URL && new URL(process.env.DATABASE_AUTHOR_URL);
if (
  process.env.READING_SEED_LOCAL !== "1" ||
  process.env.NODE_ENV === "production" ||
  !loopback.includes(target.hostname) ||
  !appDatabase ||
  !authorDatabase ||
  !loopback.includes(appDatabase.hostname) ||
  !loopback.includes(authorDatabase.hostname) ||
  appDatabase.port !== authorDatabase.port ||
  appDatabase.pathname !== authorDatabase.pathname
) {
  throw new Error(
    "Enable READING_SEED_LOCAL=1 and use disposable PostgreSQL and website loopback endpoints.",
  );
}

const cookies = new Map();
let csrf;
async function api(path, body, key) {
  const headers = {
    Cookie: [...cookies].map(([name, value]) => name + "=" + value).join("; "),
  };
  if (body !== undefined)
    Object.assign(headers, {
      Origin: target.origin,
      "Content-Type": "application/json",
      "X-CSRF-Token": csrf,
      ...(key ? { "Idempotency-Key": key } : {}),
    });
  const response = await fetch(new URL("/api/v1" + path, target), {
    method: body === undefined ? "GET" : "POST",
    headers,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(";", 1)[0];
    const split = pair.indexOf("=");
    const [name, value] = [pair.slice(0, split), pair.slice(split + 1)];
    if (value) cookies.set(name, value);
    else cookies.delete(name);
  }
  if (!response.ok) throw new Error(path + " returned HTTP " + response.status);
  return response.json();
}
csrf = (await api("/exam-sessions/csrf")).csrfToken;

for (const file of [
  "templates/reading-import-example.json",
  "tests/fixtures/reading-full-demo.json",
]) {
  const body = await readFile(file);
  const seedKey = "seed-" + createHash("sha256").update(body).digest("hex");
  const job = await api("/admin/imports", body, seedKey);
  if (job.status === "invalid")
    throw new Error(
      file +
        " failed validation: " +
        JSON.stringify(
          job.issues
            .filter((issue) => issue.severity === "error")
            .map(({ code, fieldPath }) => ({ code, fieldPath })),
        ),
    );
  let version = await api("/admin/imports/" + job.id + "/draft", "{}", seedKey);
  if (version.status === "archived") {
    console.log(file + " already imported as archived version " + version.id);
    continue;
  }
  const revision = JSON.stringify({ revision: version.revision });
  if (version.status === "draft") {
    const checked = await api(
      "/admin/versions/" + version.id + "/validate",
      revision,
      seedKey + "-validate",
    );
    version = checked.version;
  }
  if (version.status === "ready")
    version = await api(
      "/admin/versions/" + version.id + "/publish",
      revision,
      seedKey + "-publish",
    );
  if (version.status !== "published")
    throw new Error(file + " did not reach Published.");
  const content = await api("/tests/" + version.testId + "/content");
  if (content.test.versionId !== version.id)
    throw new Error(file + " published version does not match API.");
  console.log(
    file +
      " → Published " +
      version.id +
      " (" +
      content.questions.length +
      " questions)",
  );
}
