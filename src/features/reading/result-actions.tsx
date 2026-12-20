"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/reading-ui";
import { repeatExam, requestScoring, submissionStatus } from "./client";
import type { SubmissionStatus } from "./result-contract";

export function ReloadResult({
  id,
  unsynced,
}: {
  id: string;
  unsynced?: boolean;
}) {
  return (
    <form action={"/results/" + id} method="get">
      {unsynced && <input type="hidden" name="unsynced" value="1" />}
      <Button type="submit">Tải lại</Button>
    </form>
  );
}

export function SubmissionProgress({ initial }: { initial: SubmissionStatus }) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = initial.sessionId;
  const pending = status.status === "locked" || status.status === "scoring";

  useEffect(() => {
    if (!pending) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function poll() {
      try {
        const current = await submissionStatus(id);
        if (stopped) return;
        setError("");
        setStatus(current);
        if (current.status === "completed") {
          router.refresh();
          return;
        }
        if (current.status === "scoring_failed") return;
      } catch {
        if (stopped) return;
        setError("Chưa đọc được trạng thái. Đang thử kết nối lại.");
      }
      timer = setTimeout(() => void poll(), 1200);
    }
    // A connected browser can help process a queued timeout immediately.
    void requestScoring(id)
      .catch(() => {})
      .finally(() => {
        if (!stopped) void poll();
      });
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id, pending, router]);

  async function retry() {
    setBusy(true);
    setError("");
    try {
      const current = await requestScoring(id, true);
      setStatus(current);
      if (current.status === "completed") router.refresh();
    } catch {
      setError("Chưa gửi được yêu cầu chấm lại. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  const labels = {
    paused: "Phiên đang tạm dừng",
    in_progress: "Bài làm chưa được nộp",
    locked: "Đã nộp bài · Đang chờ chấm",
    scoring: "Đang chấm bài",
    scoring_failed: "Chưa chấm được bài",
    completed: "Đang tải kết quả",
  };
  return (
    <section className="card stack state-card" aria-live="polite">
      <h1>{labels[status.status]}</h1>
      {status.accepted !== null && (
        <p>Máy chủ đã nhận {status.accepted} câu trả lời.</p>
      )}
      {status.cause === "deadline" && (
        <p>Bài được tự động nộp khi hết thời gian.</p>
      )}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        {(status.status === "in_progress" || status.status === "paused") && (
          <ButtonLink href={"/exam/" + id}>Về phòng thi</ButtonLink>
        )}
        {status.status === "scoring_failed" && (
          <Button disabled={busy} onClick={() => void retry()}>
            Thử chấm lại
          </Button>
        )}
        <ButtonLink variant="outline" href="/reading">
          Kho đề Reading
        </ButtonLink>
      </div>
    </section>
  );
}

export function RepeatActions({
  id,
  canRetryWrong,
  canRepeat = true,
}: {
  id: string;
  canRetryWrong: boolean;
  canRepeat?: boolean;
}) {
  const router = useRouter();
  const attempts = useRef<Record<string, string>>({});
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function repeat(wrongOnly: boolean) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const key = (attempts.current[String(wrongOnly)] ??= crypto.randomUUID());
      const result = await repeatExam(id, wrongOnly, key);
      router.push("/exam/" + result.id);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Chưa tạo được lượt làm mới.",
      );
      sending.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      {canRepeat && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void repeat(false)}
        >
          Làm lại đề
        </Button>
      )}
      {canRetryWrong && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void repeat(true)}
        >
          Luyện lại câu sai
        </Button>
      )}
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
    </>
  );
}
