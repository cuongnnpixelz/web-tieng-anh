"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/reading-ui";
import { mutation } from "@/features/reading/client";
import type { Entry } from "./model";

export function Bookmark({
  resultId,
  id,
  vocabulary = false,
  initialSaved = false,
}: {
  resultId: string;
  id: string;
  vocabulary?: boolean;
  initialSaved?: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save() {
    setBusy(true);
    setError("");
    try {
      const target = vocabulary
        ? "/vocabulary/" + id
        : "/questions/" + id + "/saved";
      const next = await mutation<{ saved: boolean }>(
        "/" + resultId + target,
        "PUT",
        { saved: !saved },
        crypto.randomUUID(),
        true,
        "/api/v1/results",
      );
      setSaved(next.saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chưa lưu được.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack">
      <Button
        variant="outline"
        onClick={() => void save()}
        disabled={busy}
        aria-pressed={saved}
      >
        {saved ? "Bỏ lưu" : vocabulary ? "Lưu từ" : "Lưu câu hỏi"}
      </Button>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
export function NotebookEdit({
  entry,
  vocabulary,
}: {
  entry: Entry;
  vocabulary: boolean;
}) {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement;
    const remove = button?.value === "remove",
      form = new FormData(event.currentTarget);
    setBusy(true);
    setError(false);
    setMessage("");
    try {
      const path =
        "/" +
        entry.source_result_id +
        (vocabulary
          ? "/vocabulary/" + entry.id
          : "/questions/" + entry.id + "/saved");
      await mutation(
        path,
        remove ? "DELETE" : "PATCH",
        remove
          ? {}
          : {
              note: String(form.get("note") ?? ""),
              studied: form.has("studied"),
            },
        undefined,
        true,
        "/api/v1/results",
      );
      setMessage(remove ? "Đã bỏ lưu." : "Đã cập nhật.");
      router.refresh();
    } catch (err) {
      setError(true);
      setMessage(err instanceof Error ? err.message : "Chưa cập nhật được.");
    } finally {
      setBusy(false);
    }
  }
  if (!entry.source_result_id) return null;
  return (
    <form className="stack" onSubmit={submit}>
      {vocabulary && (
        <>
          <label>
            Ghi chú cá nhân
            <textarea
              name="note"
              maxLength={2000}
              defaultValue={entry.note ?? ""}
            />
          </label>
          <label>
            <input
              type="checkbox"
              name="studied"
              defaultChecked={entry.studied}
            />{" "}
            Đã học
          </label>
        </>
      )}
      <div className="actions">
        {vocabulary && (
          <Button type="submit" disabled={busy}>
            Cập nhật
          </Button>
        )}
        <Button variant="outline" type="submit" value="remove" disabled={busy}>
          Bỏ lưu
        </Button>
      </div>
      {message && <p role={error ? "alert" : "status"}>{message}</p>}
    </form>
  );
}
export function RetryQuestions({
  versionId,
  items,
  filters,
}: {
  versionId: string;
  items: Entry[];
  filters: Record<string, string | number>;
}) {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const attempt = useRef<{ value: string; key: string } | null>(null);
  async function retry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement;
    const selected = button?.value === "selected";
    const ids = new FormData(event.currentTarget).getAll("question");
    if (selected && !ids.length) {
      setError("Chọn ít nhất một câu để luyện.");
      return;
    }
    const payload = {
      versionId,
      ...(selected ? { questionIds: ids } : { ...filters }),
    };
    const value = JSON.stringify(payload);
    if (attempt.current?.value !== value)
      attempt.current = { value, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const next = await mutation<{ id: string }>(
        "/wrong-answers/practice",
        "POST",
        payload,
        attempt.current.key,
        true,
        "/api/v1/notebook",
      );
      router.push("/exam/" + next.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Chưa mở được phiên luyện.",
      );
      setBusy(false);
    }
  }
  return (
    <form className="stack" onSubmit={retry}>
      <fieldset className="stack">
        <legend>Chọn câu để luyện</legend>
        {items.map((item) => (
          <label className="form-choice" key={item.id}>
            <input type="checkbox" name="question" value={item.id} />
            <span lang="en">{item.prompt}</span>
          </label>
        ))}
      </fieldset>
      <div className="actions">
        <Button type="submit" value="selected" disabled={busy}>
          Luyện câu đã chọn
        </Button>
        <Button
          type="submit"
          variant="outline"
          value="filtered"
          disabled={busy}
        >
          Luyện theo bộ lọc của phiên bản
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
