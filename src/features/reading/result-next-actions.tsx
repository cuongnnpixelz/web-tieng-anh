"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/reading-ui";
import { WorkspaceIcon } from "@/components/workspace-icon";
import {
  ExamRequestError,
  loadResultBlockingMocks,
  repeatExam,
} from "./client";
import { modeLabels } from "./contract";
import type { BlockingMock } from "./result-contract";

type ActionPrompt = { items: BlockingMock[] } | { error: string };

export function ResultNextActions({ resultId }: { resultId: string }) {
  const router = useRouter();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const repeatKey = useRef<string>(null);
  const request = useRef<AbortController>(null);
  const [prompt, setPrompt] = useState<ActionPrompt | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => request.current?.abort(), []);

  async function run() {
    if (request.current) return;
    const attempt = new AbortController();
    request.current = attempt;
    setBusy(true);

    function show(next: ActionPrompt) {
      setPrompt(next);
      if (!dialog.current?.open) dialog.current?.showModal();
    }

    try {
      try {
        const next = await repeatExam(
          resultId,
          false,
          (repeatKey.current ??= crypto.randomUUID()),
        );
        if (!attempt.signal.aborted) router.push("/exam/" + next.id);
        return;
      } catch (error) {
        if (
          !(error instanceof ExamRequestError) ||
          error.code !== "REPEAT_BLOCKED_DURING_MOCK"
        )
          throw error;
      }
      if (attempt.signal.aborted) return;
      const { items } = await loadResultBlockingMocks(resultId);
      if (attempt.signal.aborted) return;
      show({ items });
    } catch (error) {
      if (!attempt.signal.aborted) {
        show({
          error:
            error instanceof ExamRequestError
              ? error.message
              : "Chưa kết nối được với máy chủ. Hãy thử lại.",
        });
      }
    } finally {
      request.current = null;
      if (!attempt.signal.aborted) setBusy(false);
    }
  }

  return (
    <section className="stack" aria-label="Thao tác sau khi nộp bài">
      <div className="actions result-next-actions">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => router.push("/results/" + resultId + "/review")}
        >
          <WorkspaceIcon name="eye" /> Xem lại bài thi
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={(event) => {
            trigger.current = event.currentTarget;
            void run();
          }}
        >
          <WorkspaceIcon name="replay" /> Làm lại
        </Button>
        <ButtonLink className="result-return-link" href="/reading">
          Quay lại danh sách
        </ButtonLink>
      </div>
      <dialog
        ref={dialog}
        className="native-dialog"
        aria-labelledby={titleId}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
        onClose={() => {
          setPrompt(null);
          trigger.current?.focus();
        }}
      >
        <div className="stack">
          <h2 id={titleId}>
            {prompt && "items" in prompt
              ? "Lượt thi đang dở"
              : "Tiếp tục thao tác"}
          </h2>
          {prompt && "items" in prompt && (
            <>
              {prompt.items.length ? (
                <>
                  <p>
                    Mở từng bài trong tab mới và nộp bài, rồi trở lại đây để
                    tiếp tục.
                  </p>
                  <ul className="result-blocking-mocks">
                    {prompt.items.map((mock) => (
                      <li key={mock.id} className="card stack">
                        <strong>{mock.title}</strong>
                        <p className="muted">
                          {modeLabels[mock.mode]} · Đã lưu {mock.answered}/
                          {mock.total} câu
                        </p>
                        <ButtonLink
                          href={"/exam/" + mock.id}
                          target="_blank"
                          rel="noopener"
                          prefetch={false}
                          variant="outline"
                        >
                          Mở bài đang dở
                        </ButtonLink>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p role="status">
                  Các lượt thi đang dở đã kết thúc. Bạn có thể tiếp tục.
                </p>
              )}
            </>
          )}
          {prompt && "error" in prompt && (
            <p className="notice error" role="alert">
              {prompt.error}
            </p>
          )}
          <div className="actions">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Đóng
            </Button>
            {prompt && (
              <Button disabled={busy} onClick={() => void run()}>
                {busy ? "Đang kiểm tra…" : "Kiểm tra lại và tiếp tục"}
              </Button>
            )}
          </div>
        </div>
      </dialog>
    </section>
  );
}
