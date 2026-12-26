---
name: toeic-reading-content-pipeline
description: >-
  Manages TOEIC Reading content ingestion, PDF/OCR layout reconstruction,
  Excel/JSON import, structured Part 5/6/7 normalization, inline blanks, rich
  blocks, media assets, evidence anchors, validation, preview, and versioned
  publishing. Use for content schemas, converters, OCR audits, external
  AI explanation handoffs, and Admin import/publish workflows.
  Don't use for pure Import page CSS or AI prompt
  cost/provider settings.
---

# TOEIC Reading Content Pipeline Skill

Ensure TOEIC Reading test packages move from raw sources (PDF/OCR, XLSX, JSON, or Admin Editor) to Draft and Published versions with strict structural validity, source lineage, and immutable versioning.

## When to Use vs. Avoid

- **Use when**:
  - Working on PDF-to-package conversion, OCR classification/overlay/layout reconstruction, XLSX/JSON import/export, or the Admin Question/Passage Editor data pipeline.
  - Preparing a prompt for any AI tool or checking, converting, importing, or publishing a Reading test with externally generated explanations. Load [AI handoff and import](references/ai-handoff.md) for this workflow.
  - Modifying Part 5/6/7 schemas, passages, inline blanks, rich blocks, tables, local/storage media references, question numbering (101–200), answer keys, evidence anchors, package validation, preview, or versioned publishing.
- **Do not use as primary when**:
  - Adjusting CSS/visual layout of the Admin page without changing data contracts (`toeic-reading-ui-ux`).
  - Generating or caching AI explanations for an already Published test (`toeic-ai-provider-governance`).
  - Answering a learner's grammar question (never silently edit the test bank when only explaining content).

## Targeted Sources to Read (On-Demand Only)

Read only the contracts, modules, and scripts relevant to the pipeline stage:

- **Guides & Contracts**:
  - `docs/tools/WORKSPACE_AGENT_BRIEF.md`
  - `docs/user-guide/CONTENT_MANAGEMENT_GUIDE_VI.md`
  - `contracts/reading-import.schema.json`, `contracts/openapi.yaml`
  - `templates/` (`part5.xlsx`, `part6.xlsx`, `part7.xlsx`, `full-reading.xlsx`, `reading-import-example.json`)
- **Architecture & Audit Docs**:
  - `docs/architecture/08_QUESTION_AND_PASSAGE_MODEL.md`
  - `docs/architecture/09_TEST_VERSIONING.md`
  - `docs/architecture/15_ADMIN_AND_IMPORT_DESIGN.md`
  - `docs/implementation/CR10_OCR_AUDIT.md`, `research/CR10.2-rendering-architecture/`
- **Application Modules**:
  - `src/features/imports/` (`content-contract.ts`, `content-validation.ts`, `validate-package.ts`, `xlsx-import.ts`, `content-portable.ts`, `content-media.ts`, `content-service.ts`, `content-write.ts`, `content-runtime.ts`, `content-http.ts`, `content-editor.tsx`, `admin-content.tsx`)
  - `src/features/reading/structured-content.tsx`, `evidence.ts`, `question-number.ts`
- **Conversion, Layout & OCR Scripts**:
  - `scripts/pdf-to-package.mjs` and `scripts/pdf-to-package/`
  - `scripts/import-reading-bundles.mjs`
  - `scripts/part6-layout-reconstruct.py`, `scripts/part7-layout-pilot.mjs`, `scripts/part7-layout-batch.mjs`, `scripts/part7-layout-reconstruct.py`
  - `scripts/cr10-ocr-*.{mjs,py}` (invoke Python on Windows via `C:\Users\ACER\AppData\Local\Programs\Python\Python312\python.exe` or `py`)

## Mandatory Invariants

1. **Zero Fabrication**: Never invent, guess, or extrapolate answer keys, question stems, passage text, exam year/source metadata, media images, or evidence anchors. Every correction must trace to verified source material.
2. **OCR Is Not Ground Truth**: Treat OCR output and confidence scores as detection/positioning aids only—never as certification that extracted wording, blanks, or table cells are error-free.
3. **Immutable Published Versions**: Never overwrite a `Published` version in place. Edits to published tests must create a new Draft / successor `test_version` so existing pinned exam sessions and historical results remain intact.
4. **No Silent Auto-Publish**: Conversion and validation stop at Draft/report verification. Only publish when explicitly instructed and authorized, with backup/rollback readiness.
5. **Copyright & DEMO Isolation**: Never copy proprietary content from external reference websites (`dauenglish.com`, `byetoeic.com`). Label any self-authored fixture data explicitly as `DEMO` / `TEST DATA` and keep it separate from personal test libraries.
6. **Zero Hardcoded Content in Source**: Keep test content in versioned packages/database storage, never hardcoded inside application source code.

## Workflow

1. **Classify the Source & Stage**: Determine whether the input is native-text PDF, scanned image PDF, hybrid OCR overlay, XLSX template, JSON bundle, or Draft editor payload.
2. **Reuse Existing Pipeline Contracts**: Validate against `contracts/reading-import.schema.json` and `src/features/imports/content-validation.ts` rather than creating ad-hoc schemas.
3. **Emit Actionable Location Diagnostics**: Report validation mismatches with exact test/version, part, passage/group ID, question number, and field path.
4. **Verify High-Risk Regions**: Cross-check Part 6 inline blanks (`[131]`–`[146]`), Part 7 multi-passage groupings, tables/forms, media attachments, and answer-key counts against the source.
5. **Test & Preview**: Run targeted unit/integration validation tests (`vitest`) and verify rendering through `structured-content.tsx` preview before any requested publish step.

## Optional Supporting Skills

If detected in the active agent runtime:
- `test-driven-development` and `systematic-debugging` for parser/validator fixes.
- `toeic-postgres-data-safety` when touching persistence, transactions, or author DB roles.
- `toeic-reading-regression-qa` for OCR verification scripts and UI preview checks.

## Definition of Done

- Passages, inline blanks, rich blocks, options, media links, and evidence anchors validate cleanly with zero structural loss.
- Answer keys and source identifiers remain untouched except where explicitly backed by verified source evidence.
- Published versions and pinned sessions remain immutable; diagnostics clearly separate human-verified regions from unreviewed regions.
