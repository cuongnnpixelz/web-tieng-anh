"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Button } from "@/components/reading-ui";
import {
  dictionaryKind,
  formatPartOfSpeechVi,
  normalizeConfusable,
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
  const editor = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const kind = dictionaryKind(selection.term);
  const [response, setResponse] = useState<LookupResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lookup, setLookup] = useState({ generate: true });
  const [meaning, setMeaning] = useState("");
  const [editing, setEditing] = useState(false);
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
      lookup.generate,
      kind,
    )
      .then((result) => {
        if (!active) return;
        setResponse(result);
        setMeaning((current) => current || result.entry?.meaningVi || "");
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
  }, [selection.term, selection.context, scopeKey, lookup, kind]);

  useLayoutEffect(() => {
    if (editing) editor.current?.focus();
  }, [editing]);

  useLayoutEffect(() => {
    const place = () => {
      const box = panel.current;
      if (!box) return;
      const viewport = window.visualViewport;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const topOffset = viewport?.offsetTop ?? 0;
      const mobile = window.innerWidth <= 600;
      const keyboardInset = Math.max(
        0,
        window.innerHeight - height - topOffset,
      );
      if (mobile) {
        box.style.setProperty("--dictionary-bottom", `${keyboardInset}px`);
        box.style.setProperty(
          "--dictionary-height",
          `${keyboardInset ? Math.max(0, height - 12) : height * 0.76}px`,
        );
      }
      const rect = selection.range.getBoundingClientRect();
      const anchor = rect.width || rect.height ? rect : selection.rect;
      const leftOffset = viewport?.offsetLeft ?? 0;
      if (
        scope.scope !== "library" &&
        !selection.related &&
        !(
          mobile &&
          keyboardInset > 0 &&
          box.contains(document.activeElement)
        ) &&
        !isDictionaryAnchorVisible(selection.range)
      ) {
        onClose();
        return;
      }
      if (mobile) return;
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
    if (busy || loading || (action === "save" && !meaning.trim())) return;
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
        setSaved(false);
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
  const partOfSpeechVi = entry?.partOfSpeech
    ? formatPartOfSpeechVi(entry.partOfSpeech)
    : "";
  const confusables = entry?.confusables
    ? entry.confusables.map(normalizeConfusable).filter((item) => item.term)
    : [];
  const source = response?.source;
  const sourceLabel =
    source?.part && source.testTitle
      ? `Part ${source.part} · ${source.testTitle}`
      : "";
  const basketHref =
    source?.testId && source.part
      ? `/dashboard/vocabulary?${new URLSearchParams({ sourceTest: source.testId, sourcePart: String(source.part) })}`
      : "/dashboard/vocabulary";
  const formId = `${id}-save`;
  const editorId = `${id}-meaning`;
  const highlightTerms = [entry?.term, entry?.lemma]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
    .filter(
      (value, index, all) =>
        all.findIndex((item) => item.toLowerCase() === value.toLowerCase()) ===
        index,
    )
    .sort((a, b) => b.length - a.length);
  const highlightTerm = (text: string): ReactNode[] => {
    if (!highlightTerms.length) return [text];
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])(${highlightTerms
        .map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|")})(?![\\p{L}\\p{N}])`,
      "giu",
    );
    let last = 0;
    const nodes: ReactNode[] = [];
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0;
      if (start > last) nodes.push(text.slice(last, start));
      nodes.push(
        <mark className="dictionary-example-term" key={start}>
          {match[0]}
        </mark>,
      );
      last = start + match[0].length;
    }
    if (last < text.length) nodes.push(text.slice(last));
    return nodes;
  };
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
  const requestLookup = (generate: boolean) => {
    setLoading(true);
    setError("");
    setLookup({ generate });
  };
  return createPortal(
    <div
      ref={panel}
      className="dictionary-popup"
      data-dictionary-ui
      data-testid="dictionary-popup"
      role="dialog"
      tabIndex={-1}
      aria-label="Từ điển thông minh"
      aria-modal="false"
      style={position}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <header className="section-title dictionary-heading">
        <div>
          <div className="dictionary-title-row">
            <h2 lang="en" title={selection.term}>
              {selection.term}
            </h2>
            {entry?.cefr && (
              <span className="dictionary-level" aria-label={"Cấp độ " + entry.cefr}>
                {entry.cefr}
              </span>
            )}
          </div>
          {partOfSpeechVi && (
            <p className="dictionary-pos">{partOfSpeechVi}</p>
          )}
        </div>
        <Button variant="outline" onClick={onClose} aria-label="Đóng từ điển">
          Đóng
        </Button>
      </header>
      <div className="dictionary-scroll stack">
        <div
          className="dictionary-pronunciation"
          role="group"
          aria-label="Phát âm tổng hợp của thiết bị"
        >
          {(["US", "UK"] as const).map((accent) => {
            const ipa = accent === "US" ? entry?.ipaUs : entry?.ipaUk;
            return (
              <div key={accent}>
                <Button
                  variant="outline"
                  aria-label={"Nghe " + accent}
                  onClick={() =>
                    void speakTerm(entry?.lemma || selection.term, accent).then(
                      setNotice,
                    )
                  }
                >
                  {accent}
                </Button>
                {ipa && (
                  <span className="dictionary-ipa" lang="en">
                    /{ipa}/
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {entry?.lemma &&
          entry.lemma.toLocaleLowerCase("en") !==
            selection.term.toLocaleLowerCase("en") && (
            <div className="dictionary-lemma">
              <span>Dạng gốc</span>
              {related(entry.lemma)}
            </div>
          )}
        <div className="dictionary-content stack" aria-busy={loading}>
          {loading ? (
            <p role="status">Đang tra cứu…</p>
          ) : error ? (
            <div className="stack">
              <p role="alert">{error}</p>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => requestLookup(lookup.generate)}
              >
                {lookup.generate ? "Tra lại bằng AI" : "Thử tra lại"}
              </Button>
            </div>
          ) : !entry ? (
            <div className="stack">
              <p>
                Chưa tìm thấy nghĩa. Bạn có thể tra bằng AI hoặc tự nhập nghĩa.
              </p>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => requestLookup(true)}
              >
                Tra bằng AI
              </Button>
            </div>
          ) : (
            <>
              {entry.meaningVi && (
                <div className="dictionary-meaning-group">
                  <h3 className="dictionary-meaning-label">
                    {kind === "sentence"
                      ? "Bản dịch"
                      : selection.context
                        ? "Nghĩa trong câu này"
                        : "Nghĩa tiếng Việt"}
                    {partOfSpeechVi && " · " + partOfSpeechVi}
                  </h3>
                  <section className="dictionary-meaning">
                    <p className="dictionary-definition">{entry.meaningVi}</p>
                    {entry.source === "ai" && (
                      <p className="dictionary-source">
                        AI · Nội dung có thể chưa chính xác
                      </p>
                    )}
                  </section>
                </div>
              )}
              {entry.otherMeanings.length > 0 && (
                <section className="dictionary-alternatives">
                  <h3>Nghĩa khác</h3>
                  {entry.otherMeanings.map((value, index) => (
                    <button
                      key={index}
                      type="button"
                      disabled={busy}
                      aria-pressed={meaning === value}
                      onClick={() => {
                        const restore = meaning === value;
                        setMeaning(restore ? entry.meaningVi : value);
                        setSaved(false);
                        setNotice(
                          restore
                            ? "Đã chọn lại nghĩa chính để lưu."
                            : "Đã chọn nghĩa để lưu.",
                        );
                      }}
                    >
                      {value}
                    </button>
                  ))}
                </section>
              )}
              {entry.collocations.length > 0 && (
                <section className="dictionary-detail">
                  <h3>Cụm từ</h3>
                  <ul>
                    {entry.collocations.map((item, index) => (
                      <li key={index}>
                        {related(item.term)} {item.meaningVi}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {(
                [
                  ["Đồng nghĩa", entry.synonyms],
                  ["Trái nghĩa", entry.antonyms],
                ] as const
              ).map(([label, terms]) =>
                terms.length ? (
                  <section key={label} className="dictionary-detail">
                    <h3>{label}</h3>
                    <div className="dictionary-related">
                      {terms.map(related)}
                    </div>
                  </section>
                ) : null,
              )}
              {entry.wordFamily.length > 0 && (
                <section className="dictionary-detail">
                  <h3>Họ từ</h3>
                  <ul>
                    {entry.wordFamily.map((item, index) => (
                      <li key={index}>
                        {related(item.term)}{" "}
                        {item.partOfSpeech && (
                          <small>{formatPartOfSpeechVi(item.partOfSpeech)}</small>
                        )}
                        {item.meaningVi && <p>{item.meaningVi}</p>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {confusables.length > 0 && (
                <section className="dictionary-detail dictionary-confusables">
                  <h3>Dễ nhầm với</h3>
                  <ul>
                    {confusables.map((item, index) => (
                      <li key={index}>
                        {related(item.term)}
                        {item.note && (
                          <span className="dictionary-confusable-note">
                            {" – "}
                            {item.note}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {entry.toeicTip && (
                <section className="dictionary-tip">
                  <h3>Mẹo TOEIC</h3>
                  <p>{entry.toeicTip}</p>
                </section>
              )}
              {entry.examples.length > 0 && (
                <section className="dictionary-detail dictionary-examples">
                  <h3>Ví dụ</h3>
                  <ul>
                    {entry.examples.map((item, index) => (
                      <li key={index}>
                        <p lang="en">{highlightTerm(item.en)}</p>
                        {item.vi && <p className="muted">{item.vi}</p>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
        <form
          id={formId}
          className="dictionary-save stack"
          onSubmit={(event) => {
            event.preventDefault();
            void mutate("save");
          }}
        >
          <div id={editorId} hidden={!editing}>
            <label className="field">
              Nghĩa cá nhân
              <textarea
                ref={editor}
                value={meaning}
                disabled={busy}
                onChange={(event) => {
                  setMeaning(event.target.value);
                  setSaved(false);
                  setNotice("");
                }}
                maxLength={2000}
                rows={2}
              />
            </label>
          </div>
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
                disabled={busy || loading || !newCollection.trim()}
                onClick={() => void mutate("collection")}
              >
                Tạo bộ từ
              </Button>
            </div>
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
      </div>
      <footer className="dictionary-footer">
        {sourceLabel && (
          <p className="dictionary-origin">Nguồn bài tập · {sourceLabel}</p>
        )}
        <div className="dictionary-save-actions">
          <select
            aria-label="Bộ từ"
            value={collectionId}
            disabled={busy}
            onChange={(event) => {
              setCollectionId(event.target.value);
              setSaved(false);
              setNotice("");
            }}
          >
            <option value="">Giỏ từ vựng</option>
            {collections.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            aria-controls={editorId}
            aria-expanded={editing}
            disabled={busy || loading}
            onClick={() => setEditing((current) => !current)}
          >
            Sửa
          </Button>
          <Button
            form={formId}
            type="submit"
            aria-label={collectionId ? "Thêm vào bộ từ" : "Thêm vào giỏ"}
            disabled={busy || loading || !meaning.trim()}
          >
            Thêm
          </Button>
        </div>
        {notice && <p role="status">{notice}</p>}
        {saved && (
          <Link href={basketHref} className="text-link">
            Mở giỏ từ vựng
          </Link>
        )}
      </footer>
    </div>,
    document.fullscreenElement ?? document.body,
  );
}
