"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  DictionaryScope,
  VocabularyResponse,
} from "./dictionary-contract";
import { DictionaryError, loadVocabulary } from "./dictionary-client";
import { DictionaryPopup } from "./dictionary-popup";
import { WordHighlights } from "./word-highlight";
import { readTextSelection, useTextSelection } from "./use-text-selection";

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
  const scopeKey = JSON.stringify(scope);
  const blocked = blockedScope === scopeKey;
  const visibleData = dataScope === scopeKey ? data : null;
  const { selection, setSelection, clearSelection } = useTextSelection(
    root,
    enabled && automatic && !blocked,
    scopeKey,
  );
  const close = useCallback(() => {
    clearSelection();
    window.getSelection()?.removeAllRanges();
  }, [clearSelection]);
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
    <DictionaryEnabled.Provider value={enabled && automatic && !blocked}>
      <div
        ref={root}
        className="dictionary-surface"
        data-dictionary-enabled={enabled && automatic && !blocked}
        onClickCapture={(event) => {
          if (
            !enabled ||
            !automatic ||
            blocked ||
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
              Tra từ tự động
            </label>
            <small className="muted">
              Chọn từ, cụm từ hoặc câu để tra nghĩa
            </small>
          </div>
        )}
        {children}
        {enabled && !blocked && (
          <WordHighlights
            root={root}
            terms={visibleData?.items.map((item) => item.term) ?? []}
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
              setSelection({ ...selection, term, context: "", related: true })
            }
          />
        )}
      </div>
    </DictionaryEnabled.Provider>
  );
}
