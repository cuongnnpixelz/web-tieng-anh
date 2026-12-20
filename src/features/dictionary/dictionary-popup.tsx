"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Button } from "@/components/reading-ui";
import {
  dictionaryKind,
  type DictionaryKind,
  type DictionaryScope,
  type LookupResponse,
  type VocabularyCollection,
} from "./dictionary-contract";
import {
  DictionaryError,
  changeVocabulary,
  lookupTerm,
} from "./dictionary-client";
import { speakTerm } from "./pronunciation";
import {
  isDictionaryAnchorVisible,
  type TextSelection,
} from "./use-text-selection";

const tabs = ["Nghĩa", "Cụm từ", "Ví dụ", "Đồng nghĩa", "Họ từ"];
export function DictionaryPopup({
  selection,
  scope,
  collections,
  onClose,
  onSaved,
  onRelated,
  onBlocked,
}: {
  selection: TextSelection;
  scope: DictionaryScope;
  collections: VocabularyCollection[];
  onClose: () => void;
  onSaved: () => void;
  onRelated: (term: string) => void;
  onBlocked: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const [tab, setTab] = useState(0);
  const [kind, setKind] = useState<DictionaryKind>(() =>
    dictionaryKind(selection.term),
  );
  const [response, setResponse] = useState<LookupResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [generate, setGenerate] = useState(true);
  const [meaning, setMeaning] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [newCollection, setNewCollection] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(false);
  const [color, setColor] = useState("yellow");
  const [position, setPosition] = useState({ left: 12, top: 12 });
  const scopeKey = JSON.stringify(scope);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let active = true;
    void lookupTerm(
      selection.term,
      selection.context,
      scope,
      controller.signal,
      generate,
      kind,
    )
      .then((result) => {
        if (!active) return;
        setResponse(result);
        setMeaning(result.entry?.meaningVi ?? "");
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        if (
          reason instanceof DictionaryError &&
          reason.code === "DICTIONARY_BLOCKED_DURING_MOCK"
        )
          onBlocked();
        setError(
          reason instanceof DictionaryError
            ? reason.message
            : "Không kết nối được hoặc đã quá thời gian chờ. Hãy thử lại.",
        );
        setLoading(false);
      });
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
    // scopeKey captures the complete serializable authorization scope.
  }, [selection.term, selection.context, scopeKey, attempt, generate, kind]);

  useLayoutEffect(() => {
    const place = () => {
      const box = panel.current;
      if (!box) return;
      const viewport = window.visualViewport;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const topOffset = viewport?.offsetTop ?? 0;
      const rect = selection.range.getBoundingClientRect();
      const anchor = rect.width || rect.height ? rect : selection.rect;
      const leftOffset = viewport?.offsetLeft ?? 0;
      if (
        scope.scope !== "library" &&
        !selection.related &&
        !isDictionaryAnchorVisible(selection.range)
      ) {
        onClose();
        return;
      }
      const left = Math.max(
        leftOffset + 12,
        Math.min(anchor.left, width + leftOffset - box.offsetWidth - 12),
      );
      const below = anchor.bottom + 10;
      const top =
        below + box.offsetHeight < height + topOffset - 12
          ? below
          : Math.max(topOffset + 12, anchor.top - box.offsetHeight - 10);
      setPosition({ left, top });
    };
    place();
    const observer = new ResizeObserver(place);
    if (panel.current) observer.observe(panel.current);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [selection, scope.scope, onClose]);

  useEffect(() => {
    const element = panel.current;
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    let hadFocus = false;
    const trackFocus = () => {
      hadFocus = true;
    };
    element?.addEventListener("focusin", trackFocus);
    element?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !panel.current?.contains(event.target)
      )
        onClose();
    };
    document.addEventListener("keydown", escape, true);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", escape, true);
      document.removeEventListener("pointerdown", outside);
      element?.removeEventListener("focusin", trackFocus);
      if (
        hadFocus &&
        (element?.contains(document.activeElement) ||
          document.activeElement === document.body) &&
        previous?.isConnected
      )
        previous.focus({ preventScroll: true });
    };
  }, [onClose]);

  async function mutate(action: "save" | "highlight" | "collection") {
    setBusy(true);
    setNotice("");
    try {
      const result = await changeVocabulary(
        action === "save"
          ? {
              action,
              text: selection.term,
              meaningVi: meaning,
              context: selection.context,
              kind,
              scope,
              ...(collectionId ? { collectionId } : {}),
            }
          : action === "highlight"
            ? {
                action,
                text: selection.term,
                context: selection.context,
                color,
                scope,
              }
            : { action, name: newCollection, scope },
      );
      if (action === "collection") {
        setCollectionId(result.id);
        setNewCollection("");
      }
      if (action === "save") setSaved(true);
      setNotice(
        action === "save"
          ? "Đã lưu từ vào giỏ từ vựng."
          : action === "highlight"
            ? "Đã lưu tô sáng."
            : "Đã tạo bộ từ.",
      );
      onSaved();
    } catch (reason) {
      if (
        reason instanceof DictionaryError &&
        reason.code === "DICTIONARY_BLOCKED_DURING_MOCK"
      )
        onBlocked();
      setNotice(
        reason instanceof Error
          ? reason.message
          : "Chưa lưu được. Hãy thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }
  const entry = response?.entry;
  const source = response?.source;
  const destination =
    source?.testId && source.part && source.testTitle
      ? {
          label: `Thêm vào Part ${source.part} · ${source.testTitle}`,
          href: `/dashboard/vocabulary?${new URLSearchParams({ sourceTest: source.testId, sourcePart: String(source.part) })}`,
        }
      : { label: "Thêm vào giỏ từ", href: "/dashboard/vocabulary" };
  const related = (term: string) => (
    <button
      className="dictionary-term"
      type="button"
      key={term}
      onClick={() => onRelated(term)}
    >
      {term}
    </button>
  );
  const retry = () => {
    setLoading(true);
    setError("");
    setResponse(null);
    setAttempt((value) => value + 1);
  };
  return createPortal(
    <div
      ref={panel}
      className="dictionary-popup stack"
      data-dictionary-ui
      data-testid="dictionary-popup"
      role="dialog"
      tabIndex={-1}
      aria-label="Từ điển thông minh"
      aria-modal="false"
      style={position}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div className="section-title dictionary-heading">
        <div>
          <h2 lang="en">{entry?.lemma || selection.term}</h2>
          {entry?.partOfSpeech && <p className="muted">{entry.partOfSpeech}</p>}
        </div>
        <Button variant="outline" onClick={onClose} aria-label="Đóng từ điển">
          Đóng
        </Button>
      </div>
      {entry?.lemma && entry.lemma !== selection.term && (
        <p className="dictionary-selection" lang="en">
          {selection.term}
        </p>
      )}
      <div className="dictionary-modes" role="group" aria-label="Kiểu tra cứu">
        {(["word", "phrase", "sentence"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            disabled={busy}
            onClick={() => {
              if (kind === value) return;
              setResponse(null);
              setMeaning("");
              setError("");
              setNotice("");
              setSaved(false);
              setTab(0);
              setLoading(true);
              setKind(value);
            }}
          >
            {{ word: "Từ", phrase: "Cụm từ", sentence: "Câu" }[value]}
          </button>
        ))}
      </div>
      <div className="actions">
        <Button
          variant="outline"
          onClick={() => void speakTerm(selection.term, "US").then(setNotice)}
        >
          Nghe US
        </Button>
        <Button
          variant="outline"
          onClick={() => void speakTerm(selection.term, "UK").then(setNotice)}
        >
          Nghe UK
        </Button>
        <small className="muted">Giọng tổng hợp của thiết bị</small>
      </div>
      {(entry?.ipaUs || entry?.ipaUk || entry?.cefr) && (
        <p>
          {entry.ipaUs && `US /${entry.ipaUs}/ `}
          {entry.ipaUk && `UK /${entry.ipaUk}/ `}
          {entry.cefr && `· ${entry.cefr}`}
        </p>
      )}
      {entry && (
        <p className="dictionary-source">
          {entry.source === "ai"
            ? "AI · Nội dung có thể chưa chính xác"
            : "LOCAL · Dữ liệu cục bộ"}
          {response?.cacheHit && " · Đã lưu trên máy chủ"}
        </p>
      )}
      <div
        role="tablist"
        aria-label="Nội dung từ điển"
        className="dictionary-tabs"
      >
        {tabs.map((name, index) => (
          <button
            key={name}
            type="button"
            id={`${id}-tab-${index}`}
            role="tab"
            aria-selected={tab === index}
            aria-controls={`${id}-panel`}
            tabIndex={tab === index ? 0 : -1}
            onClick={() => setTab(index)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                event.preventDefault();
                const next =
                  (index +
                    (event.key === "ArrowRight" ? 1 : -1) +
                    tabs.length) %
                  tabs.length;
                setTab(next);
                document.getElementById(`${id}-tab-${next}`)?.focus();
              }
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${tab}`}
        className="dictionary-content stack"
        aria-busy={loading}
      >
        {loading ? (
          <p role="status">Đang tra cứu…</p>
        ) : error ? (
          <div role="alert" className="stack">
            <p>{error}</p>
            <Button variant="outline" onClick={retry}>
              Thử tra lại
            </Button>
          </div>
        ) : !entry ? (
          <div className="stack">
            <p>
              Chưa tìm thấy nghĩa. Bạn vẫn có thể thêm nghĩa cá nhân và lưu.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setLoading(true);
                setError("");
                setGenerate(true);
                if (generate) setAttempt((value) => value + 1);
              }}
            >
              Thử tra bằng AI
            </Button>
            <small className="muted">
              Chỉ dùng cấu hình miễn phí đã được máy chủ cho phép và còn hạn
              mức.
            </small>
          </div>
        ) : (
          <>
            {tab === 0 && (
              <>
                <p>{entry.meaningVi || "Chưa có nghĩa theo ngữ cảnh."}</p>
                {entry.otherMeanings.map((value, index) => (
                  <p key={index}>{value}</p>
                ))}
                {entry.toeicTip && <p className="notice">{entry.toeicTip}</p>}
                {entry.confusables.length > 0 && (
                  <div>
                    <h3>Dễ nhầm</h3>
                    <div className="actions">
                      {entry.confusables.map(related)}
                    </div>
                  </div>
                )}
              </>
            )}
            {tab === 1 &&
              (entry.collocations.length ? (
                entry.collocations.map((item, index) => (
                  <div key={index}>
                    {related(item.term)}
                    <p>{item.meaningVi}</p>
                  </div>
                ))
              ) : (
                <p>Chưa có cụm từ.</p>
              ))}
            {tab === 2 &&
              (entry.examples.length ? (
                entry.examples.map((item, index) => (
                  <div key={index}>
                    <p lang="en">{item.en}</p>
                    <p className="muted">{item.vi}</p>
                  </div>
                ))
              ) : (
                <p>Chưa có ví dụ.</p>
              ))}
            {tab === 3 && (
              <>
                <h3>Đồng nghĩa</h3>
                <div className="actions">
                  {entry.synonyms.length ? (
                    entry.synonyms.map(related)
                  ) : (
                    <p>Chưa có dữ liệu.</p>
                  )}
                </div>
                <h3>Trái nghĩa</h3>
                <div className="actions">
                  {entry.antonyms.length ? (
                    entry.antonyms.map(related)
                  ) : (
                    <p>Chưa có dữ liệu.</p>
                  )}
                </div>
              </>
            )}
            {tab === 4 &&
              (entry.wordFamily.length ? (
                entry.wordFamily.map((item, index) => (
                  <div key={index}>
                    {related(item.term)} <small>{item.partOfSpeech}</small>
                    <p>{item.meaningVi}</p>
                  </div>
                ))
              ) : (
                <p>Chưa có họ từ.</p>
              ))}
          </>
        )}
      </div>
      <form
        className="dictionary-save stack"
        onSubmit={(event) => {
          event.preventDefault();
          void mutate("save");
        }}
      >
        <div className="actions dictionary-save-actions">
          <Button type="submit" disabled={busy || loading}>
            {destination.label}
          </Button>
          {saved && (
            <Link href={destination.href} className="text-link">
              Mở giỏ từ vựng
            </Link>
          )}
        </div>
        <details>
          <summary>Nghĩa cá nhân và bộ từ</summary>
          <label className="field">
            Nghĩa cá nhân
            <textarea
              aria-label="Nghĩa cá nhân"
              value={meaning}
              onChange={(event) => setMeaning(event.target.value)}
              maxLength={2000}
              rows={2}
            />
          </label>
          <label className="field">
            Bộ từ
            <select
              aria-label="Bộ từ"
              value={collectionId}
              onChange={(event) => setCollectionId(event.target.value)}
            >
              <option value="">Tất cả từ đã lưu</option>
              {collections.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <details>
            <summary>Bộ từ mới</summary>
            <div className="dictionary-inline">
              <input
                aria-label="Tên bộ từ mới"
                maxLength={80}
                value={newCollection}
                onChange={(event) => setNewCollection(event.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                disabled={busy || !newCollection.trim()}
                onClick={() => void mutate("collection")}
              >
                Tạo bộ từ
              </Button>
            </div>
          </details>
        </details>
        {scope.scope !== "library" && (
          <div className="dictionary-inline">
            <label>
              Màu tô sáng
              <select
                aria-label="Màu tô sáng"
                value={color}
                onChange={(event) => setColor(event.target.value)}
              >
                <option value="yellow">Vàng</option>
                <option value="green">Xanh lá</option>
                <option value="blue">Xanh dương</option>
                <option value="pink">Hồng</option>
              </select>
            </label>
            <Button
              type="button"
              variant="outline"
              disabled={busy || loading || Boolean(error)}
              onClick={() => void mutate("highlight")}
            >
              Tô sáng
            </Button>
          </div>
        )}
      </form>
      {notice && <p role="status">{notice}</p>}
    </div>,
    document.fullscreenElement ?? document.body,
  );
}
