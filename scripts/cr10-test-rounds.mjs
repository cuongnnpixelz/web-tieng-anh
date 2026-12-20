// Run only after parent freeze/build. Baseline is separate from final acceptance.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, writeFile, readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { loadCr10Config, repoRoot } from "./cr10-test-config.mjs";
import {
  frozenBuildRoot,
  artifactFingerprint,
  applicationFingerprint,
} from "./cr10-frozen-build.mjs";
import { join } from "node:path";

process.chdir(repoRoot);
const { cfg, path: envFile } = await loadCr10Config();
const origin = "http://127.0.0.1:3160";
const revalidateBaseline = process.env.CR10_REVALIDATE_BASELINE === "1";
const baseline = process.env.CR10_BASELINE === "1" || revalidateBaseline;
if (revalidateBaseline && process.env.CR10_BASELINE === "1")
  throw Error(
    "Revalidation must compare existing snapshots without updating them",
  );
const production = process.argv.includes("--production");
const verifyCurrentCatalog = process.env.CR10_FINAL_CATALOG === "1";
if (verifyCurrentCatalog && (!production || baseline))
  throw Error(
    "Final catalog verification requires comprehensive production rounds",
  );
const buildRoot = frozenBuildRoot();
const buildIdPath = join(buildRoot, ".next/BUILD_ID");
const artifactHash = production ? await artifactFingerprint(buildRoot) : null;
const sourceHash = await applicationFingerprint();
if (baseline && !production)
  throw Error("Visual baselines require a production build.");
const buildId = production
  ? (await readFile(buildIdPath, "utf8")).trim()
  : null;
let frozenBaseline;
async function verifyVisualBaseline() {
  if (!production || baseline) return;
  const raw = await readFile(
    "artifacts/CR10/browser/visual-baseline-manifest.json",
    "utf8",
  );
  const manifest = JSON.parse(raw);
  if (manifest.buildId !== buildId || manifest.snapshots?.length !== 16)
    throw Error(
      "Expected the 16-image baseline for this frozen production build",
    );
  for (const snapshot of manifest.snapshots) {
    if (
      !/^part[67]-(1440|768|390)-(light|dark)(-questions)?\.png$/.test(
        snapshot.filename,
      )
    )
      throw Error("Unexpected visual baseline filename");
    const hash = createHash("sha256")
      .update(
        await readFile("tests/e2e/cr10-visual-snapshots/" + snapshot.filename),
      )
      .digest("hex");
    if (hash !== snapshot.sha256)
      throw Error("Visual baseline changed during acceptance");
  }
  const hash = createHash("sha256").update(raw).digest("hex");
  if (frozenBaseline && frozenBaseline !== hash)
    throw Error("Visual baseline manifest changed during acceptance");
  frozenBaseline = hash;
}
const rounds = baseline ? 1 : Number(process.env.CR10_ROUNDS || "2");
if (!Number.isInteger(rounds) || rounds < 1 || rounds > 2)
  throw Error("Expected one or two rounds");
await mkdir("artifacts/CR10/browser", { recursive: true });
const results = [];
const evidenceRun = Date.now().toString();
const summary = `artifacts/CR10/browser/${baseline ? "baseline-rounds" : "final-rounds"}.json`;
const persist = () => writeFile(summary, JSON.stringify(results, null, 2));

