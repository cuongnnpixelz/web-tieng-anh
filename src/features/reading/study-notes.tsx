"use client";

import { useEffect, useState, type RefObject } from "react";
import { Button } from "@/components/reading-ui";
import { readingNumber } from "./question-number";
import {
  captureSelectionAnchor,
  resolveAnchorRange,
  type TextAnchor,
} from "./text-anchor";

type Clip = TextAnchor & {
  id: string;
  style: "highlight" | "underline";
};

type Notes = { note: string; saved: boolean; clips: Clip[] };
const empty: Notes = { note: "", saved: false, clips: [] };

/** Personal annotations are device-local, versioned, and never enter exam data. */
export function StudyNotes({
  root,
  versionId,
  questionId,
  ordinal,
}: {
  root: RefObject<HTMLElement | null>;
  versionId: string;
  questionId: string;
  ordinal: number;
}) {
  const key = `reading-study:v1:${versionId}:${questionId}`;
  const [data, setData] = useState<Notes>(empty);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [selection, setSelection] = useState<Omit<Clip, "id" | "style"> | null>(
    null,
  );
  useEffect(() => {
    try {
      const stored = JSON.parse(
        localStorage.getItem(key) ?? "null",
      ) as Notes | null;
      if (
        stored &&
        typeof stored.note === "string" &&
        typeof stored.saved === "boolean" &&
        Array.isArray(stored.clips)
      )
        setData({
          note: stored.note.slice(0, 4000),
          saved: stored.saved,
          clips: stored.clips
            .filter(
              (item) =>
                item &&
                typeof item === "object" &&
                typeof item.id === "string" &&
                typeof item.quote === "string" &&
                item.quote.length <= 2000 &&
                Number.isInteger(item.start) &&
                Number.isInteger(item.end) &&
                item.start >= 0 &&
                item.end > item.start &&
                [item.block, item.field, item.question, item.passage].every(
                  (value) => typeof value === "string",
                ) &&
                ["highlight", "underline"].includes(item.style),
            )
            .slice(0, 100),
        });
    } catch {
      setMessage("Chưa đọc được ghi chú đã lưu trên thiết bị.");
    }
    setReady(true);
  }, [key]);
  function save(next: Notes) {
    setData(next);
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          ...next,
          ordinal,
          href:
            window.location.pathname +
            "?position=" +
            (root.current?.querySelector<HTMLElement>(
              `.group-question[data-active='true']`,
            )?.dataset.position ??
              new URLSearchParams(window.location.search).get("position") ??
              "1"),
          title:
            document.querySelector("h1")?.textContent?.slice(0, 150) ??
            "Reading",
          updatedAt: new Date().toISOString(),
        }),
      );
      window.dispatchEvent(new Event("reading-study-changed"));
      setMessage("Đã lưu trên thiết bị này.");
    } catch {
      setMessage(
        "Bộ nhớ thiết bị chưa cho phép lưu. Ghi chú chỉ còn trong trang này.",
      );
    }
  }
  useEffect(() => {
    const read = () => {
      const selected = window.getSelection();
      if (!selected?.rangeCount || selected.isCollapsed || !root.current) return;
      const anchor = captureSelectionAnchor(root.current, selected.getRangeAt(0));
      setSelection(anchor);
    };
    document.addEventListener("selectionchange", read);
    return () => document.removeEventListener("selectionchange", read);
  }, [root]);
  useEffect(() => {
    if (
      !("highlights" in CSS) ||
      typeof Highlight === "undefined" ||
      !root.current
    )
      return;
    const host = root.current;
    function paint() {
      const colors: Record<Clip["style"], Range[]> = {
        highlight: [],
        underline: [],
      };
      for (const clip of data.clips) {
        const range = resolveAnchorRange(host, clip);
        if (range) colors[clip.style].push(range);
      }
      for (const style of ["highlight", "underline"] as const)
        CSS.highlights.set("study-" + style, new Highlight(...colors[style]));
    }
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(host, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    return () => {
      observer.disconnect();
      CSS.highlights.delete("study-highlight");
      CSS.highlights.delete("study-underline");
    };
  }, [data.clips, root]);
  function annotate(style: Clip["style"]) {
    if (!selection || data.clips.length >= 100) return;
    if (
      !data.clips.some(
        (item) =>
          item.quote === selection.quote &&
          item.start === selection.start &&
          item.block === selection.block &&
          item.field === selection.field &&
          item.question === selection.question &&
          item.style === style,
      )
    )
      save({
        ...data,
        clips: [
          ...data.clips,
          { ...selection, id: crypto.randomUUID(), style },
        ],
      });
  }
  return (
    <details className="study-notes" data-study-ui data-dictionary-ui>
      <summary>
        Ghi chú & lưu câu {readingNumber(ordinal)}
        {data.saved ? " · Đã lưu câu" : ""}
        {data.clips.length ? ` · ${data.clips.length} đánh dấu` : ""}
      </summary>
      <div className="stack">
        <p className="muted">
          Ghi chú cá nhân lưu trên trình duyệt này, gắn với phiên bản đề.
        </p>
        <Button
          variant="outline"
          disabled={!ready}
          aria-pressed={data.saved}
          onClick={() => save({ ...data, saved: !data.saved })}
        >
          {data.saved ? "Bỏ lưu câu hỏi" : "Lưu câu hỏi"}
        </Button>
        <label className="field">
          Ghi chú cá nhân
          <textarea
            aria-label={`Ghi chú câu ${readingNumber(ordinal)}`}
            value={data.note}
            maxLength={4000}
            disabled={!ready}
            onChange={(event) => {
              save({ ...data, note: event.target.value });
            }}
          />
        </label>
        <Button variant="outline" disabled={!ready} onClick={() => save(data)}>
          Lưu ghi chú
        </Button>
        <p className="muted">
          Chọn chữ trong câu hỏi, đáp án hoặc đoạn văn rồi dùng Tô sáng / Gạch
          chân.
        </p>
        {selection && <q>{selection.quote}</q>}
        <div className="actions">
          <Button
            variant="outline"
            disabled={!ready || !selection || data.clips.length >= 100}
            onClick={() => annotate("highlight")}
          >
            Tô sáng
          </Button>
          <Button
            variant="outline"
            disabled={!ready || !selection || data.clips.length >= 100}
            onClick={() => annotate("underline")}
          >
            Gạch chân
          </Button>
        </div>
        {data.clips.length > 0 && (
          <ul>
            {data.clips.map((clip) => (
              <li key={clip.id}>
                <q>{clip.quote}</q> ·{" "}
                {clip.style === "underline" ? "Gạch chân" : "Tô sáng"}{" "}
                <Button
                  variant="outline"
                  onClick={() =>
                    save({
                      ...data,
                      clips: data.clips.filter((item) => item.id !== clip.id),
                    })
                  }
                  aria-label={`Bỏ đánh dấu ${clip.quote}`}
                >
                  Bỏ
                </Button>
              </li>
            ))}
          </ul>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </details>
  );
}
