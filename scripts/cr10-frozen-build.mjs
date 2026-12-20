import {
  cp,
  mkdir,
  readFile,
  readdir,
  writeFile,
  lstat,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { repoRoot } from "./cr10-test-config.mjs";

const artifactBase = resolve(repoRoot, ".local-run/cr10-builds");
export function frozenBuildRoot() {
  if (!process.env.CR10_BUILD_ROOT) return repoRoot;
  const root = resolve(repoRoot, process.env.CR10_BUILD_ROOT);
  const child = relative(artifactBase, root);
  if (!child || child.startsWith("..") || /^[A-Za-z]:/.test(child))
    throw Error(
      "CR10_BUILD_ROOT must name a frozen app inside .local-run/cr10-builds",
    );
  return root;
}

export async function artifactFingerprint(root) {
  const hash = createHash("sha256");
  async function visit(directory, prefix = "") {
    for (const entry of (
      await readdir(directory, { withFileTypes: true })
    ).sort((a, b) => a.name.localeCompare(b.name))) {
      if (
        !prefix &&
        [
          "cache",
          "dev",
          "diagnostics",
          "types",
          "trace",
          "trace-build",
          "lock",
        ].includes(entry.name)
      )
        continue;
      const path = join(directory, entry.name);
      const label = prefix + entry.name;
      if (entry.isSymbolicLink())
        throw Error("Unexpected link in frozen artifact");
      if (entry.isDirectory()) await visit(path, label + "/");
      else {
        hash.update(label + "\0");
        hash.update(await readFile(path));
      }
    }
  }
  await visit(join(root, ".next"));
  for (const name of ["package.json", "next.config.mjs"])
    hash.update(await readFile(join(root, name)));
  return hash.digest("hex");
}

export async function applicationFingerprint() {
  const hash = createHash("sha256");
  async function visit(path, label) {
    const info = await lstat(path);
    if (info.isDirectory()) {
      for (const entry of (await readdir(path)).sort())
        await visit(join(path, entry), label + "/" + entry);
    } else {
      hash.update(label + "\0");
      hash.update(await readFile(path));
    }
  }
  for (const name of [
    "src",
    "contracts",
    "supabase/migrations",
    "package.json",
    "package-lock.json",
    "next.config.ts",
    "tsconfig.json",
  ])
    await visit(join(repoRoot, name), name);
  return hash.digest("hex");
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const sourceId = (
    await readFile(join(repoRoot, ".next/BUILD_ID"), "utf8")
  ).trim();
  if (!/^[A-Za-z0-9_-]+$/.test(sourceId)) throw Error("Invalid build ID");
  const target = join(artifactBase, sourceId + "-" + Date.now());
  try {
    await lstat(target);
    throw Error(
      "Frozen target already exists; reuse its manifest instead of overwriting",
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  await mkdir(target, { recursive: true });
  await cp(join(repoRoot, ".next"), join(target, ".next"), {
    recursive: true,
    dereference: true,
    filter: (source) =>
      !/^(cache|dev|diagnostics)(?:[\\/]|$)/.test(
        relative(join(repoRoot, ".next"), source),
      ),
  });
  // No .env file is copied. Runtime connections come only from the isolated
  // test config; modules resolve through the repository parent.
  await cp(join(repoRoot, "package.json"), join(target, "package.json"));
  await writeFile(
    join(target, "next.config.mjs"),
    "export default { poweredByHeader: false };\n",
  );
  if (
    (await readFile(join(repoRoot, ".next/BUILD_ID"), "utf8")).trim() !==
    sourceId
  )
    throw Error("Source build changed while copying");
  const manifest = {
    buildId: sourceId,
    root: relative(repoRoot, target).replaceAll("\\", "/"),
    sha256: await artifactFingerprint(target),
    sourceSha256: await applicationFingerprint(),
  };
  await mkdir(join(repoRoot, "artifacts/CR10/browser"), { recursive: true });
  await writeFile(
    join(repoRoot, "artifacts/CR10/browser/frozen-build.json"),
    JSON.stringify(manifest, null, 2),
  );
  console.log(JSON.stringify(manifest));
}
