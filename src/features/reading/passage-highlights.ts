import type { TextAnchor } from "./text-anchor";

export type HighlightStyle = "yellow" | "green" | "pink" | "underline";

export const HIGHLIGHT_STYLES: readonly HighlightStyle[] = [
  "yellow",
  "green",
  "pink",
  "underline",
];

export const MAX_HIGHLIGHTS = 200;

export type PassageHighlight = TextAnchor & {
  id: string;
  style: HighlightStyle;
};

export function highlightStorageKey(versionId: string): string {
  return `reading-highlights:v1:${versionId}`;
}

function isHighlightStyle(value: unknown): value is HighlightStyle {
  return (
    typeof value === "string" &&
    (HIGHLIGHT_STYLES as readonly string[]).includes(value)
  );
}

function isValidHighlight(item: unknown): item is PassageHighlight {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    record.id.length > 0 &&
    typeof record.quote === "string" &&
    record.quote.trim().length > 0 &&
    record.quote.length <= 2000 &&
    typeof record.start === "number" &&
    typeof record.end === "number" &&
    Number.isInteger(record.start) &&
    Number.isInteger(record.end) &&
    record.start >= 0 &&
    record.end > record.start &&
    (record.unit === undefined || record.unit === "cp") &&
    typeof record.block === "string" &&
    typeof record.field === "string" &&
    typeof record.question === "string" &&
    typeof record.passage === "string" &&
    isHighlightStyle(record.style)
  );
}

function sameContainer(a: TextAnchor, b: TextAnchor): boolean {
  return (
    a.passage === b.passage &&
    a.block === b.block &&
    a.field === b.field &&
    a.question === b.question
  );
}

export function loadPassageHighlights(
  storage: Pick<Storage, "getItem">,
  versionId: string,
): PassageHighlight[] {
  try {
    const raw = storage.getItem(highlightStorageKey(versionId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHighlight).slice(-MAX_HIGHLIGHTS);
  } catch {
    return [];
  }
}

export function savePassageHighlights(
  storage: Pick<Storage, "setItem">,
  versionId: string,
  items: PassageHighlight[],
): boolean {
  try {
    storage.setItem(
      highlightStorageKey(versionId),
      JSON.stringify(items.slice(-MAX_HIGHLIGHTS)),
    );
    return true;
  } catch {
    return false;
  }
}

export function addPassageHighlight(
  items: PassageHighlight[],
  anchor: TextAnchor,
  style: HighlightStyle,
  id?: string,
): PassageHighlight[] {
  const nextId =
    id ??
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
  const existingIndex = items.findIndex(
    (item) =>
      sameContainer(item, anchor) &&
      item.start === anchor.start &&
      item.end === anchor.end &&
      item.quote === anchor.quote,
  );
  if (existingIndex >= 0) {
    return items.map((item, idx) =>
      idx === existingIndex ? { ...item, style } : item,
    );
  }
  const next: PassageHighlight[] = [...items, { ...anchor, id: nextId, style }];
  return next.length > MAX_HIGHLIGHTS ? next.slice(-MAX_HIGHLIGHTS) : next;
}

export function removePassageHighlight(
  items: PassageHighlight[],
  id: string,
): PassageHighlight[] {
  return items.filter((item) => item.id !== id);
}

export function findOverlappingHighlights(
  items: PassageHighlight[],
  anchor: TextAnchor,
): PassageHighlight[] {
  return items.filter(
    (item) =>
      sameContainer(item, anchor) &&
      item.start < anchor.end &&
      item.end > anchor.start,
  );
}
