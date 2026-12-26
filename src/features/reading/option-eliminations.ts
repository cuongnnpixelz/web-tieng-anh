import { isOption, type Option } from "./contract";

export type EliminationMap = Record<string, Option[]>;

const MAX_QUESTIONS = 200;

export function eliminationStorageKey(sessionId: string): string {
  return `reading-eliminations:v1:${sessionId}`;
}

export function loadEliminations(
  storage: Pick<Storage, "getItem">,
  sessionId: string,
): EliminationMap {
  try {
    const raw = storage.getItem(eliminationStorageKey(sessionId));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const result: EliminationMap = {};
    const entries = Object.entries(parsed as Record<string, unknown>).slice(
      0,
      MAX_QUESTIONS,
    );
    for (const [questionId, value] of entries) {
      if (!questionId || !Array.isArray(value)) continue;
      const valid = [...new Set(value.filter((item): item is Option => isOption(item)))].sort(
        (a, b) => a - b,
      );
      if (valid.length > 0) result[questionId] = valid;
    }
    return result;
  } catch {
    return {};
  }
}

export function saveEliminations(
  storage: Pick<Storage, "setItem">,
  sessionId: string,
  map: EliminationMap,
): boolean {
  try {
    storage.setItem(eliminationStorageKey(sessionId), JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function toggleElimination(
  map: EliminationMap,
  questionId: string,
  option: Option,
  selectedOption?: Option,
): EliminationMap {
  if (selectedOption === option) return map;
  const current = map[questionId] ?? [];
  const exists = current.includes(option);
  const nextList = exists
    ? current.filter((item) => item !== option)
    : [...current, option].sort((a, b) => a - b);
  if (nextList.length === 0) {
    if (!(questionId in map)) return map;
    const next = { ...map };
    delete next[questionId];
    return next;
  }
  const next: EliminationMap = { ...map, [questionId]: nextList };
  const keys = Object.keys(next);
  if (keys.length > MAX_QUESTIONS) {
    delete next[keys[0]];
  }
  return next;
}

export function clearOptionElimination(
  map: EliminationMap,
  questionId: string,
  option: Option,
): EliminationMap {
  const current = map[questionId];
  if (!current || !current.includes(option)) return map;
  const nextList = current.filter((item) => item !== option);
  const next = { ...map };
  if (nextList.length === 0) delete next[questionId];
  else next[questionId] = nextList;
  return next;
}
