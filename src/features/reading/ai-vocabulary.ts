export type AiVocabularyItem = {
  term: string;
  meaningVi: string;
  partOfSpeech?: string;
  ipa?: string;
  cefrLevel?: string;
};

export function vocabularyTermKey(term: string): string {
  return term.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
}

const optionalText = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

/**
 * Merges vocabulary lists from several questions of the same passage group,
 * de-duplicating by normalized English term while keeping the richest metadata
 * for each word. Pure and client-safe so callers never trigger another LLM call.
 */
export function mergeVocabularyItems(
  lists: readonly (readonly AiVocabularyItem[])[],
): AiVocabularyItem[] {
  const merged = new Map<string, AiVocabularyItem>();
  for (const list of lists) {
    for (const item of list) {
      const term = item.term.replace(/\s+/g, " ").trim();
      const key = vocabularyTermKey(term);
      if (!key) continue;
      const meaningVi = item.meaningVi.trim();
      const partOfSpeech = optionalText(item.partOfSpeech);
      const ipa = optionalText(item.ipa);
      const cefrLevel = optionalText(item.cefrLevel);
      const previous = merged.get(key);
      if (!previous) {
        merged.set(key, {
          term,
          meaningVi,
          ...(partOfSpeech ? { partOfSpeech } : {}),
          ...(ipa ? { ipa } : {}),
          ...(cefrLevel ? { cefrLevel } : {}),
        });
        continue;
      }
      const nextMeaning = previous.meaningVi || meaningVi;
      const nextPos = previous.partOfSpeech ?? partOfSpeech;
      const nextIpa = previous.ipa ?? ipa;
      const nextCefr = previous.cefrLevel ?? cefrLevel;
      merged.set(key, {
        term: previous.term,
        meaningVi: nextMeaning,
        ...(nextPos ? { partOfSpeech: nextPos } : {}),
        ...(nextIpa ? { ipa: nextIpa } : {}),
        ...(nextCefr ? { cefrLevel: nextCefr } : {}),
      });
    }
  }
  return [...merged.values()];
}
