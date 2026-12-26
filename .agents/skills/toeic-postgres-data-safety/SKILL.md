---
name: toeic-postgres-data-safety
description: >-
  Protects local PostgreSQL data integrity, SQL migrations, least-privilege DB
  roles and grants, transactional locking, optional local Supabase adapters,
  and verified backup/restore workflows for TOEIC Practice. Use for schema
  changes, SQL migrations, DB roles, backup/restore, query safety, and test DB
  isolation. Don't use for pure UI work or in-memory TypeScript logic without
  database impact.
---

# TOEIC PostgreSQL & Data Safety Skill

Execute database schema, role, query, and backup/restore changes safely in a single-user local PostgreSQL environment where personal study history and imported test banks live on the user's machine.

## When to Use vs. Avoid

- **Use when**:
  - Authoring or reviewing SQL migrations under `supabase/migrations/` or SQL helpers under `database/`.
  - Modifying PostgreSQL roles, table/column/function `GRANT`s, actor ownership scoping, connection pools, transaction boundaries, row locks, or query indexing/performance.
  - Working on local backup/restore (`scripts/personal-backup.mjs`), media storage adapters (local media folder vs. optional Supabase Storage bucket), or disposable test database setup.
- **Do not use as primary when**:
  - Making routine TypeScript projection edits with no schema, transaction, locking, or data-safety risk (use the primary feature domain skill instead).
  - Building pure frontend UI (`toeic-reading-ui-ux`).

## Architecture Reality Check (Local PostgreSQL vs. Optional Supabase)

- Although migrations reside in `supabase/migrations/` and `@supabase/supabase-js` is present, **the documented primary runtime is local Windows with native PostgreSQL (or local Supabase)** bound to loopback (`127.0.0.1`), using dedicated PostgreSQL roles for the exam app, content authoring, and background expiry worker.
- **Never assume Supabase Cloud (hosted), Supabase Auth, or Vercel production hosting.** Check actual connection/adapter code and `.env.example` / `START_HERE.md` before proposing Supabase-specific features.

## Targeted Sources to Read (On-Demand Only)

- **Architecture & Operational Guides**:
  - `docs/tools/WORKSPACE_AGENT_BRIEF.md`, `START_HERE.md`, `README.md`
  - `docs/product/PERSONAL_USE_SCOPE.md`
  - `docs/architecture/06_DATABASE_SCHEMA.md`, `07_ERD.md`, `16_SECURITY_ARCHITECTURE.md`, `17_PERFORMANCE_ARCHITECTURE.md`
  - `docs/user-guide/BACKUP_RESTORE_GUIDE_VI.md`, `docs/user-guide/CONTENT_MANAGEMENT_GUIDE_VI.md`
- **Migrations & DB Layer**:
  - `supabase/migrations/` (inspect existing chronological migrations up to the latest `20261223*` files before numbering a new migration)
  - `database/`, `scripts/personal-backup.mjs`, `scripts/seed-reading.mjs`, `scripts/local-health.mjs`
  - Server repositories in `src/features/identity/server/`, `src/features/reading/server.ts`, `src/features/imports/content-write.ts`, `src/features/learning/server.ts`, `src/features/dictionary/dictionary-service.ts`
- **Tests**:
  - `tests/integration/database.test.ts`, `tests/integration/content-postgres.test.ts`, `tests/integration/dictionary-permanent-lookup.test.ts`, and security integration suites

## Mandatory Invariants

1. **Never Touch the Personal Database Destructively**: Never run `npm.cmd run db:reset:local`, `DROP`, `TRUNCATE`, destructive migrations, or `seed:reading` against the user's live personal database or any unverified database URL.
2. **Disposable Test DB Proof Required**: Before running native PostgreSQL integration or Playwright `learning-native` / `reading-native` / `audit` suites, verify that all env vars (`E2E_CONTENT_PG_OWNER_URL`, `READING_07R_*`, `DATABASE_AUTHOR_URL`, `DATABASE_WORKER_URL`, `E2E_OWNER_MEDIA_DIR`) point to an isolated loopback test database (e.g., `reading_13r_<hex>`) and isolated temp media folder.
3. **Zero Secret Exposure**: Never print, log, commit, or write DSNs, passwords, `.env*` values, or personal backup contents into terminal logs or markdown reports.
4. **Role Separation & Least Privilege**: Every new table, sequence, view, or function must explicitly grant only the minimum required privileges to the appropriate runtime roles (exam app role vs. author role vs. worker role) and preserve stable Actor ID ownership checks.
5. **Forward-Compatible Transactional Migrations**: Write idempotent/forward-compatible DDL that preserves existing personal history, pinned `test_version` records, wrong-answer notebooks, error causes, translations, and dictionary lookups.
6. **Non-Destructive Restore Verification**: Backup verification and trial restores must always target a fresh scratch database—never overwrite the source personal database during a drill.

## Workflow

1. **Inspect Latest Schema & Role Grants**: Read `20261209151115_reading_identity_grants.sql` and the newest migrations in `supabase/migrations/` to align naming, constraints, indexes, and role grants.
2. **Design Transactional & Safe SQL**: Ensure multi-step writes wrap cleanly in `BEGIN ... COMMIT` with explicit `ROLLBACK` on error and appropriate `FOR UPDATE` locking where concurrent retries can occur.
3. **Validate in Isolated Test Harness**: Test new DDL and queries via PGlite unit/integration tests (`vitest`) first; run native PostgreSQL tests only on a confirmed disposable test database.
4. **Document Rollback & Backup Impact**: Note whether `scripts/personal-backup.mjs` or portable export/import needs updates when introducing new persistent tables.

## Optional Supporting Skills

If detected in the active agent runtime:
- `supabase-postgres-best-practices` for general PostgreSQL indexing, locking, and query tuning (adapt rules to native local PostgreSQL role separation).
- `supabase` only when touching optional local Supabase CLI or Supabase Storage bucket adapters.
- `test-driven-development` and `toeic-reading-regression-qa` for verification.

## Definition of Done

- Migration/SQL changes are forward-compatible, transactionally sound, and enforce least-privilege role grants and Actor ID scoping.
- Automated PGlite/isolated-DB tests pass without touching or risking the user's personal database or media directory.
- Backup/restore compatibility and exact verification scope (PGlite vs. disposable native PG) are explicitly reported.
