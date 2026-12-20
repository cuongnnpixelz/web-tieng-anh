"use client";

import { useEffect, useState, type RefObject } from "react";
import { Button } from "@/components/reading-ui";
import { readingNumber } from "./question-number";

type Clip = {
  id: string;
  quote: string;
  start: number;
  end: number;
  unit?: "cp";
  block: string;
  field: string;
  question: string;
  passage: string;
  style: "highlight" | "underline";
};

function mapSourceCodePoints(source: HTMLElement) {
  const nodes: Text[] = [];
  const walk = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) nodes.push(walk.currentNode as Text);
  const raw = nodes.map((node) => node.data).join("");
  const points: { ch: string; start: number; end: number }[] = [];
  for (const segment of new Intl.Segmenter("en", {
    granularity: "grapheme",
  }).segment(raw)) {
    for (const ch of segment.segment.normalize("NFC")) {
      points.push({
        ch,
        start: segment.index,
        end: segment.index + segment.segment.length,
      });
    }
  }
  return { nodes, raw, points };
}

function buildRangeFromUtf16(nodes: Text[], begin: number, finish: number) {
  const range = document.createRange();
  let cursor = 0;
  let started = false;
  for (const node of nodes) {
    const next = cursor + node.length;
    if (!started && begin >= cursor && begin < next) {
      range.setStart(node, begin - cursor);
      started = true;
    }
    if (started && finish <= next) {
      range.setEnd(node, finish - cursor);
      return range;
    }
    cursor = next;
  }
  return null;
}
type Notes = { note: string; saved: boolean; clips: Clip[] };
const empty: Notes = { note: "", saved: false, clips: [] };
const textSelector = "[data-dictionary-field], [data-dictionary-block]";
function sourceFor(node: Node | null) {
  const element = node instanceof Element ? node : node?.parentElement;
  return element?.closest<HTMLElement>(textSelector) ?? null;
}

function resolveClipContainer(startNode: Node, endNode: Node): {
  source: HTMLElement;
  block: string;
  field: string;
  question: string;
  passage: string;
} | null {
  const s = sourceFor(startNode);
  const e = sourceFor(endNode);
  if (!s || !e) return null;
  if (s === e) {
    return {
      source: s,
      block:
        s.closest<HTMLElement>("[data-dictionary-block]")?.dataset
          .dictionaryBlock ?? "",
      field: s.dataset.dictionaryField ?? "",
      question: s.dataset.questionId ?? "",
      passage:
        s.closest<HTMLElement>("[data-passage-id]")?.dataset.passageId ?? "",
    };
  }
  const sEl = startNode instanceof Element ? startNode : startNode.parentElement;
  const eEl = endNode instanceof Element ? endNode : endNode.parentElement;
  const sharedBlock = sEl?.closest<HTMLElement>("[data-dictionary-block]");
  if (
    sharedBlock &&
    sharedBlock === eEl?.closest<HTMLElement>("[data-dictionary-block]")
  ) {
    return {
      source: sharedBlock,
      block: sharedBlock.dataset.dictionaryBlock ?? "",
      field: "__block__",
      question: sharedBlock.dataset.questionId ?? "",
      passage:
        sharedBlock.closest<HTMLElement>("[data-passage-id]")?.dataset
          .passageId ?? "",
    };
  }
  const sharedPassage = sEl?.closest<HTMLElement>("[data-passage-id]");
  if (
    sharedPassage &&
    sharedPassage === eEl?.closest<HTMLElement>("[data-passage-id]")
  ) {
    return {
      source: sharedPassage,
      block: "",
      field: "__passage__",
      question: "",
      passage: sharedPassage.dataset.passageId ?? "",
    };
  }
  return null;
}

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
      if (!selected?.rangeCount || selected.isCollapsed) return;
      const range = selected.getRangeAt(0);
      const resolved = resolveClipContainer(
        range.startContainer,
        range.endContainer,
      );
      if (
        !resolved ||
        !root.current?.contains(resolved.source) ||
        resolved.source.closest(
          "[data-study-ui],[data-dictionary-ui],.review-translation",
        )
      ) {
        setSelection(null);
        return;
      }
      const { source, block, field, question, passage } = resolved;
      const quote = range.toString().normalize("NFC");
      const quoteLen = Array.from(quote).length;
      if (!quote.trim() || quoteLen > 2000) return;
      const prefix = range.cloneRange();
      prefix.selectNodeContents(source);
      prefix.setEnd(range.startContainer, range.startOffset);
      const start = Array.from(prefix.toString().normalize("NFC")).length;
      setSelection({
        quote,
        start,
        end: start + quoteLen,
        unit: "cp",
        block,
        field,
        question,
        passage,
      });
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
        const sources =
          clip.field === "__passage__"
            ? Array.from(
                host.querySelectorAll<HTMLElement>("[data-passage-id]"),
              ).filter((node) => (node.dataset.passageId ?? "") === clip.passage)
            : clip.field === "__block__"
              ? Array.from(
                  host.querySelectorAll<HTMLElement>("[data-dictionary-block]"),
                ).filter(
                  (node) =>
                    (node.dataset.dictionaryBlock ?? "") === clip.block &&
                    (node.closest<HTMLElement>("[data-passage-id]")?.dataset
                      .passageId ?? "") === clip.passage,
                )
              : Array.from(
                  host.querySelectorAll<HTMLElement>(textSelector),
                ).filter(
                  (node) =>
                    ((clip.block
                      ? node.closest<HTMLElement>("[data-dictionary-block]")
                          ?.dataset.dictionaryBlock
                      : node.dataset.dictionaryBlock) ?? "") === clip.block &&
                    (node.dataset.dictionaryField ?? "") === clip.field &&
                    (node.dataset.questionId ?? "") === clip.question &&
                    (node.closest<HTMLElement>("[data-passage-id]")?.dataset
                      .passageId ?? "") === clip.passage,
                );
        if (sources.length !== 1) continue;
        const source = sources[0];
        const { nodes, raw, points } = mapSourceCodePoints(source);
        const normalizedQuote = clip.quote.normalize("NFC");
        let begin: number | undefined;
        let finish: number | undefined;
        if (
          points
            .slice(clip.start, clip.end)
            .map((p) => p.ch)
            .join("") === normalizedQuote
        ) {
          begin = points[clip.start]?.start;
          finish = points[clip.end - 1]?.end;
        } else if (
          clip.unit !== "cp" &&
          raw.slice(clip.start, clip.end) === clip.quote
        ) {
          begin = clip.start;
          finish = clip.end;
        }
        if (begin === undefined || finish === undefined) continue;
        const range = buildRangeFromUtf16(nodes, begin, finish);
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
