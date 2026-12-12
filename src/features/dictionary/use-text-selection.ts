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
  "input,textarea,select,button,a,[contenteditable='true'],[data-dictionary-ui]";
export const dictionaryText =
  "[data-dictionary-text],.structured-content,.question-prompt,.question-stem,.exam-option-content > span:first-child,.review-option-line > span[lang='en']";

function elementOf(node: Node | null) {
  return node instanceof Element ? node : node?.parentElement;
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
  if (!start.closest(dictionaryText) || !end.closest(dictionaryText))
    return null;
  // Reject selections traversing interactive controls, but allow evidence marks,
  // adjacent text nodes, paragraph boundaries and table cells.
  for (const control of root.querySelectorAll(ignored)) {
    if (range.intersectsNode(control)) return null;
  }
  const term = selection
    .toString()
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
  return {
    term,
    context: (contextRoot?.textContent ?? term)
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
) {
  const [selected, setSelected] = useState<{
    value: TextSelection;
    scopeKey: string;
  } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let dragging = false;
    const schedule = (event?: Event) => {
      clearTimeout(timer);
      // Popup controls own their focus/selection. In particular, disabling a
      // save button can move focus to body and collapse the browser range.
      // Neither event dismisses the saved source snapshot.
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
        if (current) setSelected({ value: current, scopeKey });
        // Keep an open popup until explicit close/outside click or a scope
        // change, even when the live browser selection has been consumed.
      }, 280);
    };
    const down = () => {
      dragging = true;
      clearTimeout(timer);
    };
    const up = () => {
      dragging = false;
      schedule();
    };
    document.addEventListener("selectionchange", schedule);
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("keyup", schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", schedule);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("keyup", schedule);
    };
  }, [enabled, root, scopeKey]);
  const clearSelection = useCallback(() => setSelected(null), []);
  const setSelection = useCallback(
    (value: TextSelection) => setSelected({ value, scopeKey }),
    [scopeKey],
  );
  return {
    selection:
      enabled && selected?.scopeKey === scopeKey ? selected.value : null,
    clearSelection,
    setSelection,
  };
}
