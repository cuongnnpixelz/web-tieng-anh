# Wave 1 — Reading Highlight, Option Strikethrough, Split-Pane Resizer & Full-Width Exam Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the first two Wave 1 Reading UX upgrades: (1) multi-color passage highlight/underline floating toolbar + option strikethrough during exams, and (2) draggable 35%–70% split-pane resizer + full-width exam room matching Review.

**Architecture:** Extract the proven NFC code-point text-anchor engine from `study-notes.tsx` into a shared `text-anchor.ts` module, then build three focused, device-local client modules (`passage-highlighter.tsx`, `option-eliminations.ts`, `split-pane.tsx`) that integrate cleanly into `ExamController`, `ReviewController`, and `QuestionPanel` without touching server exam state, scoring, or existing `StudyNotes` / `SmartDictionary` contracts.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript 6 (strict), CSS Custom Highlight API (`CSS.highlights`), Vitest 5, Playwright 1.65.

**Spec:** [next_development_roadmap_plan.md](file:///c:/Users/ACER/.gemini/antigravity/brain/3b8affff-6e9d-45a8-96e5-2e56bde9c8f2/next_development_roadmap_plan.md) — Phase 1 Wave 1 items 1 & 2.

## Global Constraints

- **Phase 1 Reading First (`CR-02`):** Scope is strictly Reading Part 5–7 (Exam, Practice, Wrong Retry, Review). No Listening or DB schema migrations.
- **Zero Server/Mock Leakage (`D-T00-04`, `CR-06`, `CR-09`):** All highlights, option eliminations, and split-pane ratios are 100% device-local (`localStorage`), never sent to exam sync/submission APIs, and never bypass Mock Test restrictions.
- **Backward Compatibility:** Keep existing `StudyNotes` (`reading-study:v1:*`, `CSS.highlights` keys `study-highlight` / `study-underline`), `SmartDictionary` (`SelectionLookup` "Tra" trigger), and `"Đoạn văn rộng"` button working so existing unit & E2E tests (`cr10-acceptance.spec.ts`, `reading-native.spec.ts`) remain green.
- **Responsive & Accessible:** Support desktop (`1440px`), tablet (`768px`), and mobile (`390px`) in light and dark mode with zero horizontal overflow, keyboard accessibility, and `prefers-reduced-motion` respect.
- **Windows Shell:** Run npm scripts via `npm.cmd` in PowerShell.

## Review Focus

- **Floating toolbar vs. Smart Dictionary collision:** In Practice and Review, selecting passage text triggers both Dictionary's `"Tra"` button and the highlight toolbar — placing the highlight toolbar *above* the selection (`rect.top - height - 8px`) while `"Tra"` stays *below* (`rect.bottom + 8px`), and marking the toolbar with `data-study-ui` + `data-dictionary-ui`, prevents overlap and accidental dismissal.
- **Right-click on selected option text:** Right-clicking when the user has an active non-collapsed text selection inside an option must preserve the native browser context menu (for Copy/Search) instead of silently striking through the option.
- **Striking a currently selected answer:** Right-clicking or clicking strike on the currently selected option must NOT erase or mutate the user's chosen answer (especially critical in timed Mock Tests); striking is disabled/ignored for the selected option, and selecting a previously struck option automatically clears its strike.
- **Corrupted or quota-full `localStorage`:** Private browsing, full quota, or malformed JSON in `reading-highlights:v1:*`, `reading-eliminations:v1:*`, or `reading-split-ratio:v1` must never throw or break rendering; fall back safely to defaults/in-memory state.
- **SSR hydration mismatch on persisted split ratio:** Reading `localStorage` during initial render causes React hydration mismatch; `useSplitRatio` must initialize at `55` on SSR/first paint and hydrate from `localStorage` in `useEffect`.

---

## File Structure

| File | Action | Responsibility |
| :--- | :--- | :--- |
| `src/features/reading/text-anchor.ts` | Create | Shared NFC code-point text anchoring (`mapSourceCodePoints`, `buildRangeFromUtf16`, `resolveClipContainer`, `captureSelectionAnchor`, `resolveAnchorRange`) |
| `src/features/reading/study-notes.tsx` | Modify | Import shared anchor helpers from `text-anchor.ts` (zero behavior change) |
| `src/features/reading/passage-highlights.ts` | Create | Pure types, `localStorage` persistence (`reading-highlights:v1:${versionId}`), add/replace/remove/overlap logic |
| `src/features/reading/passage-highlighter.tsx` | Create | Floating mini toolbar (Vàng / Xanh lá / Hồng / Gạch chân / Bỏ tô) + CSS Custom Highlight painter (`passage-hl-*`) |
| `src/features/reading/option-eliminations.ts` | Create | Pure `localStorage` persistence (`reading-eliminations:v1:${sessionId}`) & toggle/clear state helpers |
| `src/features/reading/split-pane.tsx` | Create | `useSplitRatio` hook (`35`–`70%`, `reading-split-ratio:v1`) + accessible `<SplitPaneResizer>` component |
| `src/features/reading/exam-panels.tsx` | Modify | Add `eliminated` / `onToggleEliminate` props, `onContextMenu` handler, and trailing strike button to `QuestionPanel` |
| `src/features/reading/exam-controller.tsx` | Modify | Mount `<PassageHighlighter>`, wire `option-eliminations`, wire `useSplitRatio` + `<SplitPaneResizer>` |
| `src/features/reading/review-controller.tsx` | Modify | Mount `<PassageHighlighter>`, wire `useSplitRatio` + `<SplitPaneResizer>` |
| `src/features/reading/practice-tools.css` | Modify | Styles for `::highlight(passage-hl-*)`, `.passage-hl-toolbar`, `.exam-option[data-eliminated="true"]`, `.option-strike-btn`, `.split-resizer` |
| `src/app/learner.css` | Modify | Full-width Exam room (`width: calc(100% - 1.5rem)`) + 3-column split grid using `--split-left` |
| `tests/unit/passage-highlights.test.ts` | Create | Unit tests for highlight store, overlap replacement, caps, storage errors |
| `tests/unit/option-eliminations.test.ts` | Create | Unit tests for elimination toggle/clear, selected-option guard, storage errors |
| `tests/unit/split-pane.test.ts` | Create | Unit tests for ratio clamping (`35`–`70`), keyboard steps, wide toggle, storage fallback |

---

### Task 1: Shared Text Anchor & Passage Highlight Store

**Files:**
- Create: `src/features/reading/text-anchor.ts`
- Modify: `src/features/reading/study-notes.tsx:1-290`
- Create: `src/features/reading/passage-highlights.ts`
- Test: `tests/unit/passage-highlights.test.ts`

**Interfaces:**
- Consumes: Browser DOM `Range`, `Selection`, `Intl.Segmenter`, `Storage`
- Produces:
  - `src/features/reading/text-anchor.ts`:
    - `export type TextAnchor = { quote: string; start: number; end: number; unit?: "cp"; block: string; field: string; question: string; passage: string }`
    - `export const ANCHOR_TEXT_SELECTOR: string`
    - `export function mapSourceCodePoints(source: HTMLElement): { nodes: Text[]; raw: string; points: { ch: string; start: number; end: number }[] }`
    - `export function buildRangeFromUtf16(nodes: Text[], begin: number, finish: number): Range | null`
    - `export function resolveClipContainer(startNode: Node, endNode: Node): { source: HTMLElement; block: string; field: string; question: string; passage: string } | null`
    - `export function captureSelectionAnchor(root: HTMLElement, range: Range, options?: { passageOnly?: boolean }): TextAnchor | null`
    - `export function resolveAnchorRange(host: HTMLElement, anchor: TextAnchor): Range | null`
  - `src/features/reading/passage-highlights.ts`:
    - `export type HighlightStyle = "yellow" | "green" | "pink" | "underline"`
    - `export const HIGHLIGHT_STYLES: readonly HighlightStyle[]`
    - `export type PassageHighlight = TextAnchor & { id: string; style: HighlightStyle }`
    - `export function highlightStorageKey(versionId: string): string`
    - `export function loadPassageHighlights(storage: Pick<Storage, "getItem">, versionId: string): PassageHighlight[]`
    - `export function savePassageHighlights(storage: Pick<Storage, "setItem">, versionId: string, items: PassageHighlight[]): boolean`
    - `export function addPassageHighlight(items: PassageHighlight[], anchor: TextAnchor, style: HighlightStyle, id?: string): PassageHighlight[]`
    - `export function removePassageHighlight(items: PassageHighlight[], id: string): PassageHighlight[]`
    - `export function findOverlappingHighlights(items: PassageHighlight[], anchor: TextAnchor): PassageHighlight[]`

- [ ] **Step 1: Write failing unit tests for `passage-highlights.ts`**

Create `tests/unit/passage-highlights.test.ts` testing:
```ts
import { describe, expect, it } from "vitest";
import {
  addPassageHighlight,
  findOverlappingHighlights,
  highlightStorageKey,
  loadPassageHighlights,
  removePassageHighlight,
  savePassageHighlights,
  type PassageHighlight,
} from "@/features/reading/passage-highlights";

const sampleAnchor = {
  quote: "quarterly report",
  start: 10,
  end: 26,
  unit: "cp" as const,
  block: "b-1",
  field: "text",
  question: "",
  passage: "p-1",
};

describe("passage-highlights store", () => {
  it("adds a highlight and replaces style when re-applied to the exact same anchor", () => {
    const first = addPassageHighlight([], sampleAnchor, "yellow", "h1");
    expect(first).toHaveLength(1);
    expect(first[0]?.style).toBe("yellow");

    const updated = addPassageHighlight(first, sampleAnchor, "pink", "h2");
    expect(updated).toHaveLength(1);
    expect(updated[0]?.style).toBe("pink");
  });

  it("finds overlapping highlights in the same container and removes by id", () => {
    const list = addPassageHighlight([], sampleAnchor, "green", "h1");
    const overlaps = findOverlappingHighlights(list, {
      ...sampleAnchor,
      quote: "report",
      start: 20,
      end: 26,
    });
    expect(overlaps.map((h) => h.id)).toEqual(["h1"]);
    expect(removePassageHighlight(list, "h1")).toEqual([]);
  });

  it("caps stored highlights at 200 items", () => {
    let list: PassageHighlight[] = [];
    for (let i = 0; i < 210; i++) {
      list = addPassageHighlight(
        list,
        { ...sampleAnchor, start: i * 5, end: i * 5 + 4, quote: `w${i}` },
        "yellow",
        `id-${i}`,
      );
    }
    expect(list).toHaveLength(200);
  });

  it("recovers safely from malformed JSON and quota errors in storage", () => {
    const broken = { getItem: () => "{not-json" };
    expect(loadPassageHighlights(broken, "v1")).toEqual([]);

    const throwing = {
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(savePassageHighlights(throwing, "v1", [])).toBe(false);
    expect(highlightStorageKey("v1")).toBe("reading-highlights:v1:v1");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/unit/passage-highlights.test.ts`
Expected: FAIL with module not found for `@/features/reading/passage-highlights`.

- [ ] **Step 3: Implement `src/features/reading/text-anchor.ts` and refactor `src/features/reading/study-notes.tsx`**

Move `mapSourceCodePoints`, `buildRangeFromUtf16`, `resolveClipContainer`, `ANCHOR_TEXT_SELECTOR` from `study-notes.tsx` into `text-anchor.ts`. Add `captureSelectionAnchor(root, range, { passageOnly })` (when `passageOnly: true`, require `resolved.source.closest("[data-passage-id]") !== null`) and `resolveAnchorRange(host, anchor)`. Update `study-notes.tsx` to import and call these helpers without changing `StudyNotes` behavior or its `reading-study:v1:` schema.

- [ ] **Step 4: Implement `src/features/reading/passage-highlights.ts`**

Implement the pure store functions with `MAX_HIGHLIGHTS = 200`, strict runtime validation of loaded JSON items (verifying `id`, `quote.length <= 2000`, integer `start >= 0`, `end > start`, string container fields, valid `HighlightStyle`), and `try/catch` around `storage.getItem`/`setItem`.

- [ ] **Step 5: Run unit tests to verify pass**

Run: `npm.cmd test -- tests/unit/passage-highlights.test.ts tests/unit/reading-study-notebook-cr10.test.ts`
Expected: PASS (all tests green).

- [ ] **Step 6: Commit**

```powershell
git add src/features/reading/text-anchor.ts src/features/reading/study-notes.tsx src/features/reading/passage-highlights.ts tests/unit/passage-highlights.test.ts
git commit -m "feat(reading): extract text-anchor helpers and add passage highlights store"
```

---

### Task 2: Floating Highlight Mini Toolbar & CSS Custom Highlights

**Files:**
- Create: `src/features/reading/passage-highlighter.tsx`
- Modify: `src/features/reading/practice-tools.css`
- Modify: `src/features/reading/exam-controller.tsx`
- Modify: `src/features/reading/review-controller.tsx`
- Test: `tests/unit/passage-highlighter.test.ts`

**Interfaces:**
- Consumes:
  - `captureSelectionAnchor`, `resolveAnchorRange`, `type TextAnchor` from `./text-anchor`
  - `loadPassageHighlights`, `savePassageHighlights`, `addPassageHighlight`, `removePassageHighlight`, `findOverlappingHighlights`, `HIGHLIGHT_STYLES`, `type HighlightStyle`, `type PassageHighlight` from `./passage-highlights`
- Produces:
  - `export function computeToolbarPosition(rect: { left: number; top: number; bottom: number; right: number }, toolbarSize: { width: number; height: number }, viewport: { left: number; top: number; width: number; height: number }): { left: number; top: number }`
  - `export function PassageHighlighter({ root, versionId }: { root: RefObject<HTMLElement | null>; versionId: string }): ReactNode`

- [ ] **Step 1: Write failing unit tests for toolbar positioning & highlight cleanup**

Create `tests/unit/passage-highlighter.test.ts` testing:
```ts
import { describe, expect, it } from "vitest";
import { computeToolbarPosition } from "@/features/reading/passage-highlighter";

describe("computeToolbarPosition", () => {
  const viewport = { left: 0, top: 0, width: 1280, height: 800 };
  const toolbar = { width: 180, height: 40 };

  it("places toolbar above the selected range by default to avoid overlapping Dictionary Tra below", () => {
    const pos = computeToolbarPosition(
      { left: 300, top: 200, right: 420, bottom: 224 },
      toolbar,
      viewport,
    );
    expect(pos.top).toBe(152); // 200 - 40 - 8
    expect(pos.left).toBe(270); // centered over [300..420] = 360 - 90
  });

  it("falls back below selection when near top edge of viewport", () => {
    const pos = computeToolbarPosition(
      { left: 300, top: 20, right: 420, bottom: 44 },
      toolbar,
      viewport,
    );
    expect(pos.top).toBe(52); // 44 + 8
  });

  it("clamps horizontally within viewport bounds with 8px margin", () => {
    const leftEdge = computeToolbarPosition(
      { left: 5, top: 200, right: 40, bottom: 220 },
      toolbar,
      viewport,
    );
    expect(leftEdge.left).toBe(8);

    const rightEdge = computeToolbarPosition(
      { left: 1220, top: 200, right: 1275, bottom: 220 },
      toolbar,
      viewport,
    );
    expect(rightEdge.left).toBe(1092); // 1280 - 180 - 8
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/unit/passage-highlighter.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/features/reading/passage-highlighter.tsx`**

Implement:
- `computeToolbarPosition(...)` (pure exported helper).
- `PassageHighlighter({ root, versionId })`:
  - Hydrates `PassageHighlight[]` from `localStorage` via `loadPassageHighlights` in `useEffect` (SSR-safe).
  - Listens to `pointerdown`, `pointerup`, `keyup`, `selectionchange` on `document` (debounced `80ms` after pointer release so dragging doesn't flicker) and captures `captureSelectionAnchor(root.current, range, { passageOnly: true })` + `range.getBoundingClientRect()`.
  - Ignores events inside `[data-study-ui]` or `[data-dictionary-ui]`.
  - Paints `CSS.highlights` buckets `passage-hl-yellow`, `passage-hl-green`, `passage-hl-pink`, `passage-hl-underline` using `resolveAnchorRange` and a `MutationObserver` on `root.current`; deletes all 4 keys on unmount.
  - Renders a portal (`document.fullscreenElement ?? document.body`) `<div role="toolbar" aria-label="Công cụ tô sáng đoạn văn" className="passage-hl-toolbar" data-study-ui data-dictionary-ui>` with:
    - 3 color swatch buttons: `Tô màu vàng` (`yellow`), `Tô màu xanh lá` (`green`), `Tô màu hồng` (`pink`)
    - 1 underline button: `Gạch chân` (`underline`, label `U`)
    - Conditional remove button `Bỏ tô` when `findOverlappingHighlights(items, active.anchor).length > 0` (removes all overlapping highlights for that selection).
    - Every button calls `onMouseDown={(e) => e.preventDefault()}` so clicking does not collapse the selection before applying, then clears selection & closes toolbar after action.
    - Pressing `Escape` dismisses the toolbar.

- [ ] **Step 4: Style `::highlight(passage-hl-*)` and `.passage-hl-toolbar` in `src/features/reading/practice-tools.css`**

Add light & dark mode highlight rules:
- `::highlight(passage-hl-yellow)` (`#fef08a` / `#29230e`, dark: `#713f12` / `#fef9c3`)
- `::highlight(passage-hl-green)` (`#bbf7d0` / `#0f2e1c`, dark: `#14532d` / `#dcfce7`)
- `::highlight(passage-hl-pink)` (`#fbcfe8` / `#3b1025`, dark: `#831843` / `#fce7f3`)
- `::highlight(passage-hl-underline)` (`text-decoration: underline 2px var(--primary-strong)`)
And `.passage-hl-toolbar` (`position: fixed`, `z-index: calc(var(--z-popover, 60) + 1)`, compact pill with shadow, border, swatch circles, focus-visible ring).

- [ ] **Step 5: Mount `<PassageHighlighter>` in `exam-controller.tsx` and `review-controller.tsx`**

- In `src/features/reading/exam-controller.tsx`: render `<PassageHighlighter root={shell} versionId={session.versionId} />` unconditionally whenever `activeWindow?.passages.length` (works in Full Mock, Mini Mock, Practice, and Wrong Retry).
- In `src/features/reading/review-controller.tsx`: render `<PassageHighlighter root={root} versionId={result.versionId} />` when `data?.content.passages.length`.

- [ ] **Step 6: Run tests & typecheck**

Run: `npm.cmd test -- tests/unit/passage-highlighter.test.ts tests/unit/passage-highlights.test.ts; npm.cmd run typecheck`
Expected: PASS, 0 TypeScript errors.

- [ ] **Step 7: Commit**

```powershell
git add src/features/reading/passage-highlighter.tsx src/features/reading/practice-tools.css src/features/reading/exam-controller.tsx src/features/reading/review-controller.tsx tests/unit/passage-highlighter.test.ts
git commit -m "feat(reading): add floating multi-color passage highlight and underline toolbar"
```

---

### Task 3: Option Strikethrough (Right-Click & Button Toggle)

**Files:**
- Create: `src/features/reading/option-eliminations.ts`
- Modify: `src/features/reading/exam-panels.tsx:210-445`
- Modify: `src/features/reading/exam-controller.tsx`
- Modify: `src/features/reading/practice-tools.css`
- Test: `tests/unit/option-eliminations.test.ts`

**Interfaces:**
- Consumes: `Option`, `isOption` from `./contract`
- Produces:
  - `src/features/reading/option-eliminations.ts`:
    - `export type EliminationMap = Record<string, Option[]>`
    - `export function eliminationStorageKey(sessionId: string): string`
    - `export function loadEliminations(storage: Pick<Storage, "getItem">, sessionId: string): EliminationMap`
    - `export function saveEliminations(storage: Pick<Storage, "setItem">, sessionId: string, map: EliminationMap): boolean`
    - `export function toggleElimination(map: EliminationMap, questionId: string, option: Option, selectedOption?: Option): EliminationMap`
    - `export function clearOptionElimination(map: EliminationMap, questionId: string, option: Option): EliminationMap`
  - `QuestionPanel` optional props:
    - `eliminated?: ReadonlySet<Option>`
    - `onToggleEliminate?: (option: Option) => void`

- [ ] **Step 1: Write failing unit tests for `option-eliminations.ts`**

Create `tests/unit/option-eliminations.test.ts` testing:
```ts
import { describe, expect, it } from "vitest";
import {
  clearOptionElimination,
  eliminationStorageKey,
  loadEliminations,
  saveEliminations,
  toggleElimination,
} from "@/features/reading/option-eliminations";

describe("option-eliminations", () => {
  it("toggles an option on and off for a question", () => {
    const added = toggleElimination({}, "q1", 2);
    expect(added.q1).toEqual([2]);
    const removed = toggleElimination(added, "q1", 2);
    expect(removed.q1).toBeUndefined();
  });

  it("refuses to strike through the currently selected option", () => {
    const unchanged = toggleElimination({}, "q1", 3, 3);
    expect(unchanged).toEqual({});
  });

  it("clears strike when an eliminated option is subsequently selected", () => {
    const struck = toggleElimination({}, "q1", 1);
    const cleared = clearOptionElimination(struck, "q1", 1);
    expect(cleared.q1).toBeUndefined();
  });

  it("recovers safely from malformed JSON and storage write errors", () => {
    expect(loadEliminations({ getItem: () => "bad" }, "s1")).toEqual({});
    expect(
      saveEliminations(
        {
          setItem: () => {
            throw new Error("denied");
          },
        },
        "s1",
        { q1: [1] },
      ),
    ).toBe(false);
    expect(eliminationStorageKey("s1")).toBe("reading-eliminations:v1:s1");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/unit/option-eliminations.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/features/reading/option-eliminations.ts`**

Implement pure functions validating `Option` values via `isOption`, pruning empty arrays, capping keys at 200 questions, and wrapping `Storage` calls in `try/catch`.

- [ ] **Step 4: Update `QuestionPanel` in `src/features/reading/exam-panels.tsx`**

- Add `eliminated?: ReadonlySet<Option>` and `onToggleEliminate?: (option: Option) => void` props.
- Compute `const isEliminated = !checked && Boolean(eliminated?.has(item.ordinal));` and `const canEliminate = Boolean(onToggleEliminate) && !answerLocked && selected !== item.ordinal;`.
- On `<label className="exam-option">`:
  - Add `data-eliminated={isEliminated ? "true" : undefined}`.
  - Add `onContextMenu={(event) => { if (!canEliminate) return; const sel = window.getSelection(); if (sel && !sel.isCollapsed) return; event.preventDefault(); onToggleEliminate?.(item.ordinal); }}`.
- Render trailing button inside `.exam-option` when `onToggleEliminate && !checked`:
  ```tsx
  <button
    type="button"
    className="option-strike-btn"
    data-study-ui
    data-dictionary-ui
    aria-pressed={isEliminated}
    aria-label={`${isEliminated ? "Bỏ gạch" : "Gạch bỏ"} đáp án ${optionLetter(item.ordinal)}`}
    title="Chuột phải hoặc bấm để gạch bỏ đáp án loại trừ"
    disabled={!canEliminate}
    onClick={(event) => {
      event.preventDefault();
      event.stopPropagation();
      onToggleEliminate(item.ordinal);
    }}
  >
    ×
  </button>
  ```

- [ ] **Step 5: Wire elimination state in `src/features/reading/exam-controller.tsx` and add CSS in `practice-tools.css`**

- Hydrate `eliminations` state from `loadEliminations(localStorage, session.id)` in `useEffect`.
- Add `handleToggleEliminate(questionId, option, selectedOption)` that updates state and persists via `saveEliminations`.
- Inside `choose(...)`, when `option !== null` and `targetQuestion`, call `clearOptionElimination` so selecting a struck option un-strikes it automatically.
- Pass `eliminated={new Set(eliminations[item.id] ?? [])}` and `onToggleEliminate={(opt) => handleToggleEliminate(item.id, opt, answers[item.position])}` to `<QuestionPanel>`.
- In `src/features/reading/practice-tools.css`, style `.exam-option[data-eliminated="true"]` (dimmed `opacity: 0.56`, `text-decoration: line-through` on `.exam-option-content` and `.option-letter`) and `.option-strike-btn` (`margin-inline-start: auto`, subtle ghost button that highlights on hover/active/pressed, hidden when disabled on checked questions).

- [ ] **Step 6: Run tests & typecheck**

Run: `npm.cmd test -- tests/unit/option-eliminations.test.ts; npm.cmd run typecheck`
Expected: PASS, 0 TypeScript errors.

- [ ] **Step 7: Commit**

```powershell
git add src/features/reading/option-eliminations.ts src/features/reading/exam-panels.tsx src/features/reading/exam-controller.tsx src/features/reading/practice-tools.css tests/unit/option-eliminations.test.ts
git commit -m "feat(reading): add option strikethrough via right-click and toggle button"
```

---

### Task 4: Draggable Split-Pane Resizer & Full-Width Exam Room

**Files:**
- Create: `src/features/reading/split-pane.tsx`
- Modify: `src/features/reading/exam-controller.tsx`
- Modify: `src/features/reading/review-controller.tsx`
- Modify: `src/app/learner.css`
- Modify: `src/features/reading/practice-tools.css`
- Test: `tests/unit/split-pane.test.ts`

**Interfaces:**
- Consumes: React refs, Pointer Events, `Storage`
- Produces:
  - `src/features/reading/split-pane.tsx`:
    - `export const SPLIT_MIN = 35`
    - `export const SPLIT_MAX = 70`
    - `export const SPLIT_DEFAULT = 55`
    - `export const SPLIT_WIDE = 64`
    - `export const SPLIT_STORAGE_KEY = "reading-split-ratio:v1"`
    - `export function clampSplitRatio(value: number): number`
    - `export function readSplitRatio(storage: Pick<Storage, "getItem">): number`
    - `export function writeSplitRatio(storage: Pick<Storage, "setItem">, ratio: number): boolean`
    - `export function stepSplitRatio(current: number, key: string): number | null`
    - `export function useSplitRatio(): { ratio: number; setRatio: (next: number) => void; resetRatio: () => void; isWide: boolean; toggleWide: () => void }`
    - `export function SplitPaneResizer({ containerRef, ratio, onChange, onReset }: { containerRef: RefObject<HTMLElement | null>; ratio: number; onChange: (next: number) => void; onReset: () => void }): ReactNode`

- [ ] **Step 1: Write failing unit tests for `split-pane.ts` pure helpers**

Create `tests/unit/split-pane.test.ts` testing:
```ts
import { describe, expect, it } from "vitest";
import {
  SPLIT_DEFAULT,
  SPLIT_MAX,
  SPLIT_MIN,
  clampSplitRatio,
  readSplitRatio,
  stepSplitRatio,
  writeSplitRatio,
} from "@/features/reading/split-pane";

describe("split-pane helpers", () => {
  it("clamps ratio strictly between 35 and 70", () => {
    expect(clampSplitRatio(10)).toBe(SPLIT_MIN);
    expect(clampSplitRatio(95)).toBe(SPLIT_MAX);
    expect(clampSplitRatio(52.4)).toBe(52.4);
    expect(clampSplitRatio(Number.NaN)).toBe(SPLIT_DEFAULT);
  });

  it("handles keyboard resizing and reset keys", () => {
    expect(stepSplitRatio(55, "ArrowLeft")).toBe(53);
    expect(stepSplitRatio(55, "ArrowRight")).toBe(57);
    expect(stepSplitRatio(35, "ArrowLeft")).toBe(35);
    expect(stepSplitRatio(70, "ArrowRight")).toBe(70);
    expect(stepSplitRatio(55, "Home")).toBe(35);
    expect(stepSplitRatio(55, "End")).toBe(70);
    expect(stepSplitRatio(64, "Enter")).toBe(55);
    expect(stepSplitRatio(55, "a")).toBeNull();
  });

  it("reads and writes localStorage safely with fallback to default", () => {
    expect(readSplitRatio({ getItem: () => "62" })).toBe(62);
    expect(readSplitRatio({ getItem: () => "999" })).toBe(70);
    expect(readSplitRatio({ getItem: () => "abc" })).toBe(SPLIT_DEFAULT);
    expect(
      writeSplitRatio(
        {
          setItem: () => {
            throw new Error("blocked");
          },
        },
        60,
      ),
    ).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- tests/unit/split-pane.test.ts`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/features/reading/split-pane.tsx`**

Implement:
- Pure helpers (`clampSplitRatio`, `readSplitRatio`, `writeSplitRatio`, `stepSplitRatio`).
- `useSplitRatio()`: initializes `ratio` to `SPLIT_DEFAULT` (`55`) for SSR safety, hydrates from `localStorage` in `useEffect`, exposes `setRatio` (clamped + persisted), `resetRatio` (`55`), `isWide` (`ratio >= 62`), and `toggleWide` (`isWide ? 55 : 64`).
- `SplitPaneResizer`:
  - Renders `<div role="separator" aria-orientation="vertical" aria-label="Kéo để thay đổi tỉ lệ cột đoạn văn và câu hỏi" aria-valuemin={35} aria-valuemax={70} aria-valuenow={Math.round(ratio)} tabIndex={0} className="split-resizer" data-dragging={dragging || undefined} title="Kéo để chỉnh độ rộng (nhấp đúp để đặt lại 55%)" />`.
  - On `onPointerDown`: calls `setPointerCapture(event.pointerId)`, tracks `dragging = true`, sets `document.body.style.userSelect = "none"`, and on `onPointerMove` computes `clampSplitRatio(((event.clientX - rect.left) / rect.width) * 100)` and updates `containerRef.current.style.setProperty("--split-left", `${next}%`)` directly for 60fps smoothness.
  - On `onPointerUp` / `onPointerCancel`: restores `userSelect`, sets `dragging = false`, and commits `onChange(lastRatio)` to React state + `localStorage`.
  - `onDoubleClick={onReset}` and `onKeyDown` using `stepSplitRatio`.

- [ ] **Step 4: Wire `useSplitRatio` + `<SplitPaneResizer>` into `exam-controller.tsx` and `review-controller.tsx`**

- In `src/features/reading/exam-controller.tsx`:
  - Replace `[widePassage, setWidePassage]` with `const split = useSplitRatio();` and a `splitBodyRef = useRef<HTMLDivElement>(null)`.
  - Set `style={{ "--split-left": `${split.ratio}%` } as CSSProperties}` on `.exam-body` when `entry.groupId !== null` and keep `data-wide-passage={split.isWide}` on `.exam-shell`.
  - Sync `"Đoạn văn rộng"` button to `aria-pressed={split.isWide}` and `onClick={split.toggleWide}`.
  - Render `<SplitPaneResizer containerRef={splitBodyRef} ratio={split.ratio} onChange={split.setRatio} onReset={split.resetRatio} />` directly between `<PassagePanel>` and `<section className="exam-pane question-pane">` when `activeWindow?.passages.length > 0`.
- In `src/features/reading/review-controller.tsx`:
  - Replace `[widePassage, setWidePassage]` with `const split = useSplitRatio();` and a `reviewSplitRef = useRef<HTMLDivElement>(null)`.
  - Set `style={{ "--split-left": `${split.ratio}%` } as CSSProperties}` on `.review-split` when `data.content.passages.length > 0` and keep `data-wide-passage={split.isWide}` on `.review-layout`.
  - Sync `"Đoạn văn rộng"` button to `aria-pressed={split.isWide}` and `onClick={split.toggleWide}`.
  - Render `<SplitPaneResizer containerRef={reviewSplitRef} ratio={split.ratio} onChange={split.setRatio} onReset={split.resetRatio} />` directly between `<section id="review-passages">` and `<article id="review-question">` when `data.content.passages.length > 0`.

- [ ] **Step 5: Update `src/app/learner.css` and `src/features/reading/practice-tools.css`**

- In `src/app/learner.css`:
  - Change `.learner-frame[data-view="exam"] > main.wrap` width from `min(82rem, calc(100% - 2rem))` to `calc(100% - 1.5rem)` (matching `[data-view="review"] > main.wrap`).
  - Under `@media (min-width: 768px)`:
    - Update `.learner-frame .exam-body[data-has-passage="true"]` and `.learner-frame .review-split[data-passage="true"]` to:
      ```css
      grid-template-columns: minmax(0, var(--split-left, 55%)) 12px minmax(0, 1fr);
      column-gap: 0;
      ```
    - Remove the old fixed `data-wide-passage="true"` column overrides in `learner.css` and `practice-tools.css` (since `--split-left` now drives both drag and `"Đoạn văn rộng"`).
  - Under `@media (max-width: 767px)`:
    - Hide `.split-resizer { display: none; }`.
- In `src/features/reading/practice-tools.css`:
  - Add `.split-resizer` styles: 12px wide vertical track (`cursor: col-resize`, `touch-action: none`, `display: flex`, `align-items: center`, `justify-content: center`) with a subtle 3px × 36px centered handle bar (`::after`) that illuminates to `var(--primary)` on `:hover`, `:focus-visible`, and `[data-dragging="true"]`.

- [ ] **Step 6: Run tests & typecheck**

Run: `npm.cmd test -- tests/unit/split-pane.test.ts; npm.cmd run typecheck`
Expected: PASS, 0 TypeScript errors.

- [ ] **Step 7: Commit**

```powershell
git add src/features/reading/split-pane.tsx src/features/reading/exam-controller.tsx src/features/reading/review-controller.tsx src/app/learner.css src/features/reading/practice-tools.css tests/unit/split-pane.test.ts
git commit -m "feat(reading): add draggable split-pane resizer and full-width exam layout"
```

---

### Task 5: Full Regression Verification, Build & Browser Audit

**Files:**
- Modify: `docs/07_PROJECT_PROGRESS.md`
- Modify: `docs/08_DECISION_LOG.md`

**Interfaces:**
- Consumes: All modules from Tasks 1–4 + local production server (`http://127.0.0.1:3000`).
- Produces: Verified production build, passing test suites, and updated project progress & decision logs.

- [ ] **Step 1: Run full static checks and Vitest suite**

Run: `npm.cmd run typecheck; npm.cmd run lint; npm.cmd test; npm.cmd run test:bundle`
Expected: 0 TypeScript errors, 0 ESLint errors, all Vitest tests pass, bundle security check passes.

- [ ] **Step 2: Run production build**

Run: `npm.cmd run build`
Expected: Next.js production build succeeds cleanly.

- [ ] **Step 3: Verify interactively in Chromium (`1440px` desktop & `390px` mobile, light & dark)**

Verify on local server (`http://127.0.0.1:3000`) with 0 console/page errors and 0 HTTP 4xx/5xx:
1. **Practice & Mock Exam (Part 7):**
   - Exam room fills full viewport width (`calc(100% - 1.5rem)`), while Part 5 remains centered (`46rem`).
   - Select passage text → floating highlight toolbar appears above selection without colliding with `"Tra"` (in Practice) and works cleanly in Mock Test (where Dictionary remains blocked).
   - Apply Yellow / Green / Pink / Underline → reload page → highlights persist; select highlighted text → click `Bỏ tô` → highlight removed.
   - Right-click option B & click `×` on option C → both struck through; reload → persists; click option B to select → strike clears automatically; right-clicking selected option B does not erase choice.
   - Drag split-pane resizer to ~65% → smooth resize, reload → ratio persists; double-click resets to 55%; click `"Đoạn văn rộng"` toggles 64% ↔ 55%.
2. **Review page:**
   - Passage highlights made in Exam/Practice appear on Review for the same `versionId`, and new highlights can be added/removed.
   - Split-pane resizer drags smoothly and shares the saved ratio.
3. **Mobile (`390px`):**
   - Split resizer is hidden; single-column layout has 0 horizontal overflow (`scrollWidth <= innerWidth`).

- [ ] **Step 4: Update `docs/07_PROJECT_PROGRESS.md` and `docs/08_DECISION_LOG.md`**

Append a concise checkpoint entry documenting the Wave 1 Reading UX tools, verification commands/results, and any design decisions (e.g., `localStorage` keys, toolbar placement above selection, selected-option strike guard).

- [ ] **Step 5: Commit documentation updates**

```powershell
git add docs/07_PROJECT_PROGRESS.md docs/08_DECISION_LOG.md
git commit -m "docs: record Wave 1 reading highlight, strikethrough, and split-pane delivery"
```
