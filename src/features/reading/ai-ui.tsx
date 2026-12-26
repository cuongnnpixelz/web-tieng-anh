"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/reading-ui";
import {
  changeVocabulary,
  DictionaryError,
} from "@/features/dictionary/dictionary-client";
import type { DictionaryScope } from "@/features/dictionary/dictionary-contract";
import { speakTerm } from "@/features/dictionary/pronunciation";
import type { Part } from "@/features/imports/content-contract";
import type { AiExplanation, VerifiedExplanation } from "./ai-content";
import {
  mergeVocabularyItems,
  vocabularyTermKey,
  type AiVocabularyItem,
} from "./ai-vocabulary";
import { mutation } from "./client";

const path = "/api/v1/ai-explanations";
export type AiStatus = {
  status: string;
  explanation?: VerifiedExplanation | null;
  draft?: VerifiedExplanation | null;
  issues?: string[];
};

export async function readAi<T>(
  params: Record<string, string>,
  signal?: AbortSignal,
) {
  const response = await fetch(path + "?" + new URLSearchParams(params), {
    cache: "no-store",
    signal,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message);
  return data as T;
}

export const postAi = <T,>(data: Record<string, unknown>) =>
  mutation<T>("", "POST", data, undefined, true, path, 32000);

function QuestionTranslationCard({
  translation,
  optionTranslations,
  correctOption,
}: {
  translation: string;
  optionTranslations?: AiExplanation["optionTranslations"];
  correctOption?: AiExplanation["suggestedAnswer"];
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
  }, [translation, optionTranslations]);

  const sortedOptions = [...(optionTranslations ?? [])]
    .filter((item) => item.translationVi.trim().length > 0)
    .sort((a, b) => a.ordinal - b.ordinal);

  if (!translation.trim() && sortedOptions.length === 0) return null;

  return (
    <section className="ai-translation-card" aria-label="Dịch câu hỏi">
      <div className="ai-translation-header">
        <span className="ai-translation-title">
          <span className="ai-translation-icon" aria-hidden="true">
            文A
          </span>
          <span>Dịch câu hỏi</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={open}
          aria-label="Dịch câu hỏi"
          className="ai-translation-switch"
          data-checked={open ? "true" : "false"}
          onClick={() => setOpen((current) => !current)}
        >
          <span className="ai-translation-thumb" aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="ai-translation-body stack">
          {translation.trim() && (
            <p className="ai-translation-prompt">{translation}</p>
          )}
          {sortedOptions.length > 0 && (
            <ul className="ai-translation-options">
              {sortedOptions.map((item) => {
                const isCorrect = item.ordinal === correctOption;
                return (
                  <li
                    key={item.ordinal}
                    className="ai-translation-option"
                    data-correct={isCorrect ? "true" : undefined}
                  >
                    <span>{"ABCD"[item.ordinal - 1]}.</span>{" "}
                    {item.translationVi}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function displayIpa(value: string | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) return "";
  if (
    (trimmed.startsWith("/") && trimmed.endsWith("/")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  )
    return trimmed;
  const inner = trimmed.replace(/^\/+|\/+$/g, "").trim();
  return inner ? `/${inner}/` : "";
}

function vocabularyNote(item: AiVocabularyItem) {
  return [
    item.partOfSpeech?.trim(),
    displayIpa(item.ipa),
    item.cefrLevel?.trim(),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function RecommendedVocabularyCard({
  items,
  scope,
}: {
  items: readonly AiVocabularyItem[];
  scope: DictionaryScope;
}) {
  const mergedItems = mergeVocabularyItems([items]);
  const [enabled, setEnabled] = useState(true);
  const [showDetails, setShowDetails] = useState(true);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [pendingTerm, setPendingTerm] = useState<string | null>(null);
  const [batchSaving, setBatchSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    setPendingTerm(null);
  }, [scope.scope, scope.id, scope.position]);

  if (!mergedItems.length) return null;

  const remaining = mergedItems.filter(
    (item) => !saved[vocabularyTermKey(item.term)],
  );
  const allBusy = batchSaving || pendingTerm !== null;

  // AI may extract a collocation that is not verbatim in the source, or a
  // short word that occurs in several fields of the group. Keep the source
  // coordinates when they are unambiguous; otherwise still let the learner
  // save the word and its AI meaning in the basket.
  const saveItemInScope = async (item: AiVocabularyItem) => {
    const note = vocabularyNote(item);
    const payload = {
      action: "save" as const,
      text: item.term,
      meaningVi: item.meaningVi,
      ...(note ? { note } : {}),
    };
    try {
      await changeVocabulary({ ...payload, scope });
    } catch (cause) {
      if (
        cause instanceof DictionaryError &&
        (cause.code === "AMBIGUOUS_SOURCE" ||
          cause.code === "TEXT_OUTSIDE_SOURCE")
      ) {
        await changeVocabulary({ ...payload, scope: { scope: "library" } });
        return;
      }
      throw cause;
    }
  };

  const saveItem = async (item: AiVocabularyItem) => {
    const key = vocabularyTermKey(item.term);
    setError("");
    setPendingTerm(key);
    try {
      await saveItemInScope(item);
      setSaved((previous) => ({ ...previous, [key]: true }));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Chưa lưu được từ này vào giỏ từ vựng.",
      );
    } finally {
      setPendingTerm(null);
    }
  };

  const saveAll = async () => {
    if (!remaining.length || batchSaving) return;
    setError("");
    setBatchSaving(true);
    let failure = "";
    for (const item of remaining) {
      const key = vocabularyTermKey(item.term);
      try {
        await saveItemInScope(item);
        setSaved((previous) => ({ ...previous, [key]: true }));
      } catch (cause) {
        failure =
          cause instanceof Error
            ? cause.message
            : "Chưa lưu được từ này vào giỏ từ vựng.";
        break;
      }
    }
    setBatchSaving(false);
    if (failure) setError(failure);
  };

  const playAudio = async (term: string) => {
    setError("");
    try {
      const message = await speakTerm(term, "US");
      if (message) setError(message);
    } catch {
      setError("Chưa phát được âm thanh.");
    }
  };

  return (
    <section
      className="ai-vocab-card"
      aria-label="Từ vựng nên học"
      data-collapsed={enabled ? "false" : "true"}
    >
      <div className="ai-vocab-card-header">
        <span className="ai-vocab-card-title">
          <span className="ai-vocab-card-icon" aria-hidden="true">
            📖
          </span>
          <span>Từ vựng nên học</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Hiện từ vựng nên học"
          className="ai-translation-switch ai-vocab-switch"
          data-checked={enabled ? "true" : "false"}
          onClick={() => setEnabled((current) => !current)}
        >
          <span className="ai-translation-thumb" aria-hidden="true" />
        </button>
      </div>
      {enabled && (
        <div className="ai-vocab-card-body">
          <div className="ai-vocab-card-toolbar">
            <span className="ai-vocab-card-count">{mergedItems.length} từ</span>
            <div className="ai-vocab-card-actions">
              <button
                type="button"
                className="ai-vocab-detail-btn"
                aria-pressed={showDetails}
                onClick={() => setShowDetails((current) => !current)}
              >
                👁 Chi tiết
              </button>
              <button
                type="button"
                className="ai-vocab-add-all-btn"
                disabled={allBusy || remaining.length === 0}
                data-complete={remaining.length === 0 ? "true" : "false"}
                onClick={() => void saveAll()}
              >
                {remaining.length === 0
                  ? "✓ Đã thêm tất cả"
                  : `+ Thêm tất cả (${remaining.length})`}
              </button>
            </div>
          </div>
          {error && (
            <p className="ai-vocab-card-error" role="alert">
              {error}
            </p>
          )}
          <ul className="ai-vocab-card-list">
            {mergedItems.map((item) => {
              const key = vocabularyTermKey(item.term);
              const isSaved = Boolean(saved[key]);
              const ipa = displayIpa(item.ipa);
              const pos = item.partOfSpeech?.trim();
              const cefr = item.cefrLevel?.trim();
              return (
                <li
                  key={key}
                  className="ai-vocab-item-card"
                  data-saved={isSaved ? "true" : "false"}
                >
                  <div className="ai-vocab-item-top">
                    <span className="ai-vocab-item-term" lang="en">
                      {item.term}
                    </span>
                    {pos && <span className="ai-vocab-pos">{pos}</span>}
                    {cefr && <span className="ai-vocab-cefr">{cefr}</span>}
                    <button
                      type="button"
                      className="ai-vocab-add-btn"
                      disabled={isSaved || allBusy}
                      onClick={() => void saveItem(item)}
                    >
                      {isSaved
                        ? "✓ Đã thêm"
                        : pendingTerm === key
                          ? "Đang thêm…"
                          : "+ Thêm"}
                    </button>
                  </div>
                  {showDetails && (
                    <div className="ai-vocab-ipa-row">
                      <span className="ai-vocab-ipa" lang="en">
                        {ipa || "Chưa có phiên âm"}
                      </span>
                      <button
                        type="button"
                        className="ai-vocab-audio-btn"
                        aria-label={`Nghe phát âm ${item.term} (giọng Mỹ)`}
                        title="Nghe phát âm (US)"
                        onClick={() => void playAudio(item.term)}
                      >
                        <span aria-hidden="true">🔊</span>
                      </button>
                    </div>
                  )}
                  <p className="ai-vocab-meaning">{item.meaningVi}</p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export function ExplanationText({
  content,
  onJumpEvidence,
  hidePassageTranslations = false,
  part,
  dictionaryScope,
}: {
  content: AiExplanation;
  onJumpEvidence?: (index: number) => void;
  hidePassageTranslations?: boolean;
  part?: Part;
  dictionaryScope?: DictionaryScope;
}) {
  return (
    <div className="stack">
      <p className="muted">{content.questionType}</p>
      <QuestionTranslationCard
        translation={content.translation}
        optionTranslations={content.optionTranslations}
        correctOption={content.suggestedAnswer}
      />
      <p>{content.explanation}</p>
      {!!content.analysisSteps?.length && (
        <section>
          <h4>Phân tích từng bước</h4>
          <ol>
            {content.analysisSteps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </section>
      )}
      <dl className="review-vocabulary">
        {content.optionExplanations.map(({ ordinal, text }) => (
          <div key={ordinal}>
            <dt>{"ABCD"[ordinal - 1]}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      {content.grammar && (
        <div>
          <h4>Ngữ pháp</h4>
          <p>{content.grammar}</p>
        </div>
      )}
      {content.paraphrase?.trim() && (() => {
        const lines = content.paraphrase
          .split(/\r?\n+/)
          .map((line) => line.replace(/^\s*(?:[-•*]\s*)?(?:paraphrase\s*:\s*)/i, "").trim())
          .filter(Boolean);
        if (!lines.length) return null;
        return (
          <section className="ai-paraphrase-box" aria-label="Diễn đạt tương đương">
            {lines.length === 1 ? (
              <p className="ai-paraphrase-line">
                <span className="ai-paraphrase-badge">Paraphrase:</span>{" "}
                <span>{lines[0]}</span>
              </p>
            ) : (
              <div className="stack">
                <span className="ai-paraphrase-badge">Paraphrase:</span>
                <ul className="ai-paraphrase-list">
                  {lines.map((line, index) => (
                    <li key={index}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        );
      })()}
      {!hidePassageTranslations && !!content.passageTranslations?.length && (
        <details className="review-translation">
          <summary>Dịch đoạn văn</summary>
          {content.passageTranslations.map((item) => (
            <p key={item.passageId}>{item.translationVi}</p>
          ))}
        </details>
      )}
      {!!content.testTips?.length && (
        <section className="ai-test-tips">
          <h4>Mẹo làm bài</h4>
          <ul>
            {content.testTips.map((tip, index) => (
              <li key={index}>{tip}</li>
            ))}
          </ul>
        </section>
      )}
      {!!content.vocabulary.length && (
        part === 5 && dictionaryScope ? (
          <RecommendedVocabularyCard
            items={content.vocabulary}
            scope={dictionaryScope}
          />
        ) : (
          <dl className="review-vocabulary ai-vocabulary-list">
            {content.vocabulary.map((item, index) => (
              <div key={index}>
                <dt className="ai-vocab-term" lang="en">
                  {item.term}
                </dt>
                <dd>{item.meaningVi}</dd>
              </div>
            ))}
          </dl>
        )
      )}
      {content.evidence.map(({ quote }, index) => (
        <blockquote key={index}>
          {quote}
          {onJumpEvidence && (
            <Button variant="outline" onClick={() => onJumpEvidence(index)}>
              Xem dẫn chứng {index + 1}
            </Button>
          )}
        </blockquote>
      ))}
    </div>
  );
}

export function AiFeedback({
  scope,
  id,
  position,
  autoGenerate = false,
  hidePassageTranslations = false,
  part,
  dictionaryScope,
  onEvidence,
  onJumpEvidence,
}: {
  scope: "practice" | "result";
  id: string;
  position: number;
  autoGenerate?: boolean;
  hidePassageTranslations?: boolean;
  part?: Part;
  dictionaryScope?: DictionaryScope;
  onEvidence?: (position: number, value: VerifiedExplanation) => void;
  onJumpEvidence?: (index: number) => void;
}) {
  const [value, setValue] = useState<AiStatus | null>(null);
  const [busy, setBusy] = useState(autoGenerate);
  const [error, setError] = useState("");
  const [requestSequence, setRequestSequence] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    if (
      onEvidence &&
      value?.explanation &&
      Array.isArray(value.explanation.issues) &&
      Array.isArray(value.explanation.evidenceOffsets) &&
      !value.explanation.issues.length
    )
      onEvidence?.(position, value.explanation);
  }, [value?.explanation, position, onEvidence]);
  const pending =
    value?.status === "running" || value?.status === "pending_review";
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempted = false;
    setError("");
    setBusy(autoGenerate || requestSequence > 0);
    const load = async () => {
      try {
        let result = await readAi<AiStatus>(
          { scope, id, position: String(position) },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (
          !attempted &&
          ((autoGenerate && result.status === "missing") ||
            (requestSequence > 0 &&
              ["missing", "failed", "needs_review"].includes(result.status)))
        ) {
          attempted = true;
          setBusy(true);
          result = await postAi<AiStatus>({
            scope,
            id,
            position,
            action: "generate",
            retry:
              result.status === "failed" || result.status === "needs_review",
          });
        }
        if (controller.signal.aborted) return;
        setValue(result);
        setBusy(false);
        if (["running", "pending_review"].includes(result.status)) {
          timer = setTimeout(() => void load(), 4000);
        }
      } catch (cause) {
        if (controller.signal.aborted) return;
        setBusy(false);
        setValue(null);
        setError(
          cause instanceof Error ? cause.message : "Chưa tải được lời giải.",
        );
      }
    };
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [scope, id, position, autoGenerate, requestSequence]);

  if ((!value && !busy && !error) || value?.status === "official") return null;
  if (value?.explanation)
    return (
      <section className="card stack">
        <div className="section-title">
          <h3>Lời giải AI</h3>
          <div className="actions">
            {value.status === "needs_review" && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  setRequestSequence((sequence) => sequence + 1);
                }}
              >
                {busy ? "Đang tạo lại…" : "Tạo lại dẫn chứng"}
              </Button>
            )}
            <Button
              variant="outline"
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((current) => !current)}
            >
              {collapsed ? "Hiện lời giải" : "Ẩn lời giải"}
            </Button>
          </div>
        </div>
        {value.status === "needs_review" && (
          <p className="muted" role="status">
            Chưa gắn được vị trí dẫn chứng tự động trong đoạn văn. Bạn vẫn có thể
            xem lời giải bên dưới hoặc bấm &ldquo;Tạo lại dẫn chứng&rdquo;.
          </p>
        )}
        {!collapsed && (
          <ExplanationText
            content={value.explanation.content}
            onJumpEvidence={onJumpEvidence}
            hidePassageTranslations={hidePassageTranslations}
            part={part}
            dictionaryScope={dictionaryScope}
          />
        )}
      </section>
    );

  return (
    <div className="stack">
      {busy || pending ? (
        <p role="status">
          {busy || value?.status === "running"
            ? "Đang tạo lời giải…"
            : "Lời giải đang chờ duyệt trong Studio."}
        </p>
      ) : (
        <div className="stack">
          {value?.status === "needs_review" && (
            <p role="status">
              Lời giải cần rà soát trong Studio (thiếu hoặc lệch dẫn chứng).
            </p>
          )}
          <div>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                setRequestSequence((sequence) => sequence + 1);
              }}
            >
              {busy
                ? "Đang tạo lời giải…"
                : value?.status === "needs_review"
                  ? "Tạo lại lời giải AI"
                  : error || value?.status === "failed"
                    ? "Thử lại giải thích AI"
                    : "Giải thích bằng AI"}
            </Button>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function ResultAiBatch({ id }: { id: string }) {
  const [selection, setSelection] = useState("incorrect");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [batchId, setBatchId] = useState("");
  return (
    <details className="card stack">
      <summary>Tạo lời giải AI hàng loạt</summary>
      <div className="stack">
        <label>
          Phạm vi{" "}
          <select
            value={selection}
            onChange={(event) => setSelection(event.target.value)}
          >
            <option value="incorrect">Các câu sai</option>
            <option value="all">Toàn bộ đề</option>
          </select>
        </label>
        <Button
          disabled={busy}
          variant="outline"
          onClick={async () => {
            if (
              !window.confirm(
                "Tạo tác vụ AI cho các câu chưa có lời giải trong phạm vi đã chọn?",
              )
            )
              return;
            setBusy(true);
            try {
              const batch = await postAi<{ id: string }>({
                scope: "result",
                action: "batch",
                id,
                selection,
                confirm: true,
              });
              setBatchId(batch.id);
              setMessage("Đã lưu hàng đợi.");
            } catch (error) {
              setMessage((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Xác nhận tạo hàng đợi
        </Button>
        {message && <p role="status">{message}</p>}
        {batchId && (
          <a href={"/admin/ai-explanations?batch=" + batchId}>
            Mở hàng đợi trong Studio
          </a>
        )}
      </div>
    </details>
  );
}
