export type DictionaryKind = "word" | "phrase" | "sentence";
export type DictionaryScope = {
  scope: "practice" | "result" | "library";
  id?: string;
  position?: number;
};
export type DictionarySource = {
  scope: DictionaryScope;
  versionId: string | null;
  questionId: string | null;
  passageId: string | null;
  blockId: string | null;
  field: string | null;
  startCp: number | null;
  endCp: number | null;
  quote: string;
  fingerprint: string;
  testTitle?: string;
  testId?: string;
  examYear?: number | null;
  part?: number | null;
};
export type DictionaryConfusable = {
  term: string;
  note: string;
};
export type DictionaryEntry = {
  term: string;
  lemma: string;
  partOfSpeech: string;
  meaningVi: string;
  otherMeanings: string[];
  ipaUs: string | null;
  ipaUk: string | null;
  cefr: string | null;
  collocations: { term: string; meaningVi: string }[];
  examples: { en: string; vi: string }[];
  synonyms: string[];
  antonyms: string[];
  wordFamily: { term: string; partOfSpeech: string; meaningVi: string }[];
  confusables: (string | DictionaryConfusable)[];
  toeicTip: string;
  source: "local" | "ai";
};
export type LookupRequest = {
  text: string;
  context?: string;
  kind?: DictionaryKind;
  scope: DictionaryScope;
  generate?: boolean;
};
export type LookupResponse = {
  status: "ready" | "not_found";
  entry: DictionaryEntry | null;
  cacheHit: boolean;
  source: DictionarySource | null;
};
export type VocabularyCollection = {
  id: string;
  name: string;
  createdAt: string;
};
export type VocabularyItem = {
  id: string;
  term: string;
  lemma: string;
  meaningVi: string;
  note: string;
  partOfSpeech: string;
  entry: DictionaryEntry | null;
  source: DictionarySource | null;
  collectionIds: string[];
  savedAt: string;
  updatedAt: string;
  dueAt: string;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  ease: number;
  revision: number;
  studied: boolean;
  legacy?: boolean;
};
export type DictionaryHighlight = {
  id: string;
  term: string;
  color: string;
  source: DictionarySource;
  wordId: string | null;
  createdAt: string;
};
export type VocabularyResponse = {
  items: VocabularyItem[];
  collections: VocabularyCollection[];
  highlights: DictionaryHighlight[];
  nextCursor: string | null;
  total: number;
  sourceGroups?: {
    tests: {
      id: string;
      title: string;
      total: number;
      parts: { part: number; total: number }[];
    }[];
    unclassified: number;
  };
};
export type VocabularyAction =
  | {
      action: "save";
      text: string;
      meaningVi?: string;
      note?: string;
      collectionId?: string;
      kind?: DictionaryKind;
      context?: string;
      scope: DictionaryScope;
    }
  | {
      action: "update";
      id: string;
      meaningVi?: string;
      note?: string;
      studied?: boolean;
      revision?: number;
      scope: DictionaryScope;
    }
  | { action: "remove"; id: string; scope: DictionaryScope }
  | {
      action: "collection";
      name: string;
      id?: string;
      remove?: boolean;
      scope: DictionaryScope;
    }
  | {
      action: "membership";
      id: string;
      collectionId: string;
      remove?: boolean;
      scope: DictionaryScope;
    }
  | {
      action: "review";
      id: string;
      grade: 0 | 1 | 2 | 3;
      revision: number;
      scope: DictionaryScope;
    }
  | {
      action: "highlight";
      text: string;
      context?: string;
      color?: string;
      wordId?: string;
      scope: DictionaryScope;
    }
  | { action: "remove-highlight"; id: string; scope: DictionaryScope };
export type SrsBucket = "all" | "due" | "new" | "mastered";

export const srsBucketLabels: Record<SrsBucket, string> = {
  all: "Tất cả",
  due: "Cần ôn hôm nay",
  new: "Mới",
  mastered: "Đã thuộc",
};

export function classifySrsBucket(
  item: Pick<VocabularyItem, "dueAt" | "intervalDays" | "repetitions" | "studied">,
  nowMs = Date.now(),
): Exclude<SrsBucket, "all"> {
  const dueMs = new Date(item.dueAt).getTime();
  const isDue = Number.isFinite(dueMs) && dueMs <= nowMs;
  if (item.repetitions === 0 && !item.studied) return "new";
  if (item.intervalDays >= 7 || (item.repetitions >= 2 && !isDue)) {
    return "mastered";
  }
  return isDue ? "due" : "mastered";
}

