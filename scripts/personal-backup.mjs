import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  stat,
  writeFile,
} from "node:fs/promises";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import pg from "pg";

const [operation, location] = process.argv.slice(2);
const {
  READING_BACKUP_DATABASE_URL,
  READING_MEDIA_DIR,
  READING_POSTGRES_BIN,
  READING_RESTORE_MEDIA_DIR,
} = process.env;
if (
  !READING_BACKUP_DATABASE_URL ||
  !location ||
  !["backup", "restore-test"].includes(operation)
)
  throw Error(
    "Use backup or restore-test with a folder and READING_BACKUP_DATABASE_URL.",
  );
const address = new URL(READING_BACKUP_DATABASE_URL);
if (
  !["127.0.0.1", "localhost", "[::1]"].includes(address.hostname) ||
  !["postgres:", "postgresql:"].includes(address.protocol)
)
  throw Error("Use a loopback PostgreSQL connection.");
const folder = resolve(location);
const boundary = relative(process.cwd(), folder);
if (
  boundary === "" ||
  (!isAbsolute(boundary) && boundary !== ".." && !/^[.][.][\\/]/.test(boundary))
)
  throw Error("Use a backup folder outside the repository.");
const file = join(folder, "reading.dump");
const mediaName = /^[a-f0-9-]{36}\.(png|jpeg|webp)$/;
const database = decodeURIComponent(address.pathname.slice(1));
const env = {
  ...process.env,
  PGHOST: address.hostname.replace(/^\[|\]$/g, ""),
  PGPORT: address.port || "5432",
  PGUSER: decodeURIComponent(address.username),
  PGPASSWORD: decodeURIComponent(address.password),
};
const bin = READING_POSTGRES_BIN ? resolve(READING_POSTGRES_BIN) : "";
function command(program, args) {
  const executable = bin
    ? join(bin, program + (process.platform === "win32" ? ".exe" : ""))
    : program;
  const result = spawnSync(executable, args, {
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.error || result.status !== 0) throw Error(program + " failed.");
}
async function hash(path) {
  const sum = createHash("sha256");
  for await (const chunk of createReadStream(path)) sum.update(chunk);
  return sum.digest("hex");
}
const client = new pg.Client({ connectionString: address.href });
if (operation === "backup") {
  if (READING_MEDIA_DIR && !isAbsolute(READING_MEDIA_DIR))
    throw Error("Use an absolute media folder.");
  await client.connect();
  try {
    // Export a consistent snapshot and use it in both the dump and media manifest.
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const {
      rows: [{ snapshot }],
    } = await client.query("SELECT pg_export_snapshot() AS snapshot");
    const { rows } = await client.query(
      "SELECT object_key,sha256 FROM reading.media_assets WHERE scan_state='accepted' ORDER BY object_key",
    );
    if (rows.length && !READING_MEDIA_DIR)
      throw Error(
        "Configure a filesystem media mirror containing the registered objects.",
      );
    await mkdir(folder);
    await mkdir(join(folder, "media"));
    command("pg_dump", [
      "--format=custom",
      "--schema=reading",
      "--no-password",
      "--snapshot=" + snapshot,
      "--file=" + file,
      "--dbname=" + database,
    ]);
    const media = [];
    for (const asset of rows) {
      if (!mediaName.test(asset.object_key))
        throw Error("Unexpected object key.");
      const target = join(folder, "media", asset.object_key);
      await copyFile(join(READING_MEDIA_DIR, asset.object_key), target);
      if ((await hash(target)) !== asset.sha256)
        throw Error("Media checksum mismatch.");
      media.push({ name: asset.object_key, sha256: asset.sha256 });
    }
    await writeFile(
      join(folder, "manifest.json"),
      JSON.stringify(
        { version: 1, databaseSha256: await hash(file), media },
        null,
        2,
      ),
      { flag: "wx" },
    );
    await client.query("COMMIT");
  } finally {
    await client.end();
  }
  console.log("Backup created in", folder);
} else {
  const manifest = JSON.parse(
    await readFile(join(folder, "manifest.json"), "utf8"),
  );
  if (
    manifest.version !== 1 ||
    !Array.isArray(manifest.media) ||
    manifest.databaseSha256 !== (await hash(file))
  )
    throw Error("Invalid backup checksum.");
  const mediaFiles = new Set(await readdir(join(folder, "media")));
  for (const asset of manifest.media) {
    if (
      typeof asset?.name !== "string" ||
      asset.name !== basename(asset.name) ||
      !mediaName.test(asset.name) ||
      !mediaFiles.delete(asset.name) ||
      (await hash(join(folder, "media", asset.name))) !== asset.sha256
    )
      throw Error("Invalid media archive.");
  }
  if (mediaFiles.size) throw Error("Unexpected media files.");
  if (
    manifest.media.length &&
    (!READING_RESTORE_MEDIA_DIR || !isAbsolute(READING_RESTORE_MEDIA_DIR))
  )
    throw Error("Set a new absolute READING_RESTORE_MEDIA_DIR.");
  if (
    READING_RESTORE_MEDIA_DIR &&
    (await stat(READING_RESTORE_MEDIA_DIR).then(
      () => true,
      () => false,
    ))
  )
    throw Error("The restore media directory must be new.");
  const name = "reading_restore_" + randomBytes(8).toString("hex");
  await client.connect();
  try {
    await client.query('CREATE DATABASE "' + name + '" TEMPLATE template0');
  } finally {
    await client.end();
  }
  // No --clean or --create. Restore only to the fresh database created above.
  command("pg_restore", [
    "--exit-on-error",
    "--no-password",
    "--dbname=" + name,
    file,
  ]);
  if (READING_RESTORE_MEDIA_DIR) {
    await mkdir(READING_RESTORE_MEDIA_DIR);
    for (const asset of manifest.media)
      await copyFile(
        join(folder, "media", asset.name),
        join(READING_RESTORE_MEDIA_DIR, asset.name),
      );
  }
  console.log("Backup restored to the new database", name);
}