async function runStep(result, name, args, env = {}) {
  const label = baseline ? "baseline" : "round-" + result.round;
  const logPath = `artifacts/CR10/browser/${label}-${name}.log`;
  console.log(`CR10 ${label}: ${name} starting`);
  const start = Date.now();
  const log = createWriteStream(logPath);
  const child = spawn(process.execPath, args, {
    cwd: repoRoot,
    env: {
      ...process.env,
      AI_DEFAULT_PROVIDER: "mock",
      AI_EXPLANATION_MOCK: "1",
      AI_ALLOW_CONTENT: "0",
      DICTIONARY_PROVIDER: "mock",
      DICTIONARY_ALLOW_PAID: "0",
      AI_GROQ_ENABLED: "0",
      AI_GROQ_API_KEY: "",
      GROQ_API_KEY: "",
      AI_DEEPSEEK_ENABLED: "0",
      AI_DEEPSEEK_API_KEY: "",
      DEEPSEEK_API_KEY: "",
      AI_GEMINI_ENABLED: "0",
      AI_GEMINI_API_KEY: "",
      GEMINI_API_KEY: "",
      GOOGLE_API_KEY: "",
      ...env,
    },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (data) => {
    process.stdout.write(data);
    log.write(data);
  });
  child.stderr.on("data", (data) => {
    process.stderr.write(data);
    log.write(data);
  });
  const code = await new Promise((resolve, reject) => {
    child.once("exit", resolve);
    child.once("error", reject);
  });
  log.end();
  result.steps.push({
    name,
    code,
    durationMs: Date.now() - start,
    log: logPath,
  });
  result.code = code;
  await persist();
  if (code !== 0) throw Error(`CR10 ${name} failed with exit ${code}`);
}

for (let round = 1; round <= rounds; round++) {
  await verifyVisualBaseline();
  if ((await applicationFingerprint()) !== sourceHash)
    throw Error("Application source changed during acceptance");
  if (
    await fetch(origin).then(
      () => true,
      () => false,
    )
  )
    throw Error(
      "Port 3160 is already in use; stop only the CR10 test server first.",
    );
  if (production && (await readFile(buildIdPath, "utf8")).trim() !== buildId)
    throw Error("Build changed during acceptance");
  const label = baseline ? "baseline" : "round-" + round;
  const log = createWriteStream(`artifacts/CR10/browser/server-${label}.log`);
  const server = spawn(
    process.execPath,
    ["scripts/cr10-test-server.mjs", ...(production ? ["--production"] : [])],
    {
      env: { ...process.env, CR10_ENV_FILE: envFile },
      stdio: ["ignore", "pipe", "pipe", "ipc"],
      windowsHide: true,
    },
  );
  server.stdout.pipe(log);
  server.stderr.pipe(log);
  let exited = false;
  server.once("exit", () => {
    exited = true;
  });
  const started = Date.now();
  const result = {
    round,
    status: "running",
    code: null,
    durationMs: 0,
    buildId,
    artifactSha256: artifactHash,
    sourceSha256: sourceHash,
    visualMode: revalidateBaseline
      ? "baseline-compare-no-update"
      : baseline
        ? "baseline-update-once"
        : "compare-no-update",
    baselineManifestSha256: frozenBaseline,
    evidenceDirectory: `artifacts/CR10/browser/runs/${evidenceRun}/${label}`,
    steps: [],
  };
  results.push(result);
  await persist();
  try {
    const readyDeadline = Date.now() + 60000;
    while (true) {
      if (exited) throw Error("CR10 server exited before ready");
      if (
        await fetch(origin + "/api/v1/tests").then(
          (response) => response.ok,
          () => false,
        )
      )
        break;
      if (Date.now() > readyDeadline)
        throw Error("CR10 server readiness timed out");
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await runStep(
      result,
      "playwright",
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        "--config",
        "tests/e2e/cr10.config.ts",
      ],
      {
        CR10_ENV_FILE: envFile,
        CR10_EVIDENCE_DIR: result.evidenceDirectory,
        CR10_VISUAL: "1",
        CR10_REPORT: `artifacts/CR10/browser/${baseline ? "baseline" : "final-round-" + round}.json`,
      },
    );
    if (baseline) {
      const snapshots = [];
      for (const filename of (await readdir("tests/e2e/cr10-visual-snapshots"))
        .filter((name) => name.endsWith(".png"))
        .sort())
        snapshots.push({
          filename,
          sha256: createHash("sha256")
            .update(
              await readFile("tests/e2e/cr10-visual-snapshots/" + filename),
            )
            .digest("hex"),
        });
      await writeFile(
        "artifacts/CR10/browser/visual-baseline-manifest.json",
        JSON.stringify({ buildId, snapshots }, null, 2),
      );
    } else {
      // Sequential: no browser/Mock window overlaps native security HTTP tests.
      await runStep(
        result,
        "vitest-native",
        [
          "node_modules/vitest/vitest.mjs",
          "run",
          "--reporter=default",
          "--reporter=json",
          `--outputFile.json=artifacts/CR10/browser/${label}-vitest.json`,
        ],
        {
          E2E_CONTENT_PG_OWNER_URL: cfg.owner,
          E2E_12R_BENCHMARK: "1",
          E2E_CONTENT_NATIVE_HTTP: "1",
          CR10_NATIVE_ENV_FILE: envFile,
          CR10_NATIVE_ORIGIN: origin,
          CR10_BUILD_ROOT: buildRoot,
        },
      );
      const unit = JSON.parse(
        await readFile(`artifacts/CR10/browser/${label}-vitest.json`, "utf8"),
      );
      if (unit.numPendingTests || unit.numTodoTests)
        throw Error("Comprehensive native Vitest run skipped tests");
      result.vitest = {
        passed: unit.numPassedTests,
        failed: unit.numFailedTests,
        skipped: unit.numPendingTests ?? 0,
      };
      await runStep(result, "typecheck", [
        "node_modules/typescript/bin/tsc",
        "--noEmit",
        "--pretty",
        "false",
      ]);
      await runStep(result, "lint", [
        "node_modules/eslint/bin/eslint.js",
        "src",
        "tests",
        "*.mjs",
        "*.ts",
        "scripts/cr10-test-*.mjs",
      ]);
      await runStep(result, "ocr-audit", [
        "--test",
        "scripts/cr10-ocr-audit.test.mjs",
      ]);
      await runStep(
        result,
        "bundle-check",
        ["tests/security/bundle-check.mjs"],
        { CR10_BUILD_ROOT: buildRoot },
      );
      if (verifyCurrentCatalog) {
        await runStep(result, "current-catalog-read-only", [
          "scripts/cr10-ocr-verify-current.mjs",
        ]);
        const catalog = JSON.parse(
          await readFile("artifacts/CR10/ocr-verification.json", "utf8"),
        );
        if (catalog.status !== "PASS_CURRENT_CATALOG_DETECTED_RISKS")
          throw Error(
            "Current catalog did not pass its source/integrity checks",
          );
        result.catalogFingerprint = catalog.catalogFingerprint;
        result.catalogVersions = catalog.versions;
      }
      if (
        production &&
        ((await readFile(buildIdPath, "utf8")).trim() !== buildId ||
          (await artifactFingerprint(buildRoot)) !== artifactHash)
      )
        throw Error("Build changed during final checks");
      await verifyVisualBaseline();
      if ((await applicationFingerprint()) !== sourceHash)
        throw Error("Application source changed during final checks");
    }
    result.code = 0;
  } catch (error) {
    result.status = "failed";
    result.code = result.code || 1;
    result.error = error.message;
    console.error(error.message);
    process.exitCode = result.code;
  } finally {
    const teardownStart = Date.now();
    // Stop over the private IPC channel to the wrapper we created. It already
    // owns the Next process handle; no cross-process enumeration/taskkill.
    if (!exited && server.connected) server.send({ type: "cr10-stop" });
    log.end();
    const stopDeadline = Date.now() + 10000;
    while (
      await fetch(origin).then(
        () => true,
        () => false,
      )
    ) {
      if (Date.now() > stopDeadline) {
        result.status = "failed";
        result.code = 1;
        result.error = "CR10 server did not stop";
        process.exitCode = 1;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    result.teardown = {
      code: result.error === "CR10 server did not stop" ? 1 : 0,
      durationMs: Date.now() - teardownStart,
    };
    result.durationMs = Date.now() - started;
    if (result.code === 0) result.status = "passed";
    await persist();
  }
  if (result.code !== 0) break;
}
