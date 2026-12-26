"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  captureSelectionAnchor,
  resolveAnchorRange,
  type TextAnchor,
} from "./text-anchor";
import {
  HIGHLIGHT_STYLES,
  addPassageHighlight,
  findOverlappingHighlights,
  loadPassageHighlights,
  removePassageHighlight,
  savePassageHighlights,
  type HighlightStyle,
  type PassageHighlight,
} from "./passage-highlights";

type SelectionRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

type ViewportRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export function computeToolbarPosition(
  rect: SelectionRect,
  toolbarSize: { width: number; height: number },
  viewport: ViewportRect,
): { left: number; top: number } {
  const gap = 8;
  const minLeft = viewport.left + gap;
  const maxLeft = Math.max(
    minLeft,
    viewport.left + viewport.width - toolbarSize.width - gap,
  );
  const centeredLeft = (rect.left + rect.right) / 2 - toolbarSize.width / 2;
  const left = Math.max(minLeft, Math.min(centeredLeft, maxLeft));

  const minTop = viewport.top + gap;
  const maxTop = Math.max(
    minTop,
    viewport.top + viewport.height - toolbarSize.height - gap,
  );
  const aboveTop = rect.top - toolbarSize.height - gap;
  const belowTop = rect.bottom + gap;
  const top =
    aboveTop >= minTop
      ? Math.min(aboveTop, maxTop)
      : Math.max(minTop, Math.min(belowTop, maxTop));

  return { left, top };
}

const SWATCH_META: Record<
  HighlightStyle,
  { label: string; shortLabel?: string }
> = {
  yellow: { label: "Tô màu vàng" },
  green: { label: "Tô màu xanh lá" },
  pink: { label: "Tô màu hồng" },
  underline: { label: "Gạch chân", shortLabel: "U" },
};

function isRangeVisible(range: Range): boolean {
  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const right = left + (viewport?.width ?? window.innerWidth);
  const bottom = top + (viewport?.height ?? window.innerHeight);
  return (
    rect.bottom > top &&
    rect.top < bottom &&
    rect.right > left &&
    rect.left < right
  );
}

/**
 * Floating mini toolbar + CSS Custom Highlight painter for passage annotations.
 * Purely device-local (localStorage); works identically in Mock, Practice, and Review.
 */