export function matchesSrsBucket(
  item: Pick<VocabularyItem, "dueAt" | "intervalDays" | "repetitions" | "studied">,
  bucket: SrsBucket,
  nowMs = Date.now(),
): boolean {
  if (bucket === "all") return true;
  const dueMs = new Date(item.dueAt).getTime();
  const isDue = Number.isFinite(dueMs) && dueMs <= nowMs;
  if (bucket === "due") return isDue;
  if (bucket === "new") return item.repetitions === 0 && !item.studied;
  return item.intervalDays >= 7 || (item.repetitions >= 2 && !isDue);
}

export function vocabularySourceHref(
  item: { source?: { scope: DictionaryScope } | null },
): string | null {
  const scope = item.source?.scope;
  if (!scope?.id) return null;
  if (scope.scope !== "result" && scope.scope !== "practice") return null;
  const base =
    scope.scope === "result"
      ? `/results/${scope.id}/review`
      : `/exam/${scope.id}`;
  return `${base}?position=${scope.position ?? 1}`;
}

export type VocabularyMutationResponse = {
  accepted: true;
  id: string;
  item?: VocabularyItem;
};

export function normalizeDictionaryText(text: string) {
  return text.normalize("NFC").trim().replace(/\s+/gu, " ");
}
export function dictionaryKind(text: string): DictionaryKind {
  const value = normalizeDictionaryText(text);
  return /[.!?]$/u.test(value) || value.split(" ").length > 12
    ? "sentence"
    : value.includes(" ")
      ? "phrase"
      : "word";
}

const uuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu.test(value);
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const bounded = (value: unknown, max = 2000): value is string =>
  typeof value === "string" &&
  Array.from(value).length <= max &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value);
