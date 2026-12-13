import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = fileURLToPath(new URL("../", import.meta.url));
export async function loadCr10Config() {
  const path = resolve(
    repoRoot,
    process.env.CR10_ENV_FILE || ".local-run/cr10-test-env.json",
  );
  const cfg = JSON.parse(await readFile(path, "utf8"));
  if (!/^reading_cr10_[a-z0-9_]+$/i.test(cfg.dbName))
    throw Error("Isolated acceptance database required");
  let databasePort;
  for (const key of ["owner", "app", "author", "worker"]) {
    let url;
    try {
      url = new URL(cfg[key]);
    } catch {
      throw Error("Missing or invalid isolated database configuration");
    }
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/" + cfg.dbName ||
      (databasePort !== undefined && databasePort !== url.port)
    )
      throw Error(
        "All CR10 connections must use loopback and the same dedicated database",
      );
    databasePort = url.port;
  }
  return { cfg, path };
}
