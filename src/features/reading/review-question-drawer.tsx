"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { WorkspaceIcon } from "@/components/workspace-icon";
import type { Part } from "@/features/imports/content-contract";
import { readingNumber } from "./question-number";
import {
  scoreLabels,
  type ReviewFilter,
  type ScoreState,
} from "./result-contract";
import "./review-drawer.css";

export type ReviewDrawerItem = {
  position: number;
  ordinal: number;
  part: Part;
  state?: ScoreState;
  flagged?: boolean;
};

const partTitles: Record<Part, string> = {
  5: "Part 5 - Incomplete Sentences",
  6: "Part 6 - Text Completion",
  7: "Part 7 - Reading Comprehension",
};

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      {direction === "left" ? (
        <path d="m15 18-6-6 6-6" />
      ) : (
        <path d="m9 18 6-6-6-6" />
      )}
    </svg>
  );
}

export function ReviewQuestionDrawer({
  items,
  activePosition,
  activePart,
  activeOrdinal,
  counts,
  previousHref,
  nextHref,
  hrefPrefix,
  onPrevious,
  onNext,
  onSelect,
  activeFilter,
  onFilterChange,
}: {
  items: ReviewDrawerItem[];
  activePosition?: number;
  activePart?: Part;
  activeOrdinal?: number;
  counts?: { correct: number; incorrect: number; unanswered: number };
  previousHref?: string;
  nextHref?: string;
  hrefPrefix?: string;
  onPrevious?: () => void;
  onNext?: () => void;
  onSelect?: (position: number) => void;
  activeFilter?: ReviewFilter;
  onFilterChange?: (filter: ReviewFilter) => void;
}) {
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const activeIndex = useMemo(
    () => items.findIndex((item) => item.position === activePosition),
    [items, activePosition],
  );
  const currentItem = activeIndex >= 0 ? items[activeIndex] : undefined;
  const displayPart = activePart ?? currentItem?.part;
  const displayOrdinal = activeOrdinal ?? currentItem?.ordinal;

  const grouped = useMemo(() => {
    const map = new Map<Part, ReviewDrawerItem[]>();
    for (const item of items) {
      const list = map.get(item.part);
      if (list) list.push(item);
      else map.set(item.part, [item]);
    }
    return ([5, 6, 7] as const)
      .filter((part) => map.has(part))
      .map((part) => ({ part, list: map.get(part)! }));
  }, [items]);

  const computedCounts = useMemo(() => {
    if (counts) return counts;
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;
    let hasState = false;
    for (const item of items) {
      if (!item.state) continue;
      hasState = true;
      if (item.state === "correct") correct++;
      else if (item.state === "incorrect") incorrect++;
      else unanswered++;
    }
    return hasState ? { correct, incorrect, unanswered } : undefined;
  }, [counts, items]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function toggleFilter(target: ScoreState) {
    if (!onFilterChange) return;
    onFilterChange(activeFilter === target ? "all" : target);
  }

  const hasPrevious = Boolean(previousHref || (onPrevious && activeIndex > 0));
  const hasNext = Boolean(
    nextHref || (onNext && activeIndex >= 0 && activeIndex < items.length - 1),
  );

  return (
    <>
      <div className="review-bottom-bar" role="region" aria-label="Điều hướng câu hỏi">
        <div className="review-bottom-meta">
          {displayPart !== undefined && displayOrdinal !== undefined ? (
            <>
              <span>Part {displayPart}</span>
              <span aria-hidden="true">·</span>
              <strong>Câu {readingNumber(displayOrdinal)}</strong>
            </>
          ) : (
            <span>Danh sách câu hỏi</span>
          )}
        </div>

        <nav className="review-bottom-nav" aria-label="Chuyển câu">
          {previousHref ? (
            <Link
              href={previousHref}
              prefetch={false}
              className="review-bottom-step"
              aria-label="Câu trước"
              title="Câu trước"
            >
              <Chevron direction="left" />
            </Link>
          ) : (
            <button
              type="button"
              className="review-bottom-step"
              aria-label="Câu trước"
              title="Câu trước"
              disabled={!hasPrevious}
              onClick={onPrevious}
            >
              <Chevron direction="left" />
            </button>
          )}

          <button
            ref={triggerRef}
            type="button"
            className="review-drawer-trigger"
            aria-expanded={open}
            aria-controls={drawerId}
            aria-haspopup="dialog"
            aria-label={`Danh sách câu hỏi (${activeIndex >= 0 ? activeIndex + 1 : 0}/${items.length})`}
            onClick={() => setOpen(true)}
          >
            <WorkspaceIcon name="overview" />
            <span>
              {activeIndex >= 0 ? activeIndex + 1 : 0}/{items.length}
            </span>
          </button>

          {nextHref ? (
            <Link
              href={nextHref}
              prefetch={false}
              className="review-bottom-step"
              aria-label="Câu tiếp"
              title="Câu tiếp"
            >
              <Chevron direction="right" />
            </Link>
          ) : (
            <button
              type="button"
              className="review-bottom-step"
              aria-label="Câu tiếp"
              title="Câu tiếp"
              disabled={!hasNext}
              onClick={onNext}
            >
              <Chevron direction="right" />
            </button>
          )}
        </nav>
      </div>

      {open && (
        <div
          className="review-drawer-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <aside
            id={drawerId}
            className="review-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
          >
            <header className="review-drawer-header">
              <h2 id={titleId}>Danh sách câu hỏi</h2>
              <button
                ref={closeRef}
                type="button"
                className="review-drawer-close"
                aria-label="Đóng danh sách câu hỏi"
                onClick={close}
              >
                <WorkspaceIcon name="x" />
              </button>
            </header>

            <div className="review-drawer-body">
              {computedCounts && (
                <div className="review-drawer-counts" aria-label="Tổng hợp trạng thái">
                  {(
                    [
                      ["correct", `${computedCounts.correct} Đúng`],
                      ["incorrect", `${computedCounts.incorrect} Sai`],
                      ["unanswered", `${computedCounts.unanswered} Chưa làm`],
                    ] as const
                  ).map(([kind, label]) =>
                    onFilterChange ? (
                      <button
                        key={kind}
                        type="button"
                        className="review-drawer-count"
                        aria-pressed={activeFilter === kind}
                        onClick={() => toggleFilter(kind)}
                      >
                        <span
                          className="review-drawer-swatch"
                          data-kind={kind}
                          aria-hidden="true"
                        />
                        {label}
                      </button>
                    ) : (
                      <span key={kind} className="review-drawer-count">
                        <span
                          className="review-drawer-swatch"
                          data-kind={kind}
                          aria-hidden="true"
                        />
                        {label}
                      </span>
                    ),
                  )}
                </div>
              )}

              <ul className="review-drawer-legend" role="list" aria-label="Chú giải màu sắc">
                <li>
                  <span
                    className="review-drawer-swatch"
                    data-kind="current"
                    aria-hidden="true"
                  />
                  Đang xem
                </li>
                <li>
                  <span
                    className="review-drawer-swatch"
                    data-kind="correct"
                    aria-hidden="true"
                  />
                  Đúng
                </li>
                <li>
                  <span
                    className="review-drawer-swatch"
                    data-kind="incorrect"
                    aria-hidden="true"
                  />
                  Sai
                </li>
                <li>
                  <span
                    className="review-drawer-swatch"
                    data-kind="unanswered"
                    aria-hidden="true"
                  />
                  Chưa làm
                </li>
                <li>
                  <span
                    className="review-drawer-swatch"
                    data-kind="flagged"
                    aria-hidden="true"
                  />
                  Đánh dấu
                </li>
              </ul>

              <nav aria-label="Đi đến câu">
                <div className="stack">
                  {grouped.map(({ part, list }) => (
                    <section
                      key={part}
                      className="review-drawer-group"
                      aria-labelledby={`review-drawer-part-${part}`}
                    >
                      <h3 id={`review-drawer-part-${part}`}>
                        {partTitles[part]} <span>({list.length} câu)</span>
                      </h3>
                      <ul className="review-drawer-grid" role="list">
                        {list.map((item) => {
                          const number = readingNumber(item.ordinal);
                          const isCurrent = item.position === activePosition;
                          const label =
                            `Câu ${number}` +
                            (item.state ? `, ${scoreLabels[item.state]}` : "") +
                            (item.flagged ? ", đã đánh dấu" : "");
                          return (
                            <li key={item.position}>
                              {hrefPrefix ? (
                                <Link
                                  href={`${hrefPrefix}${item.position}`}
                                  prefetch={false}
                                  className="review-drawer-tile"
                                  data-score={item.state}
                                  data-flagged={item.flagged ? "true" : undefined}
                                  aria-current={isCurrent ? "step" : undefined}
                                  aria-label={label}
                                  onClick={() => setOpen(false)}
                                >
                                  {number}
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  className="review-drawer-tile"
                                  data-score={item.state}
                                  data-flagged={item.flagged ? "true" : undefined}
                                  aria-current={isCurrent ? "step" : undefined}
                                  aria-label={label}
                                  onClick={() => {
                                    onSelect?.(item.position);
                                    setOpen(false);
                                  }}
                                >
                                  {number}
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              </nav>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
