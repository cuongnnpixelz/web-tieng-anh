"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/reading-ui";
import { ExplanationText, postAi, readAi, type AiStatus } from "./ai-ui";
import { readingNumber } from "./question-number";

type Question = {
  id: string;
  ordinal: number;
  part: number;
  prompt: string;
  official: boolean;
};
type Queue = {
  id: string;
  cursor: number;
  total: number;
  paused: boolean;
  provider: string;
};
type Usage = {
  period: string;
  bucket: string;
  provider: string;
  model: string;
  input: string | null;
  output: string | null;
  cached: string | null;
  estimate: string | null;
  actual: string | null;
  hits: number;
  misses: number;
  retries: number;
  failures: number;
};
type Studio = {
  tests: { id: string; title: string }[];
  questions: Question[];
  providers: {
    id: string;
    model: string;
    models: string[];
    enabled: boolean;
    free: boolean;
  }[];
  batches: Queue[];
  usage: Usage[];
  budget: number;
};

const optionalSections = [
  ["grammar", "Ngữ pháp"],
  ["translation", "Bản dịch"],
  ["vocabulary", "Từ vựng"],
  ["paraphrase", "Diễn đạt tương đương"],
] as const;

const statusLabels: Record<string, string> = {
  official: "Đã có lời giải biên soạn",
  missing: "Chưa có lời giải",
  running: "Đang tạo lời giải",
  pending_review: "Chờ duyệt",
  needs_review: "Cần rà soát",
  approved: "Đã duyệt",
  failed: "Tạo lời giải thất bại",
};

