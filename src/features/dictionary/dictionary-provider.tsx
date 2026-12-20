"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type {
  DictionaryScope,
  VocabularyResponse,
} from "./dictionary-contract";
import { DictionaryError, loadVocabulary } from "./dictionary-client";
import { DictionaryPopup } from "./dictionary-popup";
import { WordHighlights } from "./word-highlight";
import {
  isDictionaryAnchorVisible,
  readTextSelection,
  useTextSelection,
  type TextSelection,
} from "./use-text-selection";

const DictionaryEnabled = createContext(false);
export function useDictionaryEnabled() {
  return useContext(DictionaryEnabled);
}

export function DictionaryProvider({
  scope,
  enabled = true,
  children,
}: {
  scope: DictionaryScope;
  enabled?: boolean;
  children: ReactNode;
}) {
  return (
    <DictionarySurface scope={scope} enabled={enabled}>
      {children}
    </DictionarySurface>
  );
}

function DictionarySurface({
  scope,
  enabled,
  children,
}: {
  scope: DictionaryScope;
  enabled: boolean;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<VocabularyResponse | null>(null);
  const [blockedScope, setBlockedScope] = useState("");
  const [dataScope, setDataScope] = useState("");
  const [automatic, setAutomatic] = useState(true);
  const [revision, refresh] = useState(0);
  const [lookup, setLookup] = useState<{
    value: TextSelection;
    scopeKey: string;
  } | null>(null);
  const scopeKey = JSON.stringify(scope);
  const blocked = blockedScope === scopeKey;
  const visibleData = dataScope === scopeKey ? data : null;
  const open = useCallback(
    (value: TextSelection) => {
      setLookup({ value, scopeKey });
    },
    [scopeKey],
  );
  const selection = lookup?.scopeKey === scopeKey ? lookup.value : null;
  const { selection: candidate, clearSelection } = useTextSelection(
    root,
    enabled && !blocked,
    scopeKey,
    automatic,
    open,
  );
  const close = useCallback(() => {
    setLookup(null);
    clearSelection();
    window.getSelection()?.removeAllRanges();
  }, [clearSelection]);
  useEffect(() => {
    const surface = root.current;
    return () => {
      const range = window.getSelection();
      if (range?.anchorNode && surface?.contains(range.anchorNode))
        range.removeAllRanges();
    };
  }, [scopeKey]);
  const deny = useCallback(() => {
    setBlockedScope(scopeKey);
    setData(null);
  }, [scopeKey]);
  useEffect(() => {
    try {
      setAutomatic(localStorage.getItem("dictionary-auto") !== "off");
    } catch {
      /* Preferences can remain session-only. */
    }
  }, []);
  useEffect(() => {
    if (!enabled || blocked) return;
    const controller = new AbortController();
    void loadVocabulary(
      JSON.parse(scopeKey) as DictionaryScope,
      { limit: "50" },
      controller.signal,
    )
      .then((value) => {
        if (!controller.signal.aborted) {
          setData(value);
          setDataScope(scopeKey);
        }
      })
      .catch((error: unknown) => {
        if (
          error instanceof DictionaryError &&
          error.code === "DICTIONARY_BLOCKED_DURING_MOCK"
        )
          deny();
      });
    return () => controller.abort();
  }, [scopeKey, enabled, blocked, revision, deny]);
  return (
    <DictionaryEnabled.Provider value={enabled && !blocked}>
      <div
        ref={root}
        className="dictionary-surface"
        data-dictionary-enabled={enabled && !blocked}
        onClickCapture={(event) => {
          if (
            !enabled ||
            blocked ||
            event.detail === 0 ||
            !root.current ||
            !(event.target instanceof Element) ||
            event.target.closest("[data-dictionary-ui],input,button,a")
          )
            return;
          if (readTextSelection(root.current)) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        {enabled && !blocked && (
          <div className="dictionary-toggle" data-dictionary-ui>
            <label className="check-row">
              <input
                type="checkbox"
                checked={automatic}
                onChange={(event) => {
                  const next = event.target.checked;
                  setAutomatic(next);
                  close();
                  try {
                    localStorage.setItem(
                      "dictionary-auto",
                      next ? "on" : "off",
                    );
                  } catch {
                    /* Optional preference storage. */
                  }
                }}
              />
              Tra từ khi bấm đúp
            </label>
            <small className="muted">Bôi chữ rồi bấm Tra</small>
          </div>
        )}
        {children}
        {enabled && !blocked && !selection && candidate && (
          <SelectionLookup
            selection={candidate}
            onOpen={open}
            onClose={close}
          />
        )}
        {enabled && !blocked && (
          <WordHighlights
            root={root}
            highlights={visibleData?.highlights ?? []}
            contentKey={String(revision)}
          />
        )}
        {enabled && !blocked && selection && (
          <DictionaryPopup
            key={scopeKey + selection.term + selection.context}
            selection={selection}
            scope={selection.related ? { scope: "library" } : scope}
            collections={visibleData?.collections ?? []}
            onClose={close}
            onBlocked={deny}
            onSaved={() => refresh((value) => value + 1)}
            onRelated={(term) =>
              open({ ...selection, term, context: "", related: true })
            }
          />
        )}
      </div>
    </DictionaryEnabled.Provider>
  );
}

function SelectionLookup({
  selection,
  onOpen,
  onClose,
}: {
  selection: TextSelection;
  onOpen: (value: TextSelection) => void;
  onClose: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const element = button.current;
      if (!element) return;
      const rect = selection.range.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const right = left + (viewport?.width ?? window.innerWidth);
      const bottom = top + (viewport?.height ?? window.innerHeight);
      if (!isDictionaryAnchorVisible(selection.range)) {
        onClose();
        return;
      }
      const gap = 8;
      const near = rect.bottom + gap;
      element.style.left = `${Math.max(left + gap, Math.min(rect.left, right - element.offsetWidth - gap))}px`;
      element.style.top = `${
        near + element.offsetHeight <= bottom - gap
          ? near
          : Math.max(top + gap, rect.top - element.offsetHeight - gap)
      }px`;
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
  }, [selection, onClose]);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (
        event.key === "Enter" &&
        !event.defaultPrevented &&
        !(
          event.target instanceof Element &&
          event.target.closest(
            "button,input,select,textarea,a,[contenteditable='true']",
          )
        ) &&
        !window.getSelection()?.isCollapsed
      ) {
        event.preventDefault();
        onOpen(selection);
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose, onOpen, selection]);
  return createPortal(
    <button
      type="button"
      ref={button}
      data-dictionary-ui
      className="dictionary-lookup-trigger"
      aria-label="Tra vùng chữ đã chọn"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onOpen(selection)}
    >
      Tra
    </button>,
    document.fullscreenElement ?? document.body,
  );
}
