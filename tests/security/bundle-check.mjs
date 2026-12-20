import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const needles = [
  "DATABASE_APP_URL",
  "DATABASE_AUTHOR_URL",
  "DATABASE_WORKER_URL",
  "CSRF_SECRET",
  "LEGACY_OWNER_AUTH_USER_ID",
  "reading.personal_access",
  "reading.initialize_personal_actor",
  "SUPABASE_STORAGE_SERVER_KEY",
  "reading.auth_subject",
  "reading.answer_keys",
  "reading.exam_score_claim",
  "reading.exam_review_window",
  "reading.ai_explanations",
  "api.groq.com",
  "api.deepseek.com",
  "generativelanguage.googleapis.com",
  "The clause uses a comparative followed by than.",
  "Full Reading structure fixture",
  ...[
    "CSRF_SECRET",
    "AUTH_CSRF_SECRET",
    "FOUNDATION_BUNDLE_CANARY",
    "AI_GROQ_API_KEY",
    "AI_DEEPSEEK_API_KEY",
    "AI_GEMINI_API_KEY",
  ]
    .map((name) => process.env[name])
    .filter((value) => value && value.length >= 12),
];

async function inspect(directory) {
  let checked = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      checked += await inspect(file);
    } else if (/\.(?:js|map)$/.test(file)) {
      const content = await readFile(file, "utf8");
      if (needles.some((needle) => content.includes(needle))) {
        throw new Error("Server-only marker found in a client asset: " + file);
      }
      checked++;
    }
  }
  return checked;
}

const total = await inspect(
  path.join(process.env.CR10_BUILD_ROOT ?? process.cwd(), ".next/static"),
);
if (!total)
  throw new Error("Build the application before scanning client assets.");
console.log("Checked " + total + " client assets for server-only markers.");
