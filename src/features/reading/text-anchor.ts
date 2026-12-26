"use client";

export type TextAnchor = {
  quote: string;
  start: number;
  end: number;
  unit?: "cp";
  block: string;
  field: string;
  question: string;
  passage: string;
};

export const ANCHOR_TEXT_SELECTOR =
  "[data-dictionary-field], [data-dictionary-block]";

function sourceFor(node: Node | null) {
  const element = node instanceof Element ? node : node?.parentElement;
  return element?.closest<HTMLElement>(ANCHOR_TEXT_SELECTOR) ?? null;
}

export function mapSourceCodePoints(source: HTMLElement) {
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

export function buildRangeFromUtf16(
  nodes: Text[],
  begin: number,
  finish: number,
): Range | null {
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

export function resolveClipContainer(
  startNode: Node,
  endNode: Node,
): {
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

export function captureSelectionAnchor(
  root: HTMLElement,
  range: Range,
  options?: { passageOnly?: boolean },
): TextAnchor | null {
  if (range.collapsed) return null;
  const resolved = resolveClipContainer(
    range.startContainer,
    range.endContainer,
  );
  if (
    !resolved ||
    !root.contains(resolved.source) ||
    resolved.source.closest(
      "[data-study-ui],[data-dictionary-ui],.review-translation",
    )
  ) {
    return null;
  }
  if (options?.passageOnly && !resolved.source.closest("[data-passage-id]")) {
    return null;
  }
  const { source, block, field, question, passage } = resolved;
  const quote = range.toString().normalize("NFC");
  const quoteLen = Array.from(quote).length;
  if (!quote.trim() || quoteLen > 2000) return null;
  const prefix = range.cloneRange();
  prefix.selectNodeContents(source);
  prefix.setEnd(range.startContainer, range.startOffset);
  const start = Array.from(prefix.toString().normalize("NFC")).length;
  return {
    quote,
    start,
    end: start + quoteLen,
    unit: "cp",
    block,
    field,
    question,
    passage,
  };
}

export function resolveAnchorRange(
  host: HTMLElement,
  anchor: TextAnchor,
): Range | null {
  const sources =
    anchor.field === "__passage__"
      ? Array.from(host.querySelectorAll<HTMLElement>("[data-passage-id]")).filter(
          (node) => (node.dataset.passageId ?? "") === anchor.passage,
        )
      : anchor.field === "__block__"
        ? Array.from(
            host.querySelectorAll<HTMLElement>("[data-dictionary-block]"),
          ).filter(
            (node) =>
              (node.dataset.dictionaryBlock ?? "") === anchor.block &&
              (node.closest<HTMLElement>("[data-passage-id]")?.dataset
                .passageId ?? "") === anchor.passage,
          )
        : Array.from(
            host.querySelectorAll<HTMLElement>(ANCHOR_TEXT_SELECTOR),
          ).filter(
            (node) =>
              ((anchor.block
                ? node.closest<HTMLElement>("[data-dictionary-block]")?.dataset
                    .dictionaryBlock
                : node.dataset.dictionaryBlock) ?? "") === anchor.block &&
              (node.dataset.dictionaryField ?? "") === anchor.field &&
              (node.dataset.questionId ?? "") === anchor.question &&
              (node.closest<HTMLElement>("[data-passage-id]")?.dataset
                .passageId ?? "") === anchor.passage,
          );
  if (sources.length !== 1) return null;
  const source = sources[0];
  const { nodes, raw, points } = mapSourceCodePoints(source);
  const normalizedQuote = anchor.quote.normalize("NFC");
  let begin: number | undefined;
  let finish: number | undefined;
  if (
    points
      .slice(anchor.start, anchor.end)
      .map((p) => p.ch)
      .join("") === normalizedQuote
  ) {
    begin = points[anchor.start]?.start;
    finish = points[anchor.end - 1]?.end;
  } else if (
    anchor.unit !== "cp" &&
    raw.slice(anchor.start, anchor.end) === anchor.quote
  ) {
    begin = anchor.start;
    finish = anchor.end;
  }
  if (begin === undefined || finish === undefined) return null;
  return buildRangeFromUtf16(nodes, begin, finish);
}
