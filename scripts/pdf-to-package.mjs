#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";

const windowsPython =
  "C:\\Users\\ACER\\AppData\\Local\\Programs\\Python\\Python312\\python.exe";
const pythonExe =
  process.env.PYTHON_EXE ||
  (process.platform === "win32" && existsSync(windowsPython)
    ? windowsPython
    : "python");

const rawArgs = process.argv.slice(2);
const validateOutput = rawArgs.includes("--validate");
const forwardArgs = rawArgs.filter((arg) => arg !== "--validate");

const pipelinePath = path.resolve("scripts/pdf-to-package/pipeline.py");
const result = spawnSync(pythonExe, [pipelinePath, ...forwardArgs], {
  encoding: "utf8",
  stdio: ["inherit", "pipe", "inherit"],
});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

process.stdout.write(result.stdout);

if (validateOutput) {
  const report = JSON.parse(result.stdout);
  if (report.packagePath) {
    const schema = JSON.parse(
      readFileSync("contracts/reading-import.schema.json", "utf8"),
    );
    const ajv = new Ajv2020({ allErrors: true });
    ajv.addFormat("uuid", /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i);
    const validate = ajv.compile(schema);
    const pkg = JSON.parse(readFileSync(report.packagePath, "utf8"));
    if (!validate(pkg)) {
      console.error("Schema validation failed:", validate.errors);
      process.exit(1);
    }
    console.error(`Schema validated OK: ${report.packagePath}`);
  }
}
