import "server-only";
import {
  canonicalJson,
  sha256,
  type Query,
} from "@/features/imports/content-write";
import type { DictionaryKind, DictionarySource } from "./dictionary-contract";
export type DictionaryCacheKind = "lexical" | "contextual" | "translation";
export function dictionaryCacheKey(input: {
  text: string;
  kind: DictionaryKind;
  provider: string;
  model: string;
  source?: DictionarySource | null;
  cacheKind?: DictionaryCacheKind;
}) {
  return sha256(
    canonicalJson({
      ...input,
      text: input.text.normalize("NFC"),
      language: "vi",
      promptVersion: "dictionary-v2",
      schemaVersion: 1,
    }),
  );
}
export const cacheKey = dictionaryCacheKey;
export async function assertDictionaryAllowed(query: Query) {
  const {
    rows: [row],
  } = await query<{ actor: string }>(
    "SELECT reading.dictionary_assert_allowed() AS actor",
  );
  return row.actor;
}
export async function dictionaryCache(
  query: Query,
  action: "get" | "claim" | "complete" | "fail",
  kind: DictionaryCacheKind,
  key: string,
  token: string | null = null,
  payload: unknown = null,
  provider = "mock",
  model = "fixture",
  rate = 5,
) {
  return (
    await query<{ value: { status: string; payload?: unknown } | null }>(
      "SELECT reading.dictionary_cache($1,$2,$3,$4,$5,$6,$7,$8) AS value",
      [action, kind, key, token, payload, provider, model, rate],
    )
  ).rows[0].value;
}
