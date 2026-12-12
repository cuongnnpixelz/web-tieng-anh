"use client";

import { useEffect, type RefObject } from "react";
import { dictionaryText } from "./use-text-selection";
import type { DictionaryHighlight } from "./dictionary-contract";

function sourceRange(
  host: HTMLElement,
  item: DictionaryHighlight,
): Range | null {
  const source = item.source;
  if (
    source.startCp === null ||
    source.endCp === null ||
    source.endCp <= source.startCp
  )
    return null;
  let targets = Array.from(
    host.querySelectorAll<HTMLElement>(
      source.blockId ? "[data-dictionary-block]" : "[data-dictionary-field]",
    ),
  ).filter((node) =>
    source.blockId
      ? node.dataset.dictionaryBlock === source.blockId
      : node.dataset.questionId === source.questionId &&
        (!source.field || node.dataset.dictionaryField === source.field),
  );
  if (source.passageId)
    targets = targets.filter(
      (node) =>
        node.closest<HTMLElement>("[data-passage-id]")?.dataset.passageId ===
        source.passageId,
    );
  const field = source.field?.startsWith("header:")
    ? "table:" + source.field
    : source.field?.startsWith("cell:")
      ? "table:" + source.field.slice(5)
      : source.field;
  targets = targets.flatMap((node) =>
    node.querySelector("table")
      ? Array.from(node.querySelectorAll<HTMLElement>("th,td")).filter(
          (cell) => !field || cell.dataset.dictionaryField === field,
        )
      : [node],
  );
  const matches: Range[] = [];
  for (const target of targets) {
    const nodes: Text[] = [];
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    const text = nodes.map((node) => node.data).join("");
    const canonical: { text: string; start: number; end: number }[] = [];
    for (const segment of new Intl.Segmenter("en", {
      granularity: "grapheme",
    }).segment(text)) {
      for (const point of segment.segment.normalize("NFC")) {
        const whitespace = /\s/u.test(point);
        const last = canonical.at(-1);
        if (whitespace && last?.text === " ")
          last.end = segment.index + segment.segment.length;
        else
          canonical.push({
            text: whitespace ? " " : point,
            start: segment.index,
            end: segment.index + segment.segment.length,
          });
      }
    }
    if (canonical[0]?.text === " ") canonical.shift();
    if (canonical.at(-1)?.text === " ") canonical.pop();
    if (
      canonical
        .slice(source.startCp, source.endCp)
        .map((point) => point.text)
        .join("") !== source.quote.normalize("NFC")
    )
      continue;
    const begin = canonical[source.startCp]?.start;
    const finish = canonical[source.endCp - 1]?.end;
    if (begin === undefined || finish === undefined) continue;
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
        matches.push(range);
        break;
      }
      cursor = next;
    }
  }
  return matches.length === 1 ? matches[0] : null;
}

/** Paint saved terms without splitting text nodes or changing evidence marks. */
export function WordHighlights({
  root,
  terms,
  highlights = [],
  enabled = true,
  contentKey = "",
}: {
  root: RefObject<HTMLElement | null>;
  terms: string[];
  highlights?: DictionaryHighlight[];
  enabled?: boolean;
  contentKey?: string;
}) {
  const termsKey = JSON.stringify(terms);
  const highlightsKey = JSON.stringify(highlights);
  useEffect(() => {
    const host = root.current;
    if (
      !host ||
      !enabled ||
      !("highlights" in CSS) ||
      typeof Highlight === "undefined"
    )
      return;
    const paint = () => {
      const ranges: Range[] = [];
      const colors = new Map<string, Range[]>();
      const stored = JSON.parse(highlightsKey) as DictionaryHighlight[];
      const words = [
        ...new Set(
          (JSON.parse(termsKey) as string[])
            .map((term) => term.trim().toLocaleLowerCase())
            .filter(Boolean),
        ),
      ];
      const leaves = Array.from(
        host.querySelectorAll<HTMLElement>(dictionaryText),
      )
        .filter((leaf) => !leaf.parentElement?.closest(dictionaryText))
        .flatMap((leaf) =>
          leaf.classList.contains("structured-content")
            ? Array.from(leaf.querySelectorAll<HTMLElement>("p,h4,h5,td,th"))
            : [leaf],
        );
      for (const leaf of leaves) {
        if (leaf.closest("[data-dictionary-ui],.review-translation")) continue;
        const nodes: Text[] = [];
        const walker = document.createTreeWalker(leaf, NodeFilter.SHOW_TEXT, {
          acceptNode: (node) =>
            node.parentElement?.closest(
              "button,input,textarea,select,[data-dictionary-ui]",
            )
              ? NodeFilter.FILTER_REJECT
              : NodeFilter.FILTER_ACCEPT,
        });
        while (walker.nextNode()) nodes.push(walker.currentNode as Text);
        const text = nodes.map((node) => node.data).join("");
        const lower = text.toLocaleLowerCase();
        for (const word of words) {
          let offset = 0;
          while ((offset = lower.indexOf(word, offset)) !== -1) {
            const begin = offset;
            const finish = offset + word.length;
            offset = finish;
            if (
              /[\p{L}\p{N}_]/u.test(text[begin - 1] ?? "") ||
              /[\p{L}\p{N}_]/u.test(text[finish] ?? "")
            )
              continue;
            let cursor = 0;
            const range = document.createRange();
            let started = false;
            for (const node of nodes) {
              const next = cursor + node.length;
              if (!started && begin >= cursor && begin < next) {
                range.setStart(node, begin - cursor);
                started = true;
              }
              if (started && finish <= next) {
                range.setEnd(node, finish - cursor);
                ranges.push(range);
                break;
              }
              cursor = next;
            }
          }
        }
      }
      for (const item of stored) {
        const range = sourceRange(host, item);
        if (!range) continue;
        const color = ["yellow", "green", "blue", "pink"].includes(item.color)
          ? item.color
          : "yellow";
        const list = colors.get(color) ?? [];
        list.push(range);
        colors.set(color, list);
      }
      const highlight = new Highlight(...ranges);
      highlight.priority = -1;
      CSS.highlights.set("dictionary-saved", highlight);
      for (const color of ["yellow", "green", "blue", "pink"])
        CSS.highlights.set(
          "dictionary-" + color,
          new Highlight(...(colors.get(color) ?? [])),
        );
      host.dataset.dictionaryHighlightCount = String(
        ranges.length +
          [...colors.values()].reduce((sum, values) => sum + values.length, 0),
      );
    };
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(host, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      observer.disconnect();
      for (const name of ["saved", "yellow", "green", "blue", "pink"])
        CSS.highlights.delete("dictionary-" + name);
      delete host.dataset.dictionaryHighlightCount;
    };
  }, [root, termsKey, highlightsKey, enabled, contentKey]);
  return null;
}