export function PassageHighlighter({
  root,
  versionId,
}: {
  root: RefObject<HTMLElement | null>;
  versionId: string;
}) {
  const [store, setStore] = useState<{
    versionId: string;
    items: PassageHighlight[];
  }>({ versionId: "", items: [] });
  const items = useMemo(
    () => (store.versionId === versionId ? store.items : []),
    [store, versionId],
  );
  const [active, setActive] = useState<{
    anchor: TextAnchor;
    range: Range;
  } | null>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const loaded = loadPassageHighlights(window.localStorage, versionId);
      setStore({ versionId, items: loaded });
    } catch {
      setStore({ versionId, items: [] });
    }
  }, [versionId]);

  const persist = useCallback(
    (next: PassageHighlight[]) => {
      setStore({ versionId, items: next });
      try {
        savePassageHighlights(window.localStorage, versionId, next);
      } catch {
        /* Storage may be unavailable; keep in-memory state. */
      }
    },
    [versionId],
  );

  // Listen for text selections inside passage containers only.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let dragging = false;

    const read = () => {
      const host = root.current;
      const selection = window.getSelection();
      if (!host || !selection?.rangeCount || selection.isCollapsed) {
        setActive(null);
        return;
      }
      const range = selection.getRangeAt(0);
      const anchor = captureSelectionAnchor(host, range, { passageOnly: true });
      if (!anchor) {
        setActive(null);
        return;
      }
      setActive({ anchor, range: range.cloneRange() });
    };

    const schedule = (event?: Event) => {
      if (
        event?.target instanceof Element &&
        event.target.closest("[data-study-ui],[data-dictionary-ui]")
      ) {
        return;
      }
      if (dragging) return;
      clearTimeout(timer);
      timer = setTimeout(read, 80);
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-study-ui]")) return;
      dragging = true;
      clearTimeout(timer);
      if (!target?.closest("[data-dictionary-ui]")) {
        setActive(null);
      }
    };

    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      schedule();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActive(null);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerUp);
    document.addEventListener("selectionchange", schedule);
    document.addEventListener("keyup", schedule);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerUp);
      document.removeEventListener("selectionchange", schedule);
      document.removeEventListener("keyup", schedule);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [root, versionId]);

  // Paint persisted highlights via CSS Custom Highlight API.
  useEffect(() => {
    if (
      typeof CSS === "undefined" ||
      !("highlights" in CSS) ||
      typeof Highlight === "undefined" ||
      !root.current
    ) {
      return;
    }
    const host = root.current;
    const paint = () => {
      const buckets: Record<HighlightStyle, Range[]> = {
        yellow: [],
        green: [],
        pink: [],
        underline: [],
      };
      for (const item of items) {
        const range = resolveAnchorRange(host, item);
        if (range) buckets[item.style].push(range);
      }
      for (const style of HIGHLIGHT_STYLES) {
        const key = `passage-hl-${style}`;
        if (buckets[style].length) {
          CSS.highlights.set(key, new Highlight(...buckets[style]));
        } else {
          CSS.highlights.delete(key);
        }
      }
    };
    paint();
    const observer = new MutationObserver(paint);
    observer.observe(host, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    return () => {
      observer.disconnect();
      for (const style of HIGHLIGHT_STYLES) {
        CSS.highlights.delete(`passage-hl-${style}`);
      }
    };
  }, [items, root]);

  // Keep toolbar anchored above selection and clear if scrolled out of view.
  useLayoutEffect(() => {
    if (!active) return;
    const place = () => {
      const el = toolbarRef.current;
      if (!el) return;
      if (!isRangeVisible(active.range)) {
        setActive(null);
        return;
      }
      const rect = active.range.getBoundingClientRect();
      const viewport = window.visualViewport;
      const pos = computeToolbarPosition(
        {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
        },
        { width: el.offsetWidth || 184, height: el.offsetHeight || 40 },
        {
          left: viewport?.offsetLeft ?? 0,
          top: viewport?.offsetTop ?? 0,
          width: viewport?.width ?? window.innerWidth,
          height: viewport?.height ?? window.innerHeight,
        },
      );
      el.style.left = `${pos.left}px`;
      el.style.top = `${pos.top}px`;
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [active]);

  const overlapping = useMemo(
    () => (active ? findOverlappingHighlights(items, active.anchor) : []),
    [active, items],
  );

  const applyStyle = (style: HighlightStyle) => {
    if (!active) return;
    const next = addPassageHighlight(items, active.anchor, style);
    persist(next);
    setActive(null);
    window.getSelection()?.removeAllRanges();
  };

  const clearOverlapping = () => {
    if (!overlapping.length) return;
    let next = items;
    for (const item of overlapping) {
      next = removePassageHighlight(next, item.id);
    }
    persist(next);
    setActive(null);
    window.getSelection()?.removeAllRanges();
  };

  if (!active || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={toolbarRef}
      role="toolbar"
      aria-label="Công cụ tô sáng đoạn văn"
      className="passage-hl-toolbar"
      data-study-ui
      data-dictionary-ui
      onMouseDown={(event) => event.preventDefault()}
    >
      {HIGHLIGHT_STYLES.map((style) => {
        const meta = SWATCH_META[style];
        return (
          <button
            key={style}
            type="button"
            className={`passage-hl-btn passage-hl-btn-${style}`}
            aria-label={meta.label}
            title={meta.label}
            onClick={() => applyStyle(style)}
          >
            {meta.shortLabel ?? <span className="sr-only">{meta.label}</span>}
          </button>
        );
      })}
      {overlapping.length > 0 && (
        <button
          type="button"
          className="passage-hl-btn passage-hl-btn-clear"
          aria-label="Bỏ tô vùng đã chọn"
          title="Bỏ tô"
          onClick={clearOverlapping}
        >
          Bỏ tô
        </button>
      )}
    </div>,
    document.fullscreenElement ?? document.body,
  );
}
