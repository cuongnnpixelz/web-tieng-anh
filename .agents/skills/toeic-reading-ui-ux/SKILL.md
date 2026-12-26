---
name: toeic-reading-ui-ux
description: >-
  Builds and refines the TOEIC Reading user interface, responsive layouts,
  keyboard interaction, accessibility, and design-system consistency across
  Dashboard, Catalog, Exam Room, Result/Review, and Admin views. Use for page
  layout, CSS, split-pane or client-only reading tools, and visual defects.
  Don't use for server-side exam timing, session sync, scoring, SQL migrations,
  or content import pipelines.
---

# TOEIC Reading UI/UX Skill

Maintain visual quality, responsive behavior, keyboard ergonomics, and accessibility across the personal local TOEIC Reading Part 5–7 web application without altering canonical exam rules or backend contracts.

## When to Use vs. Avoid

- **Use when**:
  - Editing layouts, styling, or UI components for Dashboard, Reading Catalog, Test Configuration, Exam Room (Part 5/6/7), Result summary/grid, Review drawer/views, or Admin/Import screens.
  - Working on CSS tokens, dark/light mode, split-pane resizing, client-only reading ergonomics (passage highlighting toolbar, option strikethrough UI, font controls), responsive breakpoints (`390px` mobile to `1366px+` desktop), focus management, keyboard shortcuts, or visual regression issues.
- **Do not use as primary when**:
  - Changing `deadline_at`, session state transitions, IndexedDB sync, submission idempotency, or score calculation (`toeic-reading-exam-runtime`).
  - Modifying PDF/OCR/XLSX/JSON parsers, answer keys, or content publishing (`toeic-reading-content-pipeline`).
  - Authoring SQL migrations or database permissions (`toeic-postgres-data-safety`).

## Targeted Sources to Read (On-Demand Only)

Read only the files relevant to the affected route or component:

- **Scope & Bootstrap**: `docs/tools/WORKSPACE_AGENT_BRIEF.md`, `docs/product/PERSONAL_USE_SCOPE.md`, `docs/product/READING_FIRST_SCOPE.md`
- **Design Specs**: `docs/design/reading/01_READING_DESIGN_DIRECTION.md` through `docs/design/reading/12_VERIFICATION_REPORT.md` (read only the spec matching the target screen, e.g., `05`–`07` for Part 5–7, `08` for Result/Review, `09` for Admin, `10` for Responsive & Accessibility)
- **Tokens & Stylesheets**:
  - `design/tokens/reading.css`
  - `src/app/globals.css`, `src/app/reading.css`, `src/app/learner.css`, `src/app/workspace.css`
  - `src/features/reading/catalog-cr10.css`, `src/features/reading/practice-tools.css`, `src/features/reading/study-notebook.css`, `src/features/reading/review-drawer.css`, `src/features/dictionary/dictionary.css`
- **UI Components & Views**:
  - Shared primitives: `src/components/reading-ui.tsx`, `src/components/site-navigation.tsx`, `src/components/workspace-icon.tsx`
  - Reading views & UX tools: `src/features/reading/exam-panels.tsx`, `split-pane.tsx`, `passage-highlighter.tsx`, `passage-highlights.ts`, `option-eliminations.ts`, `text-anchor.ts`, `reading-font-control.tsx`, `structured-content.tsx`, `result-summary.tsx`, `result-question-panel.tsx`, `submitted-exam.tsx`, `question-review.tsx`, `review-question-drawer.tsx`, `test-card.tsx`, `configuration.tsx`
  - App routes: `src/app/dashboard/`, `src/app/reading/`, `src/app/exam/[id]/`, `src/app/results/[id]/`, `src/app/admin/`
- **Visual Baselines**: `design/reading-screenshots/` and `tests/e2e/cr10-visual-snapshots/`

## Mandatory Invariants

1. **Reading-First Personal Scope**: Keep UI focused on local single-user Reading Part 5–7. Do not render dead Listening/Audio/990 controls (Phase 2 backlog).
2. **Zero Hardcoded Exam Content**: Never hardcode test titles, passages, questions, answer choices, or explanations into TSX/CSS; render structured data from versioned content contracts.
3. **Client-Only Ergonomics Isolation**: Device-local UX state (`reading-highlights:v1:*`, `reading-eliminations:v1:*`, `reading-split-ratio:v1`, `reading-study:v1:*`) must hydrate safely in `useEffect` to prevent Next.js SSR hydration mismatches and must never mutate server sync payloads or bypass Mock Test restrictions.
4. **Floating Selection Non-Collision**: Keep the passage highlight mini-toolbar positioned above selected text (`data-study-ui` / `data-dictionary-ui`) so it never overlaps the Smart Dictionary `Tra` trigger below the selection; preserve native context menus when text is actively selected.
5. **Active Mock Test Lock**: Never expose answers, explanations, AI translations, or locked dictionary actions in the UI while a strict Mock Test lock applies.
6. **Preserve Uncommitted Workspace Changes**: Check `git status` before editing; never revert or overwrite unrelated local edits.

## Workflow

1. **Scope the UI Change**: Identify the exact route, component tree, theme modes (light/dark), and viewports (`1366px`/`1440px` desktop two-pane vs. `390px` mobile stacked layout).
2. **Check Tokens & Existing Primitives**: Inspect `design/tokens/reading.css` and `src/components/reading-ui.tsx` before introducing new CSS variables or duplicate components.
3. **Apply Minimal Surgical Edits**: Preserve prop contracts, runtime API calls, `data-testid` attributes, and ARIA semantics unless the task explicitly updates them.
4. **Audit States & Ergonomics**:
   - Verify loading, empty, error, and locked-session UI states.
   - Check horizontal overflow at `390px`, keyboard tab/arrow navigation, visible focus rings, `prefers-reduced-motion`, and light/dark contrast.
5. **Verify Without Masking Regressions**:
   - Run targeted unit tests (`vitest`), `npm.cmd run typecheck`, and `npm.cmd run lint`.
   - When visual/browser checks are needed, inspect affected viewports or run targeted Playwright specs. Never overwrite snapshot baselines in `tests/e2e/cr10-visual-snapshots/` unless an intentional visual change was approved and manually reviewed.

## Optional Supporting Skills

If detected in the active agent runtime, pair selectively with:
- `ui-ux-pro-max`, `frontend-design`, `web-design-guidelines`, or `ui-styling` for visual hierarchy and accessibility polish.
- `vercel-react-best-practices` or `vercel-composition-patterns` for React 19 / Next.js 16 component performance.
- `toeic-reading-regression-qa` for final browser and bundle verification.

## Definition of Done

- Requested UI/UX behavior matches Reading design tokens and layout conventions in both light and dark themes.
- Desktop split-pane and `390px` mobile layouts render with zero horizontal overflow, console errors, or hydration warnings.
- Keyboard focus, ARIA attributes, and existing runtime behaviors remain intact.
- Executed checks (`typecheck`, `lint`, targeted tests/screenshots) are reported accurately without claiming unverified devices or browsers.
