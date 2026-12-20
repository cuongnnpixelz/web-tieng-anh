"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/reading-ui";
import type { AiExplanation, VerifiedExplanation } from "./ai-content";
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

export function ExplanationText({
  content,
  onJumpEvidence,
}: {
  content: AiExplanation;
  onJumpEvidence?: (index: number) => void;
}) {
  return (
    <div className="stack">
      <p className="muted">{content.questionType}</p>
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
            {content.optionTranslations?.find(
              (item) => item.ordinal === ordinal,
            )?.translationVi && (
              <dd className="muted">
                {
                  content.optionTranslations.find(
                    (item) => item.ordinal === ordinal,
                  )?.translationVi
                }
              </dd>
            )}
          </div>
        ))}
      </dl>
      {content.grammar && (
        <div>
          <h4>Ngữ pháp</h4>
          <p>{content.grammar}</p>
        </div>
      )}
      {content.translation && (
        <div>
          <h4>Bản dịch</h4>
          <p>{content.translation}</p>
        </div>
      )}
      {content.paraphrase && (
        <div>
          <h4>Diễn đạt tương đương</h4>
          <p>{content.paraphrase}</p>
        </div>
      )}
      {!!content.passageTranslations?.length && (
        <details className="review-translation">
          <summary>Dịch đoạn văn</summary>
          {content.passageTranslations.map((item) => (
            <p key={item.passageId}>{item.translationVi}</p>
          ))}
        </details>
      )}
      {!!content.testTips?.length && (
        <section>
          <h4>Mẹo làm bài</h4>
          <ul>
            {content.testTips.map((tip, index) => (
              <li key={index}>{tip}</li>
            ))}
          </ul>
        </section>
      )}
      {!!content.vocabulary.length && (
        <dl className="review-vocabulary">
          {content.vocabulary.map((item, index) => (
            <div key={index}>
              <dt>{item.term}</dt>
              <dd>{item.meaningVi}</dd>
            </div>
          ))}
        </dl>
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
  onEvidence,
  onJumpEvidence,
}: {
  scope: "practice" | "result";
  id: string;
  position: number;
  autoGenerate?: boolean;
  onEvidence?: (position: number, value: VerifiedExplanation) => void;
  onJumpEvidence?: (index: number) => void;
}) {
  const [value, setValue] = useState<AiStatus | null>(null);
  const [busy, setBusy] = useState(autoGenerate);
  const [error, setError] = useState("");
  const [requestSequence, setRequestSequence] = useState(0);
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
        <h3>Lời giải AI</h3>
        <ExplanationText
          content={value.explanation.content}
          onJumpEvidence={onJumpEvidence}
        />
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
