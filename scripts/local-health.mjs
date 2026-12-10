import { resolve, relative, isAbsolute } from "node:path";
import { access } from "node:fs/promises";
import { execFileSync } from "node:child_process";

const mode = process.argv[2];
const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
function address(name, protocols) {
  try {
    const url = new URL(process.env[name]);
    if (loopback.has(url.hostname) && protocols.includes(url.protocol))
      return url;
  } catch {
    // Report the variable name without logging its value.
  }
  throw new Error("Configure " + name + " with a local address.");
}

function verifyLoopbackBindings(ports) {
  if (process.platform !== "win32") return;
  const output = execFileSync("netstat.exe", ["-ano"], {
    encoding: "utf8",
    windowsHide: true,
    timeout: 3000,
  });
  const suffixes = ports.map((port) => ":" + port);
  for (const line of output.split(/\r?\n/)) {
    const [protocol, address, peer] = line.trim().split(/\s+/);
    if (protocol !== "TCP" || !peer?.endsWith(":0")) continue;
    const suffix = suffixes.find((item) => address.endsWith(item));
    if (suffix && !loopback.has(address.slice(0, -suffix.length))) {
      throw new Error("Restrict the local service on port " + suffix.slice(1) + " to loopback.");
    }
  }
}

try {
  const origin = address("APP_ORIGIN", ["http:"]);
  if (
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash ||
    origin.username ||
    origin.password ||
    !origin.port
  )
    throw new Error(
      "APP_ORIGIN must be a local HTTP origin with an explicit port.",
    );
  const app = address("DATABASE_APP_URL", ["postgres:", "postgresql:"]);
  const author = address("DATABASE_AUTHOR_URL", ["postgres:", "postgresql:"]);
  const worker = process.env.DATABASE_WORKER_URL
    ? address("DATABASE_WORKER_URL", ["postgres:", "postgresql:"])
    : null;
  for (const target of [author, worker].filter(Boolean)) {
    if (target.port !== app.port || target.pathname !== app.pathname)
      throw new Error("Database URLs must refer to the same local database.");
  }
  if (((process.env.CSRF_SECRET ?? process.env.AUTH_CSRF_SECRET)?.length ?? 0) < 32)
    throw new Error("Configure a random CSRF_SECRET.");
  const legacyOwner = process.env.LEGACY_OWNER_AUTH_USER_ID || process.env.OWNER_AUTH_USER_ID;
  if (legacyOwner && !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(legacyOwner))
    throw new Error("LEGACY_OWNER_AUTH_USER_ID must be an existing UUID.");
  const mediaPath = process.env.READING_MEDIA_DIR;
  let storage;
  if (mediaPath) {
    const boundary = relative(process.cwd(), resolve(mediaPath));
    if (
      !isAbsolute(mediaPath) ||
      (!isAbsolute(boundary) &&
        boundary !== ".." &&
        !/^\.\.[\\/]/.test(boundary))
    )
      throw new Error(
        "READING_MEDIA_DIR must be absolute and outside the repository.",
      );
  } else if (
    !process.env.SUPABASE_STORAGE_SERVER_KEY ||
    !process.env.READING_MEDIA_BUCKET
  ) {
    throw new Error(
      "Configure local media or a private Supabase Storage bucket.",
    );
  } else {
    storage = address("SUPABASE_URL", ["http:", "https:"]);
  }
  if (mode === "config") {
    console.log(
      JSON.stringify({
        origin: origin.origin,
        port: origin.port,
        host: origin.hostname === "[::1]" ? "::1" : origin.hostname,
        worker: Boolean(worker),
        autoStartSupabase: app.port === "54322",
      }),
    );
  } else {
    verifyLoopbackBindings([
      app.port || "5432",
      ...(storage ? [storage.port || (storage.protocol === "https:" ? "443" : "80")] : []),
      ...(mode === "site" ? [origin.port] : []),
    ]);
    const { Client } = (await import("pg")).default;
    for (const [target, role] of [
      [app, "reading_app"],
      [author, "reading_author"],
      [worker, "reading_session_worker"],
    ]) {
      if (!target) continue;
      const db = new Client({
        connectionString: target.href,
        connectionTimeoutMillis: 3000,
        statement_timeout: 3000,
      });
      try {
        await db.connect();
        const {
          rows: [status],
        } = await db.query(
          "SELECT NOT (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication) AND pg_has_role(current_user,$1,'USAGE') AND has_table_privilege(current_user,'reading.answer_keys','SELECT')=$2 AS ok, to_regprocedure('reading.initialize_personal_actor(uuid)') IS NOT NULL AS migrated FROM pg_roles WHERE rolname=current_user",
          [role, role === "reading_author"],
        );
        if (!status?.ok || !status.migrated)
          throw new Error("Invalid database role or migration.");
      } catch {
        throw new Error(
          "Check PostgreSQL, migrations and the restricted login for " +
            role +
            ".",
        );
      } finally {
        await db.end().catch(() => {});
      }
    }
    if (storage) {
      const { createClient } = await import("@supabase/supabase-js");
      const client = createClient(storage.origin, process.env.SUPABASE_STORAGE_SERVER_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          fetch: (input, options) =>
            fetch(input, { ...options, signal: AbortSignal.timeout(3000) }),
        },
      });
      const { data } = await client.storage.getBucket(process.env.READING_MEDIA_BUCKET);
      if (data?.public !== false)
        throw new Error("Check the connection to the private Supabase Storage bucket.");
    }
    if (mode === "site") {
      await access(".next/BUILD_ID");
      for (const path of ["/", "/api/v1/me", "/api/v1/exam-sessions/csrf", "/api/v1/admin/collections", "/api/v1/analytics/dashboard"]) {
        const response = await fetch(new URL(path, origin), {
          redirect: "error",
          signal: AbortSignal.timeout(3000),
        });
        if (!response.ok)
          throw new Error("Website readiness failed for " + path + ".");
      }
    }
  }
} catch (error) {
  console.error(
    error.cause || error.code
      ? "Check the local build and service configuration."
      : error.message,
  );
  process.exitCode = 1;
}
