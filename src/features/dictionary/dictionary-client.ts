import {
  dictionaryKind,
  type DictionaryKind,
  type DictionaryScope,
  type LookupResponse,
  type VocabularyResponse,
  type VocabularyAction,
  type VocabularyMutationResponse,
} from "./dictionary-contract";

export class DictionaryError extends Error {
  constructor(
    message: string,
    public code = "NETWORK_ERROR",
    public status = 0,
  ) {
    super(message);
  }
}

async function result<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null);
  if (!response.ok)
    throw new DictionaryError(
      body?.message ?? "Chưa xử lý được yêu cầu. Hãy thử lại.",
      body?.code ?? "REQUEST_FAILED",
      response.status,
    );
  return body as T;
}

export async function dictionaryPost<T>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const timeout = AbortSignal.timeout(25000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const csrf = await fetch("/api/v1/exam-sessions/csrf", {
    cache: "no-store",
    signal: requestSignal,
  }).then(result<{ csrfToken: string }>);
  return fetch(path, {
    method: "POST",
    cache: "no-store",
    signal: requestSignal,
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrf.csrfToken,
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  }).then(result<T>);
}

// Always reach the server before showing lookup data. No browser cache can
// authorize a scope or override the actor-wide active mock restriction.
export function lookupTerm(
  text: string,
  context: string,
  scope: DictionaryScope,
  signal: AbortSignal,
  generate = false,
  kind?: DictionaryKind,
) {
  return dictionaryPost<LookupResponse>(
    "/api/v1/dictionary/lookup",
    { text, context, kind: kind ?? dictionaryKind(text), scope, generate },
    signal,
  );
}

export function loadVocabulary(
  scope: DictionaryScope,
  filters: Record<string, string> = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ ...filters, scope: scope.scope });
  if (scope.id) params.set("id", scope.id);
  if (scope.position !== undefined)
    params.set("position", String(scope.position));
  return fetch("/api/v1/vocabulary?" + params, {
    cache: "no-store",
    signal,
  }).then(result<VocabularyResponse>);
}

export function changeVocabulary(body: VocabularyAction) {
  return dictionaryPost<VocabularyMutationResponse>("/api/v1/vocabulary", body);
}
