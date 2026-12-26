---
name: toeic-reading-regression-qa
description: >-
  Selects and executes the right verification tiers—typecheck, lint, Vitest
  unit/integration, client bundle security scan, production build, and isolated
  Playwright browser/visual/OCR regression—for TOEIC Practice. Use for test
  selection, bug triage, release audits, browser verification, and evidence
  reporting. Don't use as a substitute for domain design when no verification
  or test work is needed yet.
---

# TOEIC Reading Regression & QA Skill

Choose proportionate, safe verification tiers and report exact empirical evidence before claiming any bug fix, feature, or audit is complete.

## When to Use vs. Avoid

- **Use when**:
  - Verifying code changes before completion, triaging regressions, writing or running unit/integration/E2E/security tests, auditing client bundles, checking visual/accessibility regressions, or validating build health.
  - Conducting release/gate acceptance audits across Reading runtime, dictionary, content/OCR pipelines, or UI flows.
- **Do not use when**:
  - Answering purely conceptual architecture questions or drafting an initial plan before any code or test execution is needed.

## Targeted Sources to Read (On-Demand Only)

- **Configs & Strategy**:
  - `docs/tools/WORKSPACE_AGENT_BRIEF.md`, `package.json`, `README.md`
  - `playwright.config.ts`, Vitest config files
  - `docs/architecture/19_TESTING_STRATEGY.md`
  - `docs/implementation/CR10_BROWSER_TESTS.md`, `CR10_SECURITY_AUDIT.md`, `CR10_OCR_AUDIT.md`, `13R_FINAL_TEST_REPORT.md`
- **Test Suites & Harness Scripts**:
  - `tests/unit/`, `tests/integration/`, `tests/e2e/`, `tests/security/bundle-check.mjs`
  - `scripts/cr10-test-config.mjs`, `scripts/cr10-test-server.mjs`, `scripts/cr10-test-rounds.mjs`, `scripts/cr10-ocr-verify-current.mjs`, `scripts/local-health.mjs`

## Verification Tiers & Commands (Windows PowerShell)

On Windows PowerShell 5.1, invoke `npm.cmd` (chain commands with `;` and inspect `$LASTEXITCODE`, as PS 5.1 does not support `&&` in older modes unless verified):

1. **Static Checks (Fast, Safe Always)**:
   - `npm.cmd run typecheck`
   - `npm.cmd run lint`
   - `npm.cmd run format:check`
2. **Unit & PGlite Integration (Targeted First, Then Full)**:
   - Targeted: `npx.cmd vitest run <path-to-spec>`
   - Full suite: `npm.cmd test`
3. **Production Build & Security Bundle Audit**:
   - `npm.cmd run build`
   - `npm.cmd run test:bundle` (verifies zero leaked server secrets / `server-only` modules in client assets)
4. **Browser E2E (Check Config & DB Safety Before Running!)**:
   - Standard Chromium: `npm.cmd run test:e2e`
   - Native PG suites (`npm.cmd run test:e2e:owner`, `npm.cmd run test:e2e:reading`, `npm.cmd run test:e2e:audit`): **ONLY run when isolated disposable loopback DB & temp media env vars (`E2E_LEARNING_NATIVE=1`, `READING_07R_*`, `E2E_OWNER_MEDIA_DIR`, or `reading_13r_<hex>`) are confirmed.**

## Mandatory QA Rules

1. **Proportional Test Selection**: Run targeted unit/integration specs matching the diff first; escalate to `build`, `test:bundle`, or Playwright E2E when UI, routing, bundling, security, or cross-module contracts change.
2. **Inspect Scripts Before Execution**: Always read unfamiliar test/OCR scripts before running them to confirm they will not reset, seed, or write to the live personal database or overwrite baseline artifacts.
3. **Never Mask Visual Regressions**: Never run `--update-snapshots` to force green tests unless an intentional UI change was explicitly approved and every diff image was manually inspected.
4. **Honest Evidence Reporting**:
   - Never claim `PASS` for a command or browser viewport you did not actually execute in the current state.
   - Always report exact commands run, exit codes, passed/failed/**skipped** counts (and why tests were skipped).
5. **Forbidden Side Effects During QA**: Never trigger `db:reset:local`, live paid AI providers, content publishing, production deployment, `git commit`, or `git push` as part of testing unless explicitly instructed.
6. **Single Browser Tool Economy**: Do not run both `playwright` MCP and `chrome-devtools` MCP on the same check unless cross-checking a browser-specific discrepancy; prefer CLI or `@playwright/test` for deterministic suites.

## Workflow

1. **Map Blast Radius**: Inspect `git status --short` and `git diff` to list affected modules, routes, CSS files, and server boundaries.
2. **Run Fast Feedback Checks**: Execute targeted `vitest` specs + `typecheck` + `lint`; fix all reported issues together before re-running.
3. **Run Build/Bundle/Browser Checks as Warranted**: Verify `build` + `test:bundle` for app/server changes, and run safe browser checks (`1366px`/`1440px` & `390px`, light/dark, zero console/HTTP 4xx–5xx errors) when UI flows changed.
4. **Review Final Diff & Summarize Evidence**: Confirm `git diff --check` is clean, no temporary artifacts or secrets remain, and present a clear verification matrix (`PASS` / `FAIL` / `SKIPPED` / `NOT RUN`).

## Optional Supporting Skills

If detected in the active agent runtime:
- `verification-before-completion`, `test-driven-development`, `systematic-debugging`, `requesting-code-review`, or `webapp-testing`.

## Definition of Done

- All relevant verification tiers for the diff have been executed cleanly without risking personal database data or incurring paid API calls.
- Exact commands, exit codes, pass/fail/skip counts, tested viewports, and any unverified areas are stated factually.
- Working tree has no unintended test side-effects, updated baseline snapshots without approval, or leaked secrets.