export function AiStudio({ initialBatch }: { initialBatch: string }) {
  const [data, setData] = useState<Studio>();
  const [versionId, setVersion] = useState("");
  const [questionId, setQuestion] = useState("");
  const [provider, setProvider] = useState("");
  const [model, setModel] = useState("");
  const [part, setPart] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(true);
  const [sections, setSections] = useState<string[]>(
    optionalSections.map(([id]) => id),
  );
  const [preview, setPreview] = useState<AiStatus>();
  const [editor, setEditor] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [queueId, setQueueId] = useState(initialBatch);
  const [running, setRunning] = useState(false);
  const [period, setPeriod] = useState("day");

  const refresh = useCallback(async () => {
    setData(await readAi<Studio>({ scope: "studio", versionId }));
  }, [versionId]);
  useEffect(() => {
    const controller = new AbortController();
    void readAi<Studio>({ scope: "studio", versionId }, controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        setData(value);
        setProvider(
          (id) =>
            id || value.providers.find((item) => item.enabled)?.id || "groq",
        );
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setMessage(error.message);
      });
    return () => controller.abort();
  }, [versionId]);

  const loadPreview = useCallback(
    async (signal?: AbortSignal) => {
      if (!questionId || !versionId) return;
      const value = await readAi<AiStatus>(
        { scope: "studio", versionId, questionId },
        signal,
      );
      if (signal?.aborted) return;
      setPreview(value);
      setEditor(
        value.draft ? JSON.stringify(value.draft.content, null, 2) : "",
      );
    },
    [versionId, questionId],
  );
  useEffect(() => {
    const controller = new AbortController();
    void loadPreview(controller.signal).catch((error: Error) => {
      if (!controller.signal.aborted) setMessage(error.message);
    });
    return () => controller.abort();
  }, [loadPreview]);

  useEffect(() => {
    if (!running || !queueId) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    async function step() {
      try {
        const result = await postAi<{ status: string }>({
          scope: "studio",
          action: "step",
          id: queueId,
        });
        if (stop) return;
        await refresh();
        if (stop) return;
        if (result.status === "ready" || result.status === "busy")
          timer = setTimeout(() => void step(), 1000);
        else setRunning(false);
      } catch (error) {
        if (!stop) {
          setRunning(false);
          setMessage((error as Error).message);
          void refresh().catch(() => {});
        }
      }
    }
    void step();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [running, queueId, refresh]);

  const selectedProvider = data?.providers.find((item) => item.id === provider);
  const selectedModel = selectedProvider?.models.includes(model)
    ? model
    : (selectedProvider?.model ?? "");
  const questions =
    data?.questions.filter(
      (q) =>
        (!part || String(q.part) === part) && (!onlyMissing || !q.official),
    ) ?? [];
  const selected = questions.find((q) => q.id === questionId);
  const queue = data?.batches.find((item) => item.id === queueId);

  async function action(name: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setMessage("");
    try {
      const result = await postAi<{ id?: string; status?: string }>({
        scope: "studio",
        action: name,
        versionId,
        questionId,
        provider,
        model: selectedModel,
        retry: preview?.status === "failed",
        sections,
        ...extra,
      });
      if (result.id) setQueueId(result.id);
      if (name === "resume") setRunning(true);
      if (name === "pause") setRunning(false);
      if (name === "connection") setMessage("Kết nối thành công.");
      if (name === "approve") setMessage("Đã duyệt lời giải.");
      if (["generate", "regenerate", "save", "approve"].includes(name))
        await loadPreview();
      await refresh();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function save(name: string) {
    let content: unknown;
    try {
      content = JSON.parse(editor);
    } catch {
      setMessage("JSON chưa hợp lệ.");
      return;
    }
    void action(name, { content });
  }

  return (
    <div className="stack">
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <section className="card stack">
        <h2>Provider và model</h2>
        <div className="actions">
          <label>
            Provider{" "}
            <select
              value={provider}
              onChange={(event) => {
                setProvider(event.target.value);
                setModel("");
              }}
            >
              {data?.providers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id}
                  {item.enabled ? "" : " · chưa bật"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Model{" "}
            <select
              value={selectedModel}
              onChange={(event) => setModel(event.target.value)}
            >
              {!selectedModel && <option value="">Chưa cấu hình</option>}
              {selectedProvider?.models.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="outline"
            disabled={busy || !selectedProvider?.enabled}
            onClick={() => void action("connection")}
          >
            Kiểm tra kết nối
          </Button>
        </div>
        <p>Ngân sách tháng {data?.budget ?? 0} USD.</p>
      </section>
      <section className="card stack">
        <h2>Câu hỏi và lời giải</h2>
        <label>
          Đề{" "}
          <select
            value={versionId}
            disabled={running || busy}
            onChange={(event) => {
              setVersion(event.target.value);
              setQuestion("");
              setPreview(undefined);
              setEditor("");
            }}
          >
            <option value="">Chọn đề</option>
            {data?.tests.map((test) => (
              <option key={test.id} value={test.id}>
                {test.title}
              </option>
            ))}
          </select>
        </label>
        <div className="actions">
          <label>
            Part{" "}
            <select
              value={part}
              disabled={busy}
              onChange={(e) => {
                setPart(e.target.value);
                setQuestion("");
                setPreview(undefined);
                setEditor("");
              }}
            >
              <option value="">Tất cả</option>
              {[5, 6, 7].map((number) => (
                <option key={number}>{number}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={onlyMissing}
              onChange={(e) => setOnlyMissing(e.target.checked)}
            />{" "}
            Thiếu lời giải biên soạn
          </label>
        </div>
        <label>
          Câu{" "}
          <select
            value={questionId}
            disabled={busy}
            onChange={(e) => {
              setQuestion(e.target.value);
              setPreview(undefined);
              setEditor("");
            }}
          >
            <option value="">Chọn câu</option>
            {questions.map((q) => (
              <option key={q.id} value={q.id}>
                Câu {readingNumber(q.ordinal)} · {q.prompt.slice(0, 75)}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="actions">
          <legend>Nội dung bổ sung</legend>
          {optionalSections.map(([id, label]) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={sections.includes(id)}
                disabled={busy}
                onChange={(e) =>
                  setSections((current) =>
                    e.target.checked
                      ? [...current, id]
                      : current.filter((item) => item !== id),
                  )
                }
              />{" "}
              {label}
            </label>
          ))}
        </fieldset>
        <div className="actions">
          <Button
            disabled={
              busy ||
              !selected ||
              selected.official ||
              !selectedProvider?.enabled
            }
            onClick={() => void action("generate")}
          >
            Tạo lời giải
          </Button>
          <Button
            variant="outline"
            disabled={busy || !preview?.draft || !selectedProvider?.enabled}
            onClick={() => {
              if (window.confirm("Tạo bản nháp mới cho câu này?"))
                void action("regenerate", { confirm: true });
            }}
          >
            Tạo lại
          </Button>
          <Button
            variant="outline"
            disabled={
              busy ||
              running ||
              !questions.some((q) => !q.official) ||
              !selectedProvider?.enabled
            }
            onClick={() => {
              if (window.confirm("Tạo hàng đợi cho các câu đang lọc?"))
                void action("batch", {
                  confirm: true,
                  targets: questions
                    .filter((q) => !q.official)
                    .map((q) => ({ questionId: q.id, versionId })),
                });
            }}
          >
            Tạo hàng đợi
          </Button>
        </div>
        {preview && (
          <p role="status">
            {statusLabels[preview.status] ?? preview.status}
            {preview.issues?.length ? " · " + preview.issues.join(", ") : ""}
          </p>
        )}
        {preview?.draft && (
          <>
            <div className="review-enrichment">
              <h3>Xem trước</h3>
              <ExplanationText content={preview.draft.content} />
            </div>
            <label className="stack ai-draft-editor">
              Chỉnh sửa JSON bản nháp
              <textarea
                rows={12}
                value={editor}
                onChange={(e) => setEditor(e.target.value)}
              />
            </label>
            <div className="actions">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => save("save")}
              >
                Lưu bản nháp
              </Button>
              <Button disabled={busy} onClick={() => save("approve")}>
                Duyệt lời giải
              </Button>
            </div>
          </>
        )}
      </section>
      <section className="card stack">
        <h2>Hàng đợi</h2>
        <label>
          Tác vụ{" "}
          <select
            value={queueId}
            disabled={running}
            onChange={(e) => setQueueId(e.target.value)}
          >
            <option value="">Chọn tác vụ</option>
            {data?.batches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.provider} · {item.cursor}/{item.total} ·{" "}
                {item.id.slice(0, 8)}
              </option>
            ))}
          </select>
        </label>
        {queue && (
          <p role="status">
            {queue.cursor}/{queue.total} câu ·{" "}
            {queue.paused ? "Tạm dừng" : running ? "Đang xử lý" : "Sẵn sàng"}
          </p>
        )}
        <div className="actions">
          <Button
            disabled={!queue || busy || running || queue.cursor >= queue.total}
            onClick={() => void action("resume", { id: queueId })}
          >
            Chạy hoặc tiếp tục
          </Button>
          <Button
            variant="outline"
            disabled={!queue || busy || queue.paused}
            onClick={() => void action("pause", { id: queueId })}
          >
            Tạm dừng
          </Button>
        </div>
      </section>
      <section className="card stack">
        <h2>Sử dụng và chi phí</h2>
        <label>
          Kỳ{" "}
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="day">Ngày</option>
            <option value="month">Tháng</option>
          </select>
        </label>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Ngày hoặc tháng</th>
                <th>Provider · model</th>
                <th>Token vào / ra / cache</th>
                <th>Hit / miss / lỗi / thử lại</th>
                <th>Ước tính USD</th>
                <th>Thực tế USD</th>
              </tr>
            </thead>
            <tbody>
              {data?.usage
                .filter((row) => row.period === period)
                .map((row) => (
                  <tr key={row.bucket + row.provider + row.model}>
                    <td>{String(row.bucket).slice(0, 10)}</td>
                    <td>
                      {row.provider} · {row.model}
                    </td>
                    <td>
                      {row.input ?? "—"} / {row.output ?? "—"} /{" "}
                      {row.cached ?? "—"}
                    </td>
                    <td>
                      {row.hits} / {row.misses} / {row.failures} / {row.retries}
                    </td>
                    <td>{row.estimate ?? "—"}</td>
                    <td>{row.actual ?? "—"}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
