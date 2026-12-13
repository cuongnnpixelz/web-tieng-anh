"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/reading-ui";
import { readingNumber } from "@/features/reading/question-number";
import {
  ActiveQuestion,
  StructuredContent,
} from "@/features/reading/structured-content";
import type { Block, ContentPackage, Part } from "./content-contract";

export const newPackage = (): ContentPackage => ({
  schemaVersion: 1,
  collection: { slug: "", title: "" },
  test: {
    slug: "",
    title: "",
    kind: "practice_set",
    accessTier: "account",
    isDemo: false,
  },
  groups: [],
  passages: [],
  questions: [],
  media: [],
  miniPresets: [],
});
const kinds = [
  "text",
  "email",
  "letter",
  "memo",
  "chat",
  "receipt",
  "webpage",
  "notice",
  "advertisement",
  "article",
  "schedule",
  "form",
] as const;
const identifier = (prefix: string) =>
  prefix + "-" + crypto.randomUUID().slice(0, 12);
const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
type Change = (draft: ContentPackage) => void;
type Asset = {
  uploadId: string;
  sha256: string;
  contentType?: string;
  referenceCount?: number;
};
function Field({
  name,
  value,
  write,
  multi = false,
}: {
  name: string;
  value: string;
  write: (s: string) => void;
  multi?: boolean;
}) {
  return (
    <label className="field">
      {name}
      {multi ? (
        <textarea
          rows={3}
          value={value}
          onChange={(e) => write(e.currentTarget.value)}
        />
      ) : (
        <input value={value} onChange={(e) => write(e.currentTarget.value)} />
      )}
    </label>
  );
}
function Controls({ children }: { children: ReactNode }) {
  return <div className="actions">{children}</div>;
}

