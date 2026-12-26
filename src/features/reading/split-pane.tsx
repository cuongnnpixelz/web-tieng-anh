"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";

export const SPLIT_MIN = 35;
export const SPLIT_MAX = 70;
export const SPLIT_DEFAULT = 55;
export const SPLIT_WIDE = 64;
export const SPLIT_STORAGE_KEY = "reading-split-ratio:v1";

const RESIZER_WIDTH_PX = 12;

export function clampSplitRatio(value: number): number {
  if (!Number.isFinite(value)) return SPLIT_DEFAULT;
  const clamped = Math.max(SPLIT_MIN, Math.min(SPLIT_MAX, value));
  return Math.round(clamped * 10) / 10;
}

export function readSplitRatio(storage: Pick<Storage, "getItem">): number {
  try {
    const raw = storage.getItem(SPLIT_STORAGE_KEY);
    if (raw === null || raw.trim() === "") return SPLIT_DEFAULT;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return SPLIT_DEFAULT;
    return clampSplitRatio(parsed);
  } catch {
    return SPLIT_DEFAULT;
  }
}

export function writeSplitRatio(
  storage: Pick<Storage, "setItem">,
  ratio: number,
): boolean {
  try {
    storage.setItem(SPLIT_STORAGE_KEY, String(clampSplitRatio(ratio)));
    return true;
  } catch {
    return false;
  }
}

export function stepSplitRatio(current: number, key: string): number | null {
  switch (key) {
    case "ArrowLeft":
      return clampSplitRatio(current - 2);
    case "ArrowRight":
      return clampSplitRatio(current + 2);
    case "Home":
      return SPLIT_MIN;
    case "End":
      return SPLIT_MAX;
    case "Enter":
      return SPLIT_DEFAULT;
    default:
      return null;
  }
}

export function useSplitRatio(): {
  ratio: number;
  setRatio: (next: number) => void;
  resetRatio: () => void;
  isWide: boolean;
  toggleWide: () => void;
} {
  // Initialize to default for SSR safety; hydrate persisted ratio after mount.
  const [ratio, setRatioState] = useState(SPLIT_DEFAULT);

  useEffect(() => {
    try {
      const saved = readSplitRatio(window.localStorage);
      setRatioState(saved);
    } catch {
      /* Ignore storage access errors. */
    }
  }, []);

  const setRatio = useCallback((next: number) => {
    const clamped = clampSplitRatio(next);
    setRatioState(clamped);
    try {
      writeSplitRatio(window.localStorage, clamped);
    } catch {
      /* Ignore storage write errors. */
    }
  }, []);

  const resetRatio = useCallback(() => {
    setRatio(SPLIT_DEFAULT);
  }, [setRatio]);

  const isWide = ratio >= 62;

  const toggleWide = useCallback(() => {
    setRatio(isWide ? SPLIT_DEFAULT : SPLIT_WIDE);
  }, [isWide, setRatio]);

  return { ratio, setRatio, resetRatio, isWide, toggleWide };
}

export function SplitPaneResizer({
  containerRef,
  ratio,
  onChange,
  onReset,
}: {
  containerRef: RefObject<HTMLElement | null>;
  ratio: number;
  onChange: (next: number) => void;
  onReset: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const latestRatio = useRef(ratio);
  const prevUserSelect = useRef("");

  useEffect(() => {
    latestRatio.current = ratio;
  }, [ratio]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    prevUserSelect.current = document.body.style.userSelect;
    document.body.style.userSelect = "none";
    setDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const usable = Math.max(1, rect.width - RESIZER_WIDTH_PX);
    const pct =
      ((event.clientX - rect.left - RESIZER_WIDTH_PX / 2) / usable) * 100;
    const next = clampSplitRatio(pct);
    latestRatio.current = next;
    containerRef.current.style.setProperty("--split-left", `${next}%`);
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    document.body.style.userSelect = prevUserSelect.current;
    setDragging(false);
    onChange(latestRatio.current);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = stepSplitRatio(ratio, event.key);
    if (next === null) return;
    event.preventDefault();
    onChange(next);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Kéo để thay đổi tỉ lệ cột đoạn văn và câu hỏi"
      aria-valuemin={SPLIT_MIN}
      aria-valuemax={SPLIT_MAX}
      aria-valuenow={Math.round(ratio)}
      tabIndex={0}
      className="split-resizer"
      data-dragging={dragging ? "true" : undefined}
      title="Kéo để chỉnh độ rộng (nhấp đúp để đặt lại 55%)"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onDoubleClick={onReset}
      onKeyDown={handleKeyDown}
    />
  );
}