export function parseDictionaryScope(value: unknown): DictionaryScope | null {
  if (
    !record(value) ||
    Object.keys(value).some((k) => !["scope", "id", "position"].includes(k))
  )
    return null;
  if (value.scope === "library")
    return Object.keys(value).length === 1 ? { scope: "library" } : null;
  if (
    (value.scope !== "practice" && value.scope !== "result") ||
    !uuid(value.id) ||
    typeof value.position !== "number" ||
    !Number.isInteger(value.position) ||
    value.position < 1 ||
    value.position > 100
  )
    return null;
  return {
    scope: value.scope,
    id: value.id.toLowerCase(),
    position: value.position,
  };
}
export function parseLookupRequest(value: unknown): LookupRequest | null {
  if (
    !record(value) ||
    Object.keys(value).some(
      (k) => !["text", "context", "kind", "scope", "generate"].includes(k),
    )
  )
    return null;
  const scope = parseDictionaryScope(value.scope);
  if (
    !scope ||
    !bounded(value.text) ||
    !normalizeDictionaryText(value.text) ||
    !/[\p{L}\p{N}]/u.test(value.text) ||
    (value.context !== undefined && !bounded(value.context)) ||
    (value.generate !== undefined && typeof value.generate !== "boolean") ||
    (value.kind !== undefined &&
      !["word", "phrase", "sentence"].includes(String(value.kind)))
  )
    return null;
  return {
    text: normalizeDictionaryText(value.text),
    context:
      typeof value.context === "string"
        ? normalizeDictionaryText(value.context)
        : undefined,
    kind:
      (value.kind as DictionaryKind | undefined) ?? dictionaryKind(value.text),
    scope,
    generate: value.generate === true,
  };
}
export function parseVocabularyAction(value: unknown): VocabularyAction | null {
  if (!record(value) || typeof value.action !== "string") return null;
  const scope = parseDictionaryScope(value.scope);
  const allowed: Record<string, string[]> = {
    save: ["text", "meaningVi", "note", "collectionId", "kind", "context"],
    update: ["id", "meaningVi", "note", "studied", "revision"],
    remove: ["id"],
    collection: ["id", "name", "remove"],
    membership: ["id", "collectionId", "remove"],
    review: ["id", "grade", "revision"],
    highlight: ["text", "context", "color", "wordId"],
    "remove-highlight": ["id"],
  };
  const fields = Object.hasOwn(allowed, value.action)
    ? allowed[value.action]
    : undefined;
  if (
    !scope ||
    !Array.isArray(fields) ||
    Object.keys(value).some((k) => !["action", "scope", ...fields].includes(k))
  )
    return null;
  for (const key of ["id", "collectionId", "wordId"])
    if (value[key] !== undefined && !uuid(value[key])) return null;
  for (const key of ["meaningVi", "note", "context"])
    if (value[key] !== undefined && !bounded(value[key])) return null;
  for (const key of ["studied", "remove"])
    if (value[key] !== undefined && typeof value[key] !== "boolean")
      return null;
  if (
    value.revision !== undefined &&
    (typeof value.revision !== "number" ||
      !Number.isSafeInteger(value.revision) ||
      value.revision < 0)
  )
    return null;
  if (
    ["update", "remove", "membership", "review", "remove-highlight"].includes(
      value.action,
    ) &&
    !uuid(value.id)
  )
    return null;
  if (
    value.action === "review" &&
    (!Number.isInteger(value.grade) ||
      ![0, 1, 2, 3].includes(Number(value.grade)) ||
      value.revision === undefined)
  )
    return null;
  if (value.action === "membership" && !uuid(value.collectionId)) return null;
  if (
    value.action === "collection" &&
    (!bounded(value.name, 80) ||
      !value.name.trim() ||
      (value.remove && !uuid(value.id)))
  )
    return null;
  if (
    ["save", "highlight"].includes(value.action) &&
    !parseLookupRequest({
      text: value.text,
      context: value.context,
      kind: value.kind,
      scope,
    })
  )
    return null;
  if (
    value.color !== undefined &&
    (typeof value.color !== "string" ||
      !["yellow", "green", "blue", "pink"].includes(value.color))
  )
    return null;
  if (value.action === "highlight" && scope.scope === "library") return null;
  return { ...value, scope } as VocabularyAction;
}
/** Intentionally conservative: an unverified inflection is never silently stemmed. */
export function conservativeLemma(text: string): string {
  return normalizeDictionaryText(text).toLocaleLowerCase("en-US");
}
const PART_OF_SPEECH_VI: Record<string, string> = {
  n: "danh từ",
  "n.": "danh từ",
  noun: "danh từ",
  v: "động từ",
  "v.": "động từ",
  verb: "động từ",
  adj: "tính từ",
  "adj.": "tính từ",
  adjective: "tính từ",
  adv: "trạng từ",
  "adv.": "trạng từ",
  adverb: "trạng từ",
  prep: "giới từ",
  "prep.": "giới từ",
  preposition: "giới từ",
  conj: "liên từ",
  "conj.": "liên từ",
  conjunction: "liên từ",
  pron: "đại từ",
  "pron.": "đại từ",
  pronoun: "đại từ",
  det: "từ hạn định",
  "det.": "từ hạn định",
  determiner: "từ hạn định",
  art: "mạo từ",
  article: "mạo từ",
  interj: "thán từ",
  interjection: "thán từ",
  "phrasal verb": "cụm động từ",
  "phr v": "cụm động từ",
  phrase: "cụm từ",
  idiom: "thành ngữ",
  modal: "động từ khuyết thiếu",
  "modal verb": "động từ khuyết thiếu",
  auxiliary: "trợ động từ",
  "auxiliary verb": "trợ động từ",
};
export function formatPartOfSpeechVi(value: string): string {
  const cleaned = normalizeDictionaryText(value);
  if (!cleaned) return "";
  return PART_OF_SPEECH_VI[cleaned.toLocaleLowerCase("en-US")] ?? cleaned;
}
export function normalizeConfusable(
  item: string | DictionaryConfusable,
): DictionaryConfusable {
  if (typeof item === "string") {
    const trimmed = normalizeDictionaryText(item);
    const match = trimmed.match(/^([^\u2013\u2014-]+?)\s+[\u2013\u2014-]\s+(.+)$/u);
    if (match) return { term: match[1].trim(), note: match[2].trim() };
    return { term: trimmed, note: "" };
  }
  return {
    term: normalizeDictionaryText(item.term),
    note: normalizeDictionaryText(item.note),
  };
}
export type SrsState = {
  intervalDays: number;
  repetitions: number;
  lapses: number;
  ease: number;
};
export function scheduleReview(
  state: SrsState,
  grade: 0 | 1 | 2 | 3,
  now: Date = new Date(),
) {
  const ease = Math.max(
    1.3,
    Math.min(3, state.ease + [-0.2, -0.1, 0, 0.1][grade]),
  );
  const intervalDays =
    grade === 0
      ? 1
      : state.repetitions === 0
        ? 1
        : state.repetitions === 1
          ? 3
          : Math.min(
              3650,
              Math.max(
                1,
                Math.round(
                  state.intervalDays *
                    ease *
                    (grade === 1 ? 0.7 : grade === 3 ? 1.3 : 1),
                ),
              ),
            );
  return {
    intervalDays,
    repetitions: grade === 0 ? 0 : state.repetitions + 1,
    lapses: state.lapses + (grade === 0 ? 1 : 0),
    ease,
    dueAt: new Date(now.getTime() + intervalDays * 86400000).toISOString(),
  };
}
