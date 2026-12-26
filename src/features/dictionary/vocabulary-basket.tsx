"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/reading-ui";
import {
  changeVocabulary,
  DictionaryError,
  loadVocabulary,
} from "./dictionary-client";
import {
  classifySrsBucket,
  dictionaryKind,
  matchesSrsBucket,
  srsBucketLabels,
  vocabularySourceHref,
  type DictionaryScope,
  type SrsBucket,
  type VocabularyAction,
  type VocabularyItem,
  type VocabularyResponse,
} from "./dictionary-contract";
import { speakTerm } from "./pronunciation";
import { DictionaryPopup } from "./dictionary-popup";
import type { TextSelection } from "./use-text-selection";

const library: DictionaryScope = { scope: "library" };
export function VocabularyBasket({
  initialTest = "",
  initialPart = "",
}: {
  initialTest?: string;
  initialPart?: string;
}) {
  const [data, setData] = useState<VocabularyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [revision, refresh] = useState(0);
  const [query, setQuery] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [due, setDue] = useState(false);
  const [test, setTest] = useState(initialTest);
  const [part, setPart] = useState(initialPart);
  const [text, setText] = useState("");
  const [meaning, setMeaning] = useState("");
  const [collectionName, setCollectionName] = useState("");
  const [cards, setCards] = useState(false);
  const [srsBucket, setSrsBucket] = useState<SrsBucket>("all");
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [cursor, setCursor] = useState("");

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("toeic.flashcard.state");
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        cards?: boolean;
        srsBucket?: SrsBucket;
        reviewed?: string[];
      };
      if (typeof parsed.cards === "boolean") setCards(parsed.cards);
      if (
        parsed.srsBucket &&
        ["all", "due", "new", "mastered"].includes(parsed.srsBucket)
      ) {
        setSrsBucket(parsed.srsBucket);
      }
      if (Array.isArray(parsed.reviewed)) {
        setReviewed(parsed.reviewed.filter((v): v is string => typeof v === "string"));
      }
    } catch {
      // Ignore storage errors in private browsing.
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        "toeic.flashcard.state",
        JSON.stringify({ cards, srsBucket, reviewed }),
      );
    } catch {
      // Ignore storage errors.
    }
  }, [cards, srsBucket, reviewed]);
  const generation = useRef(0);
  const lookupInput = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<TextSelection | null>(null);
  const closeLookup = useCallback(() => {
    setSelection(null);
    lookupInput.current?.focus({ preventScroll: true });
  }, []);
  const blockLookup = useCallback(() => {
    setSelection(null);
    setData(null);
    setError("Từ điển tạm khóa trong khi có phiên thi thử đang làm.");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const current = ++generation.current;
    const timer = setTimeout(
      () => {
        const filters = {
          q: query,
          collectionId,
          due: String(due),
          sourceGroups: "true",
          sourceTest: test,
          sourcePart: part,
          limit: "50",
          ...(cursor ? { cursor } : {}),
        };
        void loadVocabulary(library, filters, controller.signal)
          .then((value) => {
            if (generation.current !== current) return;
            setData(value);
            setLoading(false);
            setError("");
          })
          .catch((reason: unknown) => {
            if (controller.signal.aborted || generation.current !== current)
              return;
            // Never keep cached vocabulary visible after a fresh mock denial.
            if (
              reason instanceof DictionaryError &&
              reason.code === "DICTIONARY_BLOCKED_DURING_MOCK"
            )
              setData(null);
            setError(
              reason instanceof Error
                ? reason.message
                : "Chưa tải được giỏ từ vựng.",
            );
            setLoading(false);
          });
      },
      query ? 280 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, collectionId, due, revision, cursor, test, part]);

  const mutate = useCallback(async (action: VocabularyAction) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setNotice("");
    try {
      await changeVocabulary(action);
      refresh((value) => value + 1);
      setNotice("Đã lưu thay đổi.");
      return true;
    } catch (reason) {
      if (
        reason instanceof DictionaryError &&
        reason.code === "DICTIONARY_BLOCKED_DURING_MOCK"
      )
        setData(null);
      setNotice(
        reason instanceof Error
          ? reason.message
          : "Chưa lưu được. Hãy thử lại.",
      );
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const rawItems = useMemo(() => data?.items ?? [], [data]);
  const srsCounts = useMemo(() => {
    const now = Date.now();
    return {
      all: rawItems.length,
      due: rawItems.filter((item) => matchesSrsBucket(item, "due", now)).length,
      new: rawItems.filter((item) => matchesSrsBucket(item, "new", now)).length,
      mastered: rawItems.filter((item) => matchesSrsBucket(item, "mastered", now)).length,
    };
  }, [rawItems]);
  const items = useMemo(() => {
    const now = Date.now();
    return rawItems.filter((item) => matchesSrsBucket(item, srsBucket, now));
  }, [rawItems, srsBucket]);
  const card = items.find((item) => !reviewed.includes(item.id));
  const cardSourceHref = card ? vocabularySourceHref(card) : null;
  const cardSrsStatus = card ? classifySrsBucket(card) : null;
  const sourceGroups = data?.sourceGroups;
  const currentTest = sourceGroups?.tests.find((group) => group.id === test);
  const chooseSource = (nextTest: string, nextPart = "") => {
    setLoading(true);
    setTest(nextTest);
    setPart(nextPart);
    setCursor("");
    setReviewed([]);
    setFlipped(false);
  };

  return (
    <section
      className="card stack vocabulary-basket"
      aria-label="Giỏ từ vựng thông minh"
      data-dictionary-ui
      data-testid="vocabulary-basket"
    >
      <div className="section-title">
        <div>
          <h2>Giỏ từ vựng thông minh</h2>
          <p className="muted">
            Lưu từ và cụm từ, thêm nghĩa riêng và ôn theo lịch.
          </p>
        </div>
        <Button
          variant="outline"
          aria-pressed={cards}
          onClick={() => {
            setCards(!cards);
            setFlipped(false);
            setReviewed([]);
          }}
        >
          {cards ? "Xem danh sách" : "Học flashcard"}
        </Button>
      </div>
      <form
        className="stack"
        aria-label="Thêm từ tùy ý"
        onSubmit={async (event) => {
          event.preventDefault();
          if (
            await mutate({
              action: "save",
              text,
              meaningVi: meaning,
              kind: dictionaryKind(text),
              scope: library,
              ...(collectionId ? { collectionId } : {}),
            })
          ) {
            setText("");
            setMeaning("");
          }
        }}
      >
        <div className="vocabulary-filters">
          <label>
            Từ / cụm từ / câu
            <input
              ref={lookupInput}
              aria-label="Từ / cụm từ / câu"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={2000}
              required
            />
          </label>
          <label>
            Nghĩa của bạn
            <input
              aria-label="Nghĩa của bạn"
              value={meaning}
              onChange={(event) => setMeaning(event.target.value)}
              maxLength={2000}
            />
          </label>
          <div className="actions">
            <Button
              type="button"
              variant="outline"
              disabled={busy || !text.trim()}
              onClick={() => {
                const input = lookupInput.current;
                if (!input) return;
                const range = document.createRange();
                range.selectNode(input);
                const rect = input.getBoundingClientRect();
                setSelection({
                  term: text.trim(),
                  context: "",
                  range,
                  rect: {
                    left: rect.left,
                    top: rect.top,
                    bottom: rect.bottom,
                    right: rect.right,
                  },
                });
              }}
            >
              Tra cứu
            </Button>
            <Button type="submit" disabled={busy || !text.trim()}>
              Thêm vào giỏ
            </Button>
          </div>
        </div>
      </form>
      <form
        className="dictionary-inline"
        aria-label="Tạo bộ từ"
        onSubmit={async (event) => {
          event.preventDefault();
          if (
            await mutate({
              action: "collection",
              name: collectionName,
              scope: library,
            })
          )
            setCollectionName("");
        }}
      >
        <label>
          Tên bộ từ mới
          <input
            aria-label="Tên bộ từ mới"
            required
            maxLength={80}
            value={collectionName}
            onChange={(event) => setCollectionName(event.target.value)}
          />
        </label>
        <Button
          type="submit"
          variant="outline"
          disabled={busy || !collectionName.trim()}
        >
          Tạo bộ từ
        </Button>
      </form>
      {!!data?.collections.length && (
        <div className="vocabulary-collections" aria-label="Quản lý bộ từ">
          {data.collections.map((collection) => (
            <details className="vocabulary-collection" key={collection.id}>
              <summary>{collection.name}</summary>
              <form
                className="stack"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const name = String(
                    new FormData(event.currentTarget).get("name") ?? "",
                  );
                  await mutate({
                    action: "collection",
                    id: collection.id,
                    name,
                    scope: library,
                  });
                }}
              >
                <label>
                  Đổi tên bộ từ
                  <input
                    aria-label={`Đổi tên bộ từ ${collection.name}`}
                    name="name"
                    defaultValue={collection.name}
                    required
                    maxLength={80}
                  />
                </label>
                <div className="actions">
                  <Button type="submit" variant="outline" disabled={busy}>
                    Đổi tên
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void mutate({
                        action: "collection",
                        id: collection.id,
                        name: collection.name,
                        remove: true,
                        scope: library,
                      })
                    }
                  >
                    Xóa bộ từ
                  </Button>
                </div>
                <small className="muted">
                  Xóa bộ từ vẫn giữ các từ đã lưu.
                </small>
              </form>
            </details>
          ))}
        </div>
      )}
      <nav
        className="vocabulary-source"
        aria-label="Điều hướng giỏ từ theo đề và Part"
      >
        <label className="field">
          Đề nguồn
          <select
            aria-label="Đề nguồn"
            value={test}
            onChange={(event) => chooseSource(event.target.value)}
          >
            <option value="">Tất cả từ</option>
            {test && test !== "unclassified" && !currentTest && (
              <option value={test}>Đề từ liên kết</option>
            )}
            {sourceGroups?.tests.map((group) => (
              <option key={group.id} value={group.id}>
                {group.title} ({group.total})
              </option>
            ))}
            {(sourceGroups || test === "unclassified") && (
              <option value="unclassified">
                Không rõ nguồn ({sourceGroups?.unclassified ?? 0})
              </option>
            )}
          </select>
        </label>
        {currentTest && (
          <div
            className="dictionary-modes"
            role="group"
            aria-label="Part nguồn"
          >
            <button
              type="button"
              aria-pressed={!part}
              onClick={() => {
                if (part) chooseSource(test);
              }}
            >
              Tất cả Part ({currentTest.total})
            </button>
            {currentTest.parts.map((group) => (
              <button
                key={group.part}
                type="button"
                aria-pressed={part === String(group.part)}
                onClick={() => {
                  const next = String(group.part);
                  if (part !== next) chooseSource(test, next);
                }}
              >
                Part {group.part} ({group.total})
              </button>
            ))}
          </div>
        )}
      </nav>
      <div className="vocabulary-filters" aria-label="Lọc từ vựng">
        <label>
          Tìm từ
          <input
            aria-label="Tìm từ"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor("");
              setReviewed([]);
            }}
          />
        </label>
        <label>
          Bộ từ
          <select
            aria-label="Lọc bộ từ"
            value={collectionId}
            onChange={(event) => {
              setCollectionId(event.target.value);
              setCursor("");
              setReviewed([]);
            }}
          >
            <option value="">Tất cả bộ từ</option>
            {data?.collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.name}
              </option>
            ))}
          </select>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={due}
            onChange={(event) => {
              setDue(event.target.checked);
              setCursor("");
              setReviewed([]);
            }}
          />
          Chỉ từ đến hạn
        </label>
      </div>
      {loading && <p role="status">Đang tải giỏ từ vựng…</p>}
      {error && (
        <div role="alert" className="notice error">
          <p>{error}</p>
          <Button
            variant="outline"
            onClick={() => {
              setLoading(true);
              refresh((value) => value + 1);
            }}
          >
            Tải lại giỏ từ
          </Button>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {data && !error && !loading && (
        <>
          <p className="muted">
            {data.total} từ đã lưu · Hiển thị {items.length} từ
            {data.nextCursor ? " trên trang này" : ""}
          </p>
          <div
            className="srs-bucket-pills"
            role="group"
            aria-label="Phân nhóm ôn tập SRS"
          >
            {(["all", "due", "new", "mastered"] as const).map((bucket) => (
              <button
                key={bucket}
                type="button"
                className="srs-bucket-pill"
                aria-pressed={srsBucket === bucket}
                onClick={() => {
                  setSrsBucket(bucket);
                  setReviewed([]);
                  setFlipped(false);
                }}
              >
                {srsBucketLabels[bucket]} ({srsCounts[bucket]})
              </button>
            ))}
          </div>
          {cards ? (
            <div
              className="vocabulary-flashcard"
              data-testid="vocabulary-flashcard"
            >
              {card ? (
                <>
                  <div className="flashcard-meta-row">
                    <p className="eyebrow">
                      {reviewed.length + 1} / {items.length}
                    </p>
                    {cardSrsStatus && (
                      <span
                        className="flashcard-srs-badge"
                        data-srs={cardSrsStatus}
                      >
                        {srsBucketLabels[cardSrsStatus]}
                        {card.intervalDays > 0
                          ? ` · ${card.intervalDays} ngày`
                          : ""}
                      </span>
                    )}
                  </div>
                  <h3 lang="en">{card.term}</h3>
                  {flipped && (
                    <div className="stack" data-testid="flashcard-back">
                      <p>{card.meaningVi || "Chưa có nghĩa cá nhân."}</p>
                      {card.note && <p className="muted">{card.note}</p>}
                      {cardSourceHref && (
                        <div>
                          <a
                            className="text-link flashcard-source-link"
                            href={cardSourceHref}
                          >
                            Xem câu gốc →
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="actions">
                    <Button
                      variant="outline"
                      aria-expanded={flipped}
                      onClick={() => setFlipped(!flipped)}
                    >
                      {flipped ? "Ẩn nghĩa" : "Lật thẻ"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        void speakTerm(card.term, "US").then(setNotice)
                      }
                    >
                      Nghe US
                    </Button>
                  </div>
                  {flipped && (
                    <div className="actions" aria-label="Đánh giá ghi nhớ">
                      {["Quên", "Khó", "Tốt", "Dễ"].map((label, grade) => (
                        <Button
                          variant="outline"
                          key={label}
                          disabled={busy}
                          onClick={async () => {
                            if (
                              await mutate({
                                action: "review",
                                id: card.id,
                                grade: grade as 0 | 1 | 2 | 3,
                                revision: card.revision,
                                scope: library,
                              })
                            ) {
                              setReviewed((value) => [...value, card.id]);
                              setFlipped(false);
                            }
                          }}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <h3>Đã ôn xong danh sách này</h3>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setReviewed([]);
                      setFlipped(false);
                    }}
                  >
                    Ôn lại danh sách
                  </Button>
                </>
              )}
            </div>
          ) : (
            <div className="vocabulary-list">
              {items.map((item) => (
                <VocabularyCard
                  key={item.id + ":" + item.revision}
                  item={item}
                  collections={data.collections}
                  mutate={mutate}
                  busy={busy}
                />
              ))}
            </div>
          )}
          {!items.length && (
            <p>
              Chưa có từ phù hợp. Thêm từ ở trên hoặc chọn văn bản khi luyện
              tập.
            </p>
          )}
          <div className="actions">
            {cursor && (
              <Button variant="outline" onClick={() => setCursor("")}>
                Trang đầu
              </Button>
            )}
            {data.nextCursor && (
              <Button
                variant="outline"
                onClick={() => {
                  setCursor(data.nextCursor!);
                  setReviewed([]);
                }}
              >
                Trang từ tiếp theo
              </Button>
            )}
          </div>
          {!!data.highlights.length && (
            <details>
              <summary>Tô sáng đã lưu ({data.highlights.length})</summary>
              <div className="stack">
                {data.highlights.map((highlight) => (
                  <div className="section-title" key={highlight.id}>
                    <span>
                      {highlight.term} ·{" "}
                      {(
                        {
                          yellow: "Vàng",
                          green: "Xanh lá",
                          blue: "Xanh dương",
                          pink: "Hồng",
                        } as Record<string, string>
                      )[highlight.color] ?? highlight.color}
                    </span>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void mutate({
                          action: "remove-highlight",
                          id: highlight.id,
                          scope: library,
                        })
                      }
                    >
                      Xóa tô sáng
                    </Button>
                  </div>
                ))}
              </div>
            </details>
          )}
        </>
      )}
      <p className="muted">
        Sổ từ vựng từ lời giải được giữ ở phía dưới. Lịch ôn của giỏ thông minh
        được tính riêng cho từng từ.
      </p>
      {selection && (
        <DictionaryPopup
          key={selection.term}
          selection={selection}
          scope={library}
          collections={data?.collections ?? []}
          onClose={closeLookup}
          onBlocked={blockLookup}
          onSaved={() => refresh((value) => value + 1)}
          onRelated={(term) =>
            setSelection({ ...selection, term, context: "", related: true })
          }
        />
      )}
    </section>
  );
}

function VocabularyCard({
  item,
  collections,
  mutate,
  busy,
}: {
  item: VocabularyItem;
  collections: VocabularyResponse["collections"];
  mutate: (action: VocabularyAction) => Promise<boolean>;
  busy: boolean;
}) {
  const [meaning, setMeaning] = useState(item.meaningVi);
  const [note, setNote] = useState(item.note);
  const [collectionId, setCollectionId] = useState("");
  return (
    <article
      className="card stack vocabulary-item"
      data-testid="vocabulary-item"
      data-word-id={item.id}
    >
      <div>
        <h3 lang="en">{item.term}</h3>
        <p className="muted">
          {item.partOfSpeech}
          {item.entry && ` · ${item.entry.source === "ai" ? "AI" : "LOCAL"}`}
          {item.legacy && " · Sổ từ cũ"}
        </p>
      </div>
      <p>{item.meaningVi || "Chưa có nghĩa cá nhân."}</p>
      {item.note && <p className="muted">{item.note}</p>}
      <p className="muted">
        Lần ôn tiếp: {new Date(item.dueAt).toLocaleDateString("vi-VN")} · Khoảng
        cách {item.intervalDays} ngày
      </p>
      {item.source?.scope.id && (
        <a
          className="text-link"
          href={
            (item.source.scope.scope === "result"
              ? "/results/" + item.source.scope.id + "/review"
              : "/exam/" + item.source.scope.id) +
            "?position=" +
            (item.source.scope.position ?? 1)
          }
        >
          Về nguồn đã lưu
        </a>
      )}
      <div className="vocabulary-collections">
        {collections
          .filter((collection) => item.collectionIds.includes(collection.id))
          .map((collection) => (
            <span className="vocabulary-collection" key={collection.id}>
              {collection.name}
              <Button
                variant="outline"
                disabled={busy}
                aria-label={`Bỏ ${item.term} khỏi ${collection.name}`}
                onClick={() =>
                  void mutate({
                    action: "membership",
                    id: item.id,
                    collectionId: collection.id,
                    remove: true,
                    scope: library,
                  })
                }
              >
                Bỏ
              </Button>
            </span>
          ))}
      </div>
      <details>
        <summary>Sửa từ {item.term}</summary>
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            await mutate({
              action: "update",
              id: item.id,
              meaningVi: meaning,
              note,
              revision: item.revision,
              scope: library,
            });
          }}
        >
          <label className="field">
            Nghĩa cá nhân
            <textarea
              aria-label={`Nghĩa cá nhân: ${item.term}`}
              value={meaning}
              onChange={(event) => setMeaning(event.target.value)}
              maxLength={2000}
            />
          </label>
          <label className="field">
            Ghi chú
            <textarea
              aria-label={`Ghi chú: ${item.term}`}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={2000}
            />
          </label>
          <Button type="submit" disabled={busy}>
            Lưu chỉnh sửa
          </Button>
        </form>
      </details>
      {!!collections.length && (
        <div className="dictionary-inline">
          <label>
            Thêm vào bộ
            <select
              aria-label={`Bộ từ cho ${item.term}`}
              value={collectionId}
              onChange={(event) => setCollectionId(event.target.value)}
            >
              <option value="">Chọn bộ từ</option>
              {collections.map((collection) => (
                <option value={collection.id} key={collection.id}>
                  {collection.name}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="outline"
            disabled={busy || !collectionId}
            onClick={() =>
              void mutate({
                action: "membership",
                id: item.id,
                collectionId,
                scope: library,
              })
            }
          >
            Thêm vào bộ
          </Button>
        </div>
      )}
      <div className="actions">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            void mutate({
              action: "update",
              id: item.id,
              studied: !item.studied,
              revision: item.revision,
              scope: library,
            })
          }
        >
          {item.studied ? "Đánh dấu chưa học" : "Đánh dấu đã học"}
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            void mutate({ action: "remove", id: item.id, scope: library })
          }
        >
          Bỏ lưu từ
        </Button>
      </div>
    </article>
  );
}
