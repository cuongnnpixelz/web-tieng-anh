"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/reading-ui";
import { isUuid } from "./contract";
import { readingNumber } from "./question-number";
import "./study-notebook.css";

const prefix = "reading-study:v1:";
type Clip = { quote: string; style: "highlight" | "underline" };
export type StudyEntry = {
  key: string;
  versionId: string;
  questionId: string;
  note: string;
  saved: boolean;
  clips: Clip[];
  ordinal?: number;
  href?: string;
  title?: string;
  updatedAt?: string;
};
type Snapshot = { entries: StudyEntry[]; unavailable: boolean };
type Filter = "all" | "saved" | "note";
const date = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

/** Stored text is untrusted. Accept only the two pinned-session routes. */
export function studyEntryHref(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const uuid = "[a-fA-F\\d]{8}(?:-[a-fA-F\\d]{4}){3}-[a-fA-F\\d]{12}";
  const match = new RegExp(
    `^/(?:exam/${uuid}|results/${uuid}/review)(?:\\?position=(?:[1-9]\\d?|100))?$`,
  ).exec(value);
  return match?.[0] === value ? value : undefined;
}

export function parseStudyEntry(
  key: string,
  raw: string | null,
): StudyEntry | null {
  if (!key.startsWith(prefix) || !raw || raw.length > 512_000) return null;
  const ids = key.slice(prefix.length).split(":");
  if (ids.length !== 2 || !ids.every(isUuid)) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value))
      return null;
    const data = value as Record<string, unknown>;
    if (
      typeof data.note !== "string" ||
      typeof data.saved !== "boolean" ||
      !Array.isArray(data.clips)
    )
      return null;
    const clips: Clip[] = data.clips.slice(0, 100).flatMap((item: unknown) => {
      if (!item || typeof item !== "object") return [];
      const clip = item as Record<string, unknown>;
      return typeof clip.quote === "string" &&
        clip.quote.trim() &&
        (clip.style === "highlight" || clip.style === "underline")
        ? [{ quote: clip.quote.slice(0, 2000), style: clip.style }]
        : [];
    });
    const note = data.note.slice(0, 4000);
    if (!data.saved && !note.trim() && !clips.length) return null;
    const updated =
      typeof data.updatedAt === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(data.updatedAt) &&
      Number.isFinite(Date.parse(data.updatedAt)) &&
      new Date(data.updatedAt).toISOString() === data.updatedAt
        ? data.updatedAt
        : undefined;
    return {
      key,
      versionId: ids[0],
      questionId: ids[1],
      note,
      saved: data.saved,
      clips,
      ordinal:
        typeof data.ordinal === "number" &&
        Number.isInteger(data.ordinal) &&
        data.ordinal >= 1 &&
        data.ordinal <= 200
          ? data.ordinal
          : undefined,
      href: studyEntryHref(data.href),
      title:
        typeof data.title === "string" && data.title.trim()
          ? data.title.slice(0, 150)
          : undefined,
      updatedAt: updated,
    };
  } catch {
    return null;
  }
}

/** Read-only scan: never edits device notes or sends them to a server. */
export function readStudyNotebook(
  storage: Pick<Storage, "length" | "key" | "getItem">,
): Snapshot {
  const entries: StudyEntry[] = [];
  let unavailable = false;
  try {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const entry = parseStudyEntry(key, storage.getItem(key));
      if (entry) entries.push(entry);
    }
  } catch {
    unavailable = true;
  }
  entries.sort(
    (a, b) =>
      (b.updatedAt ? Date.parse(b.updatedAt) : 0) -
        (a.updatedAt ? Date.parse(a.updatedAt) : 0) ||
      a.key.localeCompare(b.key),
  );
  return { entries, unavailable };
}

