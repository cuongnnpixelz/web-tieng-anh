"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

export type TextSelection = {
  term: string;
  context: string;
  range: Range;
  related?: boolean;
  rect: { left: number; top: number; bottom: number; right: number };
};

const ignored =
  "input,textarea,select,button:not(.blank-marker),a,[contenteditable='true'],[data-dictionary-ui]";
export const dictionaryText =
  "[data-dictionary-text],.structured-content,.question-prompt,.question-stem,.exam-option-content > span:first-child,.review-option-line > span[lang='en']";

const blankPlaceholder = /(?:_{2,}\s*\[\d+\]|\[\d+\])/g;

export function cleanSelectionText(raw: string) {
  return raw
    .normalize("NFC")
    .replace(blankPlaceholder, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripBlankMarkersFromContainer(node: Node) {
  if (!(node instanceof Element || node instanceof DocumentFragment)) return;
  for (const blank of node.querySelectorAll(".blank-marker")) {
    blank.replaceWith(" ");
  }
}

function elementOf(node: Node | null) {
  return node instanceof Element ? node : node?.parentElement;
}

export function isDictionaryAnchorVisible(range: Range) {
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const visible = {
    left,
    top,
    right: left + (viewport?.width ?? window.innerWidth),
    bottom: top + (viewport?.height ?? window.innerHeight),
  };
  for (
    let element = elementOf(range.commonAncestorContainer);
    element;
    element = element.parentElement
  ) {
    const style = getComputedStyle(element);
    if (style.overflowX === "visible" && style.overflowY === "visible")
      continue;
    const rect = element.getBoundingClientRect();
    if (style.overflowX !== "visible") {
      visible.left = Math.max(visible.left, rect.left);
      visible.right = Math.min(visible.right, rect.right);
    }
    if (style.overflowY !== "visible") {
      visible.top = Math.max(visible.top, rect.top);
      visible.bottom = Math.min(visible.bottom, rect.bottom);
    }
  }
  return Array.from(range.getClientRects()).some(
    (rect) =>
      Math.min(rect.bottom, visible.bottom) > Math.max(rect.top, visible.top) &&
      Math.min(rect.right, visible.right) > Math.max(rect.left, visible.left),
  );
}

export function readTextSelection(root: HTMLElement): TextSelection | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const start = elementOf(range.startContainer);
  const end = elementOf(range.endContainer);
  if (!start || !end || !root.contains(start) || !root.contains(end))
    return null;
  if (start.closest(ignored) || end.closest(ignored)) return null;
  if (start.closest(".blank-marker") && end.closest(".blank-marker"))
    return null;
  if (!start.closest(dictionaryText) || !end.closest(dictionaryText))
    return null;
  // Reject selections traversing interactive controls, but allow evidence marks,
  // Part 6 inline blank markers, adjacent text nodes, paragraph boundaries, and OCR spans.
  for (const control of root.querySelectorAll(ignored)) {
    if (range.intersectsNode(control)) return null;
  }
  const cloned = range.cloneContents();
  stripBlankMarkersFromContainer(cloned);
  const term = (cloned.textContent ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
  if (!/[\p{L}\p{N}]/u.test(term) || Array.from(term).length > 2000)
    return null;
  const rect = range.getBoundingClientRect();
  const contextRoot =
    start.closest(
      "p,h4,h5,td,th,[data-dictionary-block],[data-dictionary-text],.question-prompt,.question-stem",
    ) ?? start.closest(dictionaryText);
  let rawContext = term;
  if (contextRoot) {
    const clonedContext = contextRoot.cloneNode(true);
    stripBlankMarkersFromContainer(clonedContext);
    rawContext = clonedContext.textContent ?? term;
  }
  return {
    term,
    context: rawContext
      .normalize("NFC")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1000),
    range: range.cloneRange(),
    rect: {
      left: rect.left,
      top: rect.top,
      bottom: rect.bottom,
      right: rect.right,
    },
  };
}

export function useTextSelection(
  root: RefObject<HTMLElement | null>,
  enabled: boolean,
  scopeKey: string,
  automatic: boolean,
  onDoubleClick: (value: TextSelection) => void,
) {
  const [selected, setSelected] = useState<{
    value: TextSelection;
    scopeKey: string;
  } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const surface = root.current;
    let dragging = false;
    const schedule = (event?: Event) => {
      clearTimeout(timer);
      // Dictionary controls own their focus. Activating the trigger uses the
      // captured range even if the browser clears its live selection.
      if (
        (event?.target instanceof Element &&
          event.target.closest("[data-dictionary-ui]")) ||
        elementOf(document.activeElement)?.closest("[data-dictionary-ui]") ||
        elementOf(window.getSelection()?.anchorNode ?? null)?.closest(
          "[data-dictionary-ui]",
        )
      )
        return;
      if (dragging) return;
      timer = setTimeout(() => {
        if (!root.current) return;
        const current = readTextSelection(root.current);
        setSelected(current ? { value: current, scopeKey } : null);
      }, 100);
    };
    const down = (event: PointerEvent) => {
      if (
        elementOf(event.target as Node | null)?.closest("[data-dictionary-ui]")
      )
        return;
      dragging = true;
      clearTimeout(timer);
      setSelected(null);
    };
    const up = () => {
      dragging = false;
      schedule();
    };
    const doubleClick = () => {
      if (!automatic || !surface) return;
      const current = readTextSelection(surface);
      if (!current || /\s/u.test(current.term)) return;
      clearTimeout(timer);
      setSelected(null);
      onDoubleClick(current);
    };
    document.addEventListener("selectionchange", schedule);
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    document.addEventListener("keyup", schedule);
    surface?.addEventListener("dblclick", doubleClick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", schedule);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      document.removeEventListener("keyup", schedule);
      surface?.removeEventListener("dblclick", doubleClick);
    };
  }, [enabled, root, scopeKey, automatic, onDoubleClick]);
  const clearSelection = useCallback(() => setSelected(null), []);
  return {
    selection:
      enabled && selected?.scopeKey === scopeKey ? selected.value : null,
    clearSelection,
  };
}