export function ContentEditor({
  value,
  change,
  assets,
  onSave,
  busy,
  initialQuestion,
  fixedTarget = false,
}: {
  value: ContentPackage;
  change: (f: Change) => void;
  assets: Asset[];
  onSave: () => void;
  busy: boolean;
  initialQuestion?: number;
  fixedTarget?: boolean;
}) {
  const [part, setPart] = useState<Part>(
    () => value.questions.find((q) => q.ordinal === initialQuestion)?.part ?? 5,
  );
  const [questionId, setQuestion] = useState("");
  const [groupId, setGroup] = useState("");
  const [passageId, setPassage] = useState("");
  const [preview, setPreview] = useState<"exam" | "review" | null>(null);
  const [message, setMessage] = useState("");
  const desired = value.questions.find((q) => q.ordinal === initialQuestion);
  const q =
    value.questions.find((q) => q.id === questionId) ??
    (questionId === "" ? desired : undefined) ??
    value.questions.find(
      (q) => q.part === part && (!groupId || q.groupId === groupId),
    );
  const group =
    value.groups.find((g) => g.id === groupId) ??
    value.groups.find((g) => g.id === q?.groupId) ??
    value.groups.find((g) => g.part === part);
  const p =
    value.passages.find((p) => p.id === passageId && p.groupId === group?.id) ??
    value.passages.find((p) => p.groupId === group?.id);
  const qi = value.questions.findIndex((x) => x.id === q?.id),
    pi = value.passages.findIndex((x) => x.id === p?.id);
  const writeQ = (edit: (row: ContentPackage["questions"][number]) => void) =>
    change((d) => edit(d.questions[qi]));
  const writeP = (edit: (row: ContentPackage["passages"][number]) => void) =>
    change((d) => edit(d.passages[pi]));
  function addQuestion() {
    if (value.questions.length >= 100) {
      setMessage("Một đề hỗ trợ tối đa 100 câu.");
      return;
    }
    const id = identifier("q");
    const groupKey = part === 5 ? undefined : group?.id;
    if (part !== 5 && !groupKey) {
      setMessage("Hãy tạo hoặc chọn một nhóm.");
      return;
    }
    change((d) => {
      d.questions.push({
        id,
        part,
        ordinal: d.questions.length + 1,
        prompt: "",
        ...(groupKey ? { groupId: groupKey } : {}),
        correctOption: 1,
        options: [1, 2, 3, 4].map((ordinal) => ({ ordinal, body: "" })),
      });
    });
    setQuestion(id);
    setMessage("");
  }
  function addGroup() {
    if (part === 5) return;
    const id = identifier("nhom");
    change((d) =>
      d.groups.push({
        id,
        part,
        order: d.groups.filter((g) => g.part === part).length + 1,
      }),
    );
    setGroup(id);
    setQuestion(id);
    setPassage("");
  }
  function addPassage() {
    if (!group) return;
    const order =
      value.passages.filter((p) => p.groupId === group.id).length + 1;
    if (order > (group.part === 6 ? 1 : 3)) {
      setMessage("Nhóm đã đủ số đoạn văn cho Part này.");
      return;
    }
    const id = identifier("doan");
    change((d) =>
      d.passages.push({
        id,
        groupId: group.id,
        kind: "text",
        order,
        title: "",
        blocks: [],
      }),
    );
    setPassage(id);
  }
  function updateBlock(index: number, block: Block) {
    writeP((row) => {
      row.blocks[index] = block;
    });
  }
  function evidence(
    block: Extract<Block, { kind: "text" }>,
    el: HTMLTextAreaElement,
  ) {
    if (
      !q ||
      !p ||
      q.groupId !== p.groupId ||
      el.selectionStart === el.selectionEnd
    ) {
      setMessage("Chọn câu trong cùng nhóm rồi bôi đen văn bản.");
      return;
    }
    const start = Array.from(
      block.text.slice(0, el.selectionStart).normalize("NFC"),
    ).length;
    const end = Array.from(
      block.text.slice(0, el.selectionEnd).normalize("NFC"),
    ).length;
    if (end <= start) return;
    writeQ((row) => {
      const ref = {
        passageId: p.id,
        blockId: block.id,
        start,
        end,
        confirmed: true,
      };
      if (
        !row.evidence?.some(
          (r) =>
            r.passageId === ref.passageId &&
            r.blockId === ref.blockId &&
            r.start === start &&
            r.end === end,
        )
      )
        (row.evidence ??= []).push(ref);
    });
    setMessage("Đã thêm dẫn chứng.");
  }
  return (
    <section className="card stack" aria-label="Soạn đề">
      <div className="section-title">
        <h2>Soạn đề Reading</h2>
        <span>{value.questions.length} câu</span>
      </div>
      <div className="learning-filters">
        <Field
          name="Tên đề"
          value={value.test.title}
          write={(title) =>
            change((d) => {
              d.test.title = title;
              if (!d.version && !fixedTarget) d.test.slug = slugify(title);
            })
          }
        />
        <Field
          name="Mã đề"
          value={value.test.slug ?? ""}
          write={(slug) =>
            change((d) => {
              d.test.slug = slugify(slug);
            })
          }
        />
        <Field
          name="Tên bộ đề"
          value={value.collection?.title ?? ""}
          write={(title) =>
            change((d) => {
              d.collection = {
                ...d.collection,
                slug: d.version ? (d.collection?.slug ?? "") : slugify(title),
                title,
              };
            })
          }
        />
        <Field
          name="Mã bộ đề"
          value={value.collection?.slug ?? ""}
          write={(slug) =>
            change((d) => {
              d.collection = {
                ...d.collection,
                slug: slugify(slug),
                title: d.collection?.title ?? "",
              };
            })
          }
        />
        <label className="field">
          Năm đề thi
          <input
            type="number"
            min={1900}
            max={9999}
            step={1}
            placeholder="Ví dụ: 2024"
            value={value.test.examYear ?? ""}
            onChange={(e) => {
              const year = e.currentTarget.value;
              change((d) => {
                if (year === "") delete d.test.examYear;
                else d.test.examYear = Number(year);
              });
            }}
          />
        </label>
        <label className="field">
          Chế độ
          <select
            value={value.test.kind}
            onChange={(e) => {
              const kind = e.currentTarget
                .value as ContentPackage["test"]["kind"];
              change((d) => {
                d.test.kind = kind;
                if (kind === "full_reading") d.test.durationMinutes = 75;
                else delete d.test.durationMinutes;
              });
            }}
          >
            <option value="practice_set">Practice</option>
            <option value="full_reading">Full Reading · 75 phút</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={value.test.isDemo}
            onChange={(e) => {
              const checked = e.currentTarget.checked;
              change((d) => {
                d.test.isDemo = checked;
              });
            }}
          />{" "}
          DEMO
        </label>
      </div>
      <Controls>
        {([5, 6, 7] as const).map((i) => (
          <Button
            variant="outline"
            aria-pressed={part === i}
            key={i}
            onClick={() => {
              setPart(i);
              setQuestion("part" + i);
              setGroup("");
              setPassage("");
            }}
          >
            Part {i}
          </Button>
        ))}
      </Controls>
      {part !== 5 && (
        <Controls>
          <label>
            Nhóm{" "}
            <select
              value={group?.id ?? ""}
              onChange={(e) => {
                const id = e.currentTarget.value;
                setGroup(id);
                setQuestion(
                  value.questions.find((q) => q.groupId === id)?.id ?? id,
                );
                setPassage("");
              }}
            >
              <option value="">Chọn nhóm</option>
              {value.groups
                .filter((g) => g.part === part)
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    Nhóm {g.order}
                  </option>
                ))}
            </select>
          </label>
          <Button variant="outline" onClick={addGroup}>
            Thêm nhóm
          </Button>
          <Button
            variant="outline"
            disabled={!group || group.order === 1}
            onClick={() =>
              change((d) => {
                const current = d.groups.find((g) => g.id === group?.id);
                const previous = d.groups.find(
                  (g) =>
                    g.part === part && g.order === (current?.order ?? 0) - 1,
                );
                if (current && previous) {
                  current.order--;
                  previous.order++;
                }
              })
            }
          >
            Đưa nhóm lên
          </Button>
          <Button
            variant="outline"
            disabled={!group}
            onClick={() => {
              if (
                !group ||
                !window.confirm(
                  "Bỏ nhóm, đoạn văn và các câu thuộc nhóm khỏi bản nháp?",
                )
              )
                return;
              change((d) => {
                const removed = new Set(
                  d.questions
                    .filter((row) => row.groupId === group.id)
                    .map((row) => row.id),
                );
                d.groups = d.groups.filter((g) => g.id !== group.id);
                d.groups
                  .filter((g) => g.part === part && g.order > group.order)
                  .forEach((g) => g.order--);
                d.questions = d.questions.filter((row) => !removed.has(row.id));
                d.passages = d.passages.filter(
                  (row) => row.groupId !== group.id,
                );
                for (const preset of d.miniPresets)
                  preset.questionIds = preset.questionIds.filter(
                    (id) => !removed.has(id),
                  );
              });
              setGroup("");
              setQuestion("removed");
              setPassage("");
            }}
          >
            Bỏ nhóm
          </Button>
          <Button variant="outline" disabled={!group} onClick={addPassage}>
            Thêm đoạn văn
          </Button>
          {group && (
            <label>
              Đoạn văn{" "}
              <select
                value={p?.id ?? ""}
                onChange={(e) => setPassage(e.currentTarget.value)}
              >
                <option value="">Chọn đoạn</option>
                {value.passages
                  .filter((x) => x.groupId === group.id)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title || "Đoạn " + x.order}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </Controls>
      )}
      <Controls>
        <label>
          Câu hỏi{" "}
          <select
            value={q?.id ?? ""}
            onChange={(e) => {
              const id = e.currentTarget.value;
              setQuestion(id);
              setGroup(value.questions.find((x) => x.id === id)?.groupId ?? "");
              setPassage("");
            }}
          >
            <option value="">Chọn câu</option>
            {value.questions
              .filter((x) => x.part === (q?.part ?? part))
              .map((x) => (
                <option value={x.id} key={x.id}>
                  Câu {readingNumber(x.ordinal)}
                </option>
              ))}
          </select>
        </label>
        <Button type="button" onClick={addQuestion}>
          Thêm câu Part {part}
        </Button>
      </Controls>
      {q && (
        <fieldset className="stack">
          <legend>
            Câu {readingNumber(q.ordinal)} · Part {q.part}
          </legend>
          <label className="field">
            Số thứ tự trong Reading (1–100)
            <input
              type="number"
              min={1}
              max={100}
              value={q.ordinal}
              onChange={(e) => {
                const n = Number(e.currentTarget.value);
                writeQ((row) => {
                  row.ordinal = n;
                });
              }}
            />
          </label>
          <Field
            name="Nội dung câu hỏi"
            value={q.prompt}
            write={(prompt) =>
              writeQ((row) => {
                row.prompt = prompt;
              })
            }
            multi
          />
          {q.part === 6 && (
            <label className="field">
              Kiểu ô trống
              <select
                value={q.completionKind ?? ""}
                onChange={(e) => {
                  const kind = e.currentTarget.value as typeof q.completionKind;
                  writeQ((row) => {
                    row.completionKind = kind || undefined;
                  });
                }}
              >
                <option value="">Tự chọn</option>
                <option value="word">Từ</option>
                <option value="phrase">Cụm từ</option>
                <option value="sentence">Câu</option>
              </select>
            </label>
          )}
          <div className="learning-filters">
            {q.options.map((option, i) => (
              <div key={option.ordinal} className="stack">
                <Field
                  name={"Phương án " + "ABCD"[i]}
                  value={option.body}
                  write={(body) =>
                    writeQ((row) => {
                      row.options[i].body = body;
                    })
                  }
                />
                <Field
                  name={"Giải thích phương án " + "ABCD"[i]}
                  value={option.explanation ?? ""}
                  write={(text) =>
                    writeQ((row) => {
                      row.options[i].explanation = text || undefined;
                    })
                  }
                />
                <Field
                  name={"Dịch phương án " + "ABCD"[i]}
                  value={option.translationVi ?? ""}
                  write={(text) =>
                    writeQ((row) => {
                      row.options[i].translationVi = text || undefined;
                    })
                  }
                />
              </div>
            ))}
          </div>
          <label className="field">
            Đáp án đúng
            <select
              value={q.correctOption}
              onChange={(e) => {
                const answer = Number(e.currentTarget.value);
                writeQ((row) => {
                  row.correctOption = answer;
                });
              }}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {"ABCD"[n - 1]}
                </option>
              ))}
            </select>
          </label>
          {(
            [
              ["Lời giải", "explanation"],
              ["Dịch câu", "translationVi"],
              ["Dịch lời giải", "explanationTranslationVi"],
              ["Ngữ pháp", "grammar"],
            ] as const
          ).map(([label, key]) => (
            <Field
              key={key}
              name={label}
              value={q[key] ?? ""}
              write={(text) =>
                writeQ((row) => {
                  row[key] = text || undefined;
                })
              }
              multi
            />
          ))}
          {q.vocabulary?.map((word, index) => (
            <div key={index} className="learning-filters">
              {(
                [
                  ["Từ vựng", "term"],
                  ["Nghĩa tiếng Việt", "meaningVi"],
                  ["Từ loại", "partOfSpeech"],
                  ["Ví dụ", "example"],
                  ["Ngữ cảnh", "context"],
                ] as const
              ).map(([label, key]) => (
                <Field
                  key={key}
                  name={label}
                  value={word[key] ?? ""}
                  write={(text) =>
                    writeQ((row) => {
                      const word = row.vocabulary![index];
                      if (key === "term") word.term = text;
                      else word[key] = text || undefined;
                    })
                  }
                />
              ))}
              <Button
                variant="outline"
                onClick={() =>
                  writeQ((row) => {
                    row.vocabulary!.splice(index, 1);
                  })
                }
              >
                Bỏ từ này
              </Button>
            </div>
          ))}
          <Controls>
            <Button
              variant="outline"
              onClick={() =>
                writeQ((row) => {
                  (row.vocabulary ??= []).push({ term: "" });
                })
              }
            >
              Thêm từ vựng
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                change((d) => {
                  d.questions.splice(qi, 1);
                  for (const passage of d.passages)
                    passage.blocks = passage.blocks.filter(
                      (b) => b.kind !== "blank" || b.questionId !== q.id,
                    );
                  for (const preset of d.miniPresets)
                    preset.questionIds = preset.questionIds.filter(
                      (id) => id !== q.id,
                    );
                });
                setQuestion("removed");
              }}
            >
              Bỏ câu khỏi bản nháp
            </Button>
          </Controls>
          {!!q.evidence?.length && (
            <div className="stack">
              <strong>Dẫn chứng</strong>
              {q.evidence.map((ref, i) => {
                const source = value.passages.find(
                  (x) => x.id === ref.passageId,
                );
                const block = source?.blocks.find((x) => x.id === ref.blockId);
                return (
                  <div key={i} className="actions">
                    <span>
                      {source?.title} ·{" "}
                      {block?.kind === "text"
                        ? Array.from(block.text)
                            .slice(ref.start, ref.end)
                            .join("")
                        : "Cần chọn lại"}
                    </span>
                    <Button
                      variant="outline"
                      onClick={() =>
                        writeQ((row) => {
                          row.evidence!.splice(i, 1);
                        })
                      }
                    >
                      Bỏ dẫn chứng
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </fieldset>
      )}
      {p && (
        <fieldset className="stack">
          <legend>Đoạn văn {p.order}</legend>
          <Field
            name="Tiêu đề đoạn văn"
            value={p.title}
            write={(title) =>
              writeP((row) => {
                row.title = title;
              })
            }
          />
          <Controls>
            <label>
              Loại văn bản{" "}
              <select
                value={p.kind}
                onChange={(e) => {
                  const kind = e.currentTarget.value as typeof p.kind;
                  writeP((row) => {
                    row.kind = kind;
                  });
                }}
              >
                {kinds.map((kind) => (
                  <option key={kind}>{kind}</option>
                ))}
              </select>
            </label>
            <Button
              variant="outline"
              disabled={p.order === 1}
              onClick={() =>
                change((d) => {
                  const prior = d.passages.find(
                    (x) => x.groupId === p.groupId && x.order === p.order - 1,
                  );
                  if (prior) {
                    prior.order++;
                    d.passages[pi].order--;
                  }
                })
              }
            >
              Đưa đoạn lên
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                change((d) => {
                  d.passages.splice(pi, 1);
                  for (const x of d.passages)
                    if (x.groupId === p.groupId && x.order > p.order) x.order--;
                  for (const row of d.questions)
                    if (row.evidence)
                      row.evidence = row.evidence.filter(
                        (ref) => ref.passageId !== p.id,
                      );
                });
                setPassage("");
              }}
            >
              Bỏ đoạn văn
            </Button>
          </Controls>
          {p.blocks.map((block, index) => (
            <section key={block.id} className="reading-paper stack">
              {block.kind === "text" && (
                <>
                  <label className="field">
                    Khối văn bản
                    <textarea
                      rows={4}
                      value={block.text}
                      onChange={(e) => {
                        const text = e.currentTarget.value.normalize("NFC");
                        change((d) => {
                          d.passages[pi].blocks[index] = { ...block, text };
                          for (const row of d.questions)
                            if (row.evidence)
                              row.evidence = row.evidence.filter(
                                (r) =>
                                  r.passageId !== p.id ||
                                  r.blockId !== block.id,
                              );
                        });
                      }}
                      onSelect={(e) => {
                        if (
                          e.currentTarget.selectionStart !==
                          e.currentTarget.selectionEnd
                        )
                          setMessage(
                            "Đã chọn văn bản. Dùng Ctrl+Enter để thêm dẫn chứng.",
                          );
                      }}
                      onKeyDown={(e) => {
                        if (e.ctrlKey && e.key === "Enter") {
                          e.preventDefault();
                          evidence(block, e.currentTarget);
                        }
                      }}
                      ref={(el) => {
                        if (el) el.dataset.evidenceBlock = block.id;
                      }}
                    />
                  </label>
                  <Button
                    variant="outline"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      const el =
                        e.currentTarget.parentElement?.querySelector(
                          "textarea",
                        );
                      if (el) evidence(block, el);
                    }}
                  >
                    Dùng phần bôi đen làm dẫn chứng
                  </Button>
                </>
              )}
              {block.kind === "table" && (
                <>
                  <Field
                    name="Tiêu đề bảng"
                    value={block.caption ?? ""}
                    write={(caption) =>
                      updateBlock(index, {
                        ...block,
                        caption: caption || undefined,
                      })
                    }
                  />
                  <Field
                    name="Tên cột (cách nhau bằng |)"
                    value={block.headers.join("|")}
                    write={(text) =>
                      updateBlock(index, { ...block, headers: text.split("|") })
                    }
                  />
                  <Field
                    name="Dữ liệu bảng (mỗi dòng một hàng, các ô cách nhau bằng |)"
                    value={block.rows.map((row) => row.join("|")).join("\n")}
                    write={(text) =>
                      updateBlock(index, {
                        ...block,
                        rows: text.split("\n").map((row) => row.split("|")),
                      })
                    }
                    multi
                  />
                </>
              )}
              {block.kind === "blank" && (
                <label>
                  Điền câu{" "}
                  <select
                    value={block.questionId}
                    onChange={(e) =>
                      updateBlock(index, {
                        ...block,
                        questionId: e.currentTarget.value,
                      })
                    }
                  >
                    <option value="">Chọn câu Part 6</option>
                    {value.questions
                      .filter((x) => x.groupId === p.groupId && x.part === 6)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          Câu {readingNumber(x.ordinal)}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {block.kind === "image" && (
                <>
                  <label>
                    Ảnh{" "}
                    <select
                      aria-label="Ảnh"
                      value={
                        value.media.find((x) => x.id === block.mediaId)
                          ?.uploadId ?? ""
                      }
                      onChange={(e) => {
                        const asset = assets.find(
                          (a) => a.uploadId === e.currentTarget.value,
                        );
                        if (!asset) return;
                        change((d) => {
                          let item = d.media.find(
                            (x) => x.uploadId === asset.uploadId,
                          );
                          if (!item) {
                            item = {
                              id: identifier("anh"),
                              uploadId: asset.uploadId,
                              sha256: asset.sha256,
                            };
                            d.media.push(item);
                          }
                          d.passages[pi].blocks[index] = {
                            ...block,
                            mediaId: item.id,
                          };
                        });
                      }}
                    >
                      <option value="">Chọn ảnh đã tải</option>
                      {assets.map((asset, i) => (
                        <option key={asset.uploadId} value={asset.uploadId}>
                          Ảnh {i + 1} · {asset.referenceCount ?? 0} phiên dùng
                        </option>
                      ))}
                    </select>
                  </label>
                  <Field
                    name="Mô tả ảnh (alt)"
                    value={block.alt}
                    write={(alt) => updateBlock(index, { ...block, alt })}
                  />
                  <StructuredContent
                    admin
                    blocks={[
                      {
                        ...block,
                        mediaId:
                          value.media.find((x) => x.id === block.mediaId)
                            ?.uploadId ?? "",
                      },
                    ]}
                  />
                </>
              )}
              <Controls>
                <Button
                  variant="outline"
                  disabled={index === 0}
                  onClick={() =>
                    writeP((row) => {
                      [row.blocks[index - 1], row.blocks[index]] = [
                        row.blocks[index],
                        row.blocks[index - 1],
                      ];
                    })
                  }
                >
                  Đưa khối lên
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    change((d) => {
                      d.passages[pi].blocks.splice(index, 1);
                      for (const row of d.questions)
                        if (row.evidence)
                          row.evidence = row.evidence.filter(
                            (r) =>
                              r.passageId !== p.id || r.blockId !== block.id,
                          );
                    })
                  }
                >
                  Bỏ khối
                </Button>
              </Controls>
            </section>
          ))}
          <Controls>
            <Button
              variant="outline"
              onClick={() =>
                writeP((row) => {
                  row.blocks.push({
                    id: identifier("b"),
                    kind: "text",
                    text: "",
                  });
                })
              }
            >
              Thêm văn bản
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                writeP((row) => {
                  row.blocks.push({
                    id: identifier("b"),
                    kind: "table",
                    headers: ["Tiêu đề"],
                    rows: [[""]],
                  });
                })
              }
            >
              Thêm bảng
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                writeP((row) => {
                  row.blocks.push({
                    id: identifier("b"),
                    kind: "image",
                    mediaId: "",
                    alt: "",
                  });
                })
              }
            >
              Chèn ảnh
            </Button>
            {group?.part === 6 && (
              <Button
                variant="outline"
                onClick={() =>
                  writeP((row) => {
                    row.blocks.push({
                      id: identifier("b"),
                      kind: "blank",
                      questionId: q?.groupId === p.groupId ? q.id : "",
                    });
                  })
                }
              >
                Chèn ô trống
              </Button>
            )}
          </Controls>
          <Field
            name="Dịch đoạn văn"
            value={
              p.translationVi
                ?.filter((x) => x.kind === "text")
                .map((x) => x.text)
                .join("\n") ?? ""
            }
            write={(text) =>
              writeP((row) => {
                const tables =
                  row.translationVi?.filter((x) => x.kind === "table") ?? [];
                row.translationVi = [
                  ...tables,
                  ...(text
                    ? [{ id: "translation-text", kind: "text" as const, text }]
                    : []),
                ];
                if (!row.translationVi.length) delete row.translationVi;
              })
            }
            multi
          />
        </fieldset>
      )}
      <Controls>
        <Button disabled={busy} onClick={onSave}>
          Kiểm tra để lưu bản nháp
        </Button>
        <Button variant="outline" onClick={() => setPreview("exam")}>
          Xem trước làm bài
        </Button>
        <Button variant="outline" onClick={() => setPreview("review")}>
          Xem trước lời giải
        </Button>
        {preview && (
          <Button variant="outline" onClick={() => setPreview(null)}>
            Đóng xem trước
          </Button>
        )}
      </Controls>
      {preview && q && (
        <section className="card stack" aria-label="Xem trước nội dung">
          <h3>
            Câu {readingNumber(q.ordinal)} ·{" "}
            {preview === "exam" ? "Làm bài" : "Chữa bài"}
          </h3>
          {value.passages
            .filter((x) => x.groupId === q.groupId)
            .sort((a, b) => a.order - b.order)
            .map((x) => (
              <article key={x.id} className="reading-paper">
                <h4>{x.title}</h4>
                <ActiveQuestion.Provider value={q.id}>
                  <StructuredContent
                    admin
                    blocks={x.blocks.map((b) =>
                      b.kind === "image"
                        ? {
                            ...b,
                            mediaId:
                              value.media.find((m) => m.id === b.mediaId)
                                ?.uploadId ?? "",
                          }
                        : b,
                    )}
                    highlights={
                      preview === "review"
                        ? q.evidence
                            ?.filter((r) => r.passageId === x.id)
                            .flatMap((r, i) => {
                              const block = x.blocks.find(
                                (b) => b.id === r.blockId,
                              );
                              return block?.kind === "text" &&
                                r.start >= 0 &&
                                r.end > r.start &&
                                r.end <= Array.from(block.text).length
                                ? [
                                    {
                                      ...r,
                                      id: String(i),
                                      versionId: "",
                                      needsReview: false,
                                    },
                                  ]
                                : [];
                            })
                        : undefined
                    }
                    filledBlanks={
                      preview === "review"
                        ? new Map(
                            value.questions
                              .filter((row) => row.groupId === q.groupId)
                              .map((row) => [
                                row.id,
                                row.options.find(
                                  (o) => o.ordinal === row.correctOption,
                                )?.body ?? "",
                              ]),
                          )
                        : undefined
                    }
                  />
                </ActiveQuestion.Provider>
                {preview === "review" && x.translationVi && (
                  <StructuredContent blocks={x.translationVi} />
                )}
              </article>
            ))}
          <p lang="en">{q.prompt}</p>
          <ol type="A">
            {q.options.map((o) => (
              <li key={o.ordinal}>
                {o.body}
                {preview === "review" && o.ordinal === q.correctOption && " ✓"}
              </li>
            ))}
          </ol>
          {preview === "review" && (
            <>
              <p>{q.explanation ?? "Chưa có lời giải."}</p>
              <p>{q.translationVi}</p>
              {q.vocabulary?.map((word) => (
                <p key={word.term}>
                  {word.term} · {word.meaningVi}
                </p>
              ))}
            </>
          )}
        </section>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