export function StudyNotebookEntries({
  entries,
  filter = "all",
}: {
  entries: StudyEntry[];
  filter?: Filter;
}) {
  const visible = entries.filter((entry) =>
    filter === "saved"
      ? entry.saved
      : filter === "note"
        ? Boolean(entry.note.trim())
        : true,
  );
  if (!visible.length)
    return (
      <p role="status">
        {entries.length
          ? "Không có mục phù hợp với bộ lọc này."
          : "Chưa có câu hỏi, ghi chú hoặc trích dẫn lưu trên thiết bị này."}
      </p>
    );
  return (
    <div className="stack" aria-label="Các mục đã lưu trên thiết bị">
      <p className="muted" role="status">
        {visible.length} mục trên thiết bị
      </p>
      {visible.map((entry) => (
        <article className="card stack" key={entry.key}>
          <h3>
            {entry.title ?? "Reading"}
            {entry.ordinal ? ` · Câu ${readingNumber(entry.ordinal)}` : ""}
          </h3>
          <p className="muted">
            {entry.saved ? "Đã lưu câu" : "Ghi chú / trích dẫn"}
            {entry.updatedAt && (
              <>
                {" "}
                ·{" "}
                <time dateTime={entry.updatedAt}>
                  {date.format(new Date(entry.updatedAt))}
                </time>
              </>
            )}
          </p>
          <p className="muted">
            Ghi chú gắn với phiên bản đề tại thời điểm lưu.
          </p>
          {entry.note.trim() && (
            <div>
              <h4>Ghi chú cá nhân</h4>
              <p className="study-notebook-text">{entry.note}</p>
            </div>
          )}
          {entry.clips.length > 0 && (
            <div className="stack">
              <h4>Trích dẫn đã đánh dấu</h4>
              {entry.clips.map((clip, index) => (
                <blockquote key={index} className="study-notebook-quote">
                  <p>{clip.quote}</p>
                  <small>
                    {clip.style === "underline" ? "Gạch chân" : "Tô sáng"}
                  </small>
                </blockquote>
              ))}
            </div>
          )}
          {entry.href ? (
            <div>
              <ButtonLink variant="outline" prefetch={false} href={entry.href}>
                Mở vị trí đã lưu
              </ButtonLink>
            </div>
          ) : (
            <p className="muted">
              Mục này chưa có liên kết vị trí. Mở lại câu trong bài để lưu kèm
              vị trí.
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

export function StudyNotebook() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [exportStatus, setExportStatus] = useState("");
  const refresh = useCallback(() => {
    try {
      setSnapshot(readStudyNotebook(window.localStorage));
    } catch {
      setSnapshot({ entries: [], unavailable: true });
    }
  }, []);
  function exportNotes() {
    setExportStatus("");
    try {
      const current = readStudyNotebook(window.localStorage);
      setSnapshot(current);
      if (current.unavailable) {
        setExportStatus(
          "Chưa đọc được đầy đủ ghi chú để xuất. Thử đọc lại trên thiết bị.",
        );
        return;
      }
      if (!current.entries.length) {
        setExportStatus("Chưa có ghi chú hoặc câu hỏi trên thiết bị để xuất.");
        return;
      }
      const payload = JSON.stringify(
        {
          format: "reading-study-notebook",
          version: 1,
          exportedAt: new Date().toISOString(),
          entries: current.entries,
        },
        null,
        2,
      );
      const url = URL.createObjectURL(
        new Blob([payload + "\n"], { type: "application/json;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "toeic-reading-device-notes.json";
      try {
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setExportStatus("Đã tạo tệp ghi chú trên thiết bị để tải xuống.");
    } catch {
      setExportStatus("Chưa xuất được ghi chú trên thiết bị. Hãy thử lại.");
    }
  }
  useEffect(() => {
    refresh();
    const changed = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith(prefix)) refresh();
    };
    window.addEventListener("storage", changed);
    window.addEventListener("reading-study-changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener("reading-study-changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  return (
    <section
      className="card stack study-notebook"
      aria-labelledby="study-notebook-title"
    >
      <h2 id="study-notebook-title">Ghi chú & câu hỏi trên thiết bị</h2>
      <p className="muted">
        Chỉ lưu trong trình duyệt trên thiết bị này. Ghi chú và trích dẫn gắn
        với từng phiên bản nội dung. Danh sách câu đã lưu trên máy chủ được hiển
        thị riêng bên dưới.
      </p>
      <div className="actions">
        <label className="field">
          Lọc mục trên thiết bị
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as Filter)}
          >
            <option value="all">Tất cả</option>
            <option value="saved">Đã lưu câu</option>
            <option value="note">Có ghi chú</option>
          </select>
        </label>
        <Button variant="outline" onClick={refresh}>
          Đọc lại trên thiết bị
        </Button>
        <Button
          variant="outline"
          disabled={
            !snapshot || snapshot.unavailable || !snapshot.entries.length
          }
          onClick={exportNotes}
        >
          Xuất ghi chú thiết bị
        </Button>
      </div>
      {exportStatus && <p role="status">{exportStatus}</p>}
      {snapshot?.unavailable && (
        <p className="notice" role="status">
          Chưa đọc được đầy đủ bộ nhớ trình duyệt. Cho phép lưu trữ trên thiết
          bị rồi thử đọc lại.
        </p>
      )}
      {snapshot && (!snapshot.unavailable || snapshot.entries.length > 0) ? (
        <StudyNotebookEntries entries={snapshot.entries} filter={filter} />
      ) : !snapshot ? (
        <p role="status">Đang đọc ghi chú trên thiết bị…</p>
      ) : null}
    </section>
  );
}
