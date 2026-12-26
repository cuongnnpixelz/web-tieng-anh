"use client";

import {
  createContext,
  Fragment,
  memo,
  useContext,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { ExamBlock } from "./contract";
import {
  markedText,
  type EvidenceQuestion,
  type PassageEvidence,
} from "./evidence";
import { readingNumber } from "./question-number";

export const ActiveQuestion = createContext<string | undefined>(undefined);
export const SelectQuestion = createContext<((id: string) => void) | undefined>(
  undefined,
);

type TextBlockItem = Extract<ExamBlock, { kind: "text" }>;

function Blank({
  id,
  filled,
  label,
}: {
  id: string;
  filled?: string;
  label?: number;
}) {
  const active = useContext(ActiveQuestion) === id;
  const select = useContext(SelectQuestion);
  const content =
    filled ??
    (label === undefined ? "_____" : `____ [${readingNumber(label)}]`);
  if (select)
    return (
      <button
        type="button"
        className="blank-marker blank-jump"
        data-active={active}
        data-filled={filled ? "true" : undefined}
        data-inline={label !== undefined && !filled ? true : undefined}
        aria-label={`Đến câu ${label === undefined ? "có chỗ trống" : readingNumber(label)}`}
        aria-pressed={active}
        onClick={() => select(id)}
      >
        {content}
      </button>
    );
  return (
    <span
      className="blank-marker"
      data-active={active}
      data-filled={filled ? "true" : undefined}
      data-inline={label !== undefined && !filled ? true : undefined}
      aria-label={
        filled
          ? undefined
          : `${active ? "Chỗ trống đang làm" : "Chỗ trống"}${label === undefined ? "" : ` ${readingNumber(label)}`}`
      }
    >
      {content}
    </span>
  );
}

function isBodyRunBlock(block: ExamBlock) {
  return (
    (block.kind === "text" &&
      (!block.role || block.role === "body") &&
      !block.dividerBefore &&
      !block.align) ||
    (block.kind === "blank" && block.inlineLabel !== undefined)
  );
}

function groupBlocks(blocks: ExamBlock[]) {
  const groups: ExamBlock[][] = [];
  let run: ExamBlock[] = [];
  function flush() {
    if (run.some((block) => block.kind === "blank")) groups.push(run);
    else for (const block of run) groups.push([block]);
    run = [];
  }
  for (const block of blocks) {
    if (isBodyRunBlock(block)) {
      // Each text block is a paragraph unless a blank joins its two fragments.
      // Flush before a blank when the preceding text explicitly ends a paragraph.
      const prev = run.at(-1);
      if (
        (block.kind === "text" && prev?.kind === "text") ||
        (block.kind === "blank" &&
          prev?.kind === "text" &&
          /\n\s*$/.test(prev.text))
      ) {
        flush();
      }
      run.push(block);
    } else {
      flush();
      groups.push([block]);
    }
  }
  flush();
  return groups;
}

function wrapSegment(
  content: ReactNode,
  bold: boolean,
  italic: boolean,
  underline: boolean,
) {
  let node = content;
  if (underline) node = <span className="text-underline">{node}</span>;
  if (italic) node = <em>{node}</em>;
  if (bold) node = <strong>{node}</strong>;
  return node;
}

type StyledSegment = ReturnType<typeof markedText>[number] & {
  colors: number[];
  labels: EvidenceQuestion[];
};

function distinctQuestions(questions: EvidenceQuestion[]) {
  return [
    ...new Map(questions.map((question) => [question.number, question])).values(),
  ];
}

function styledSegments(
  text: string,
  refs: PassageEvidence[],
  spans: TextBlockItem["spans"],
): StyledSegment[] {
  const questionsById = new Map(
    refs.flatMap((ref) => (ref.question ? [[ref.id, ref.question] as const] : [])),
  );
  let previous: EvidenceQuestion[] = [];
  return markedText(text, refs, spans).map((segment) => {
    const current = distinctQuestions(
      segment.ids.flatMap((id) => questionsById.get(id) ?? []),
    );
    const startsEvidence = current.some(
      (question) => !previous.some(({ number }) => number === question.number),
    );
    previous = current;
    return {
      ...segment,
      colors: current.map(({ color }) => color),
      labels: startsEvidence ? current : [],
    };
  });
}

function EvidenceBadges({ questions }: { questions: EvidenceQuestion[] }) {
  // CSS renders the number so selection and evidence offsets use only passage text.
  const activeQuestionId = useContext(ActiveQuestion);
  const select = useContext(SelectQuestion);
  return questions.map(({ number, color, questionId }) => {
    const isActive = Boolean(questionId && activeQuestionId === questionId);
    if (select && questionId) {
      return (
        <button
          key={number}
          type="button"
          className="evidence-question-badge"
          aria-label={`Đến dẫn chứng câu ${number}`}
          aria-pressed={isActive}
          data-evidence-question={number}
          data-evidence-color={color}
          data-active={isActive ? "true" : undefined}
          onClick={(event) => {
            event.stopPropagation();
            select(questionId);
          }}
        />
      );
    }
    return (
      <span
        key={number}
        className="evidence-question-badge"
        role="img"
        aria-label={`Dẫn chứng câu ${number}`}
        data-evidence-question={number}
        data-evidence-color={color}
        data-active={isActive ? "true" : undefined}
      />
    );
  });
}

const KV_META_LINE =
  /^(To|From|Date|Sent|Subject|Cc|Bcc|Re|Attn|Attention|Location|Time|Phone|Tel|Fax|Email|E-mail|Website|Web|Address|Order|Invoice|Account|Customer|Reference|Recipient|Sender|Name|Title|Department|Company|Room|Venue|Deadline|Status|Priority)\s*:/i;

const CHAT_HEADER_COLON =
  /^([^:\n]{2,45}(?:\s*(?:\([^)\n]{2,20}\)|\[[^\]\n]{2,20}\]))?\s*:)/;
const CHAT_HEADER_FIRST_LINE =
  /^([^\n]{2,50}(?:\d{1,2}:\d{2}\s*(?:[AP]\.?M\.?)?|\([^)\n]{2,20}\)|\[[^\]\n]{2,20}\]))(?=\n)/i;

function isKvMetaText(text: string) {
  const lines = text.split("\n").filter((line) => line.trim().length > 0);
  if (lines.length < 2) return false;
  const matched = lines.filter((line) => KV_META_LINE.test(line.trim())).length;
  return matched >= 2 && matched / lines.length >= 0.5;
}

function splitSegmentsByRange(
  segments: StyledSegment[],
  sliceStart: number,
  sliceEnd: number,
) {
  const out: StyledSegment[] = [];
  for (const seg of segments) {
    const chars = Array.from(seg.text);
    const segEnd = seg.start + chars.length;
    if (segEnd <= sliceStart || seg.start >= sliceEnd) continue;
    const from = Math.max(seg.start, sliceStart);
    const to = Math.min(segEnd, sliceEnd);
    if (to <= from) continue;
    const text = chars.slice(from - seg.start, to - seg.start).join("");
    out.push({
      ...seg,
      start: from,
      text,
      labels: from === seg.start ? seg.labels : [],
    });
  }
  return out;
}

const INSERT_MARKER_PATTERN = /([—–-]\s*\[\d+\]\s*[—–-])/g;

function renderTextWithMarkers(text: string): ReactNode {
  if (!text.includes("[")) return text;
  const parts = text.split(INSERT_MARKER_PATTERN);
  if (parts.length === 1) return text;
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="insert-marker">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function renderStyledSegments(segments: StyledSegment[], inlineBadges = true) {
  return segments.map((segment) => {
    const colors = segment.colors;
    const bands =
      colors.length > 1
        ? colors.map((color, index) => {
            const from = (100 * index) / colors.length;
            const to = (100 * (index + 1)) / colors.length;
            const tint = `var(--evidence-tint-${color}) var(--evidence-opacity, 100%)`;
            return `color-mix(in srgb, ${tint}, transparent) ${from}% ${to}%`;
          })
        : undefined;
    const content = segment.ids.length ? (
      <mark
        key={segment.start}
        tabIndex={-1}
        data-evidence={segment.ids.join(" ")}
        data-evidence-color={colors[0]}
        style={
          bands
            ? ({
                "--evidence-bands": `linear-gradient(${bands.join(", ")})`,
              } as CSSProperties)
            : undefined
        }
      >
        {inlineBadges && !!segment.labels.length && (
          <EvidenceBadges questions={segment.labels} />
        )}
        {renderTextWithMarkers(segment.text)}
      </mark>
    ) : (
      renderTextWithMarkers(segment.text)
    );
    const styled = wrapSegment(
      content,
      segment.bold,
      segment.italic,
      segment.underline,
    );
    return <span key={segment.start}>{styled}</span>;
  });
}

function renderRichText(
  item: TextBlockItem,
  refs: PassageEvidence[],
  inlineBadges = true,
) {
  const spans = item.spans ?? [];
  if (!refs.length && !spans.length) return renderTextWithMarkers(item.text);
  return renderStyledSegments(
    styledSegments(item.text, refs, spans),
    inlineBadges,
  );
}

function renderKvMeta(block: TextBlockItem, refs: PassageEvidence[]) {
  const normalized = block.text.normalize("NFC");
  const segments = styledSegments(normalized, refs, block.spans);
  const rawLines = normalized.split("\n");
  let offset = 0;
  return rawLines.map((line, index) => {
    const lineLen = Array.from(line).length;
    const lineStart = offset;
    const lineEnd = lineStart + lineLen;
    const hasNewline = index < rawLines.length - 1;
    const nlEnd = hasNewline ? lineEnd + 1 : lineEnd;
    offset = nlEnd;

    const colonIndex = line.indexOf(":");
    const isKv = colonIndex > 0 && KV_META_LINE.test(line.trim());
    if (isKv) {
      const keyLen = Array.from(line.slice(0, colonIndex + 1)).length;
      const keySegs = splitSegmentsByRange(
        segments,
        lineStart,
        lineStart + keyLen,
      );
      const valSegs = splitSegmentsByRange(
        segments,
        lineStart + keyLen,
        lineEnd,
      );
      return (
        <span className="kv-row" key={lineStart}>
          <span className="kv-key">{renderStyledSegments(keySegs)}</span>
          <span className="kv-val">
            {renderStyledSegments(valSegs)}
            {hasNewline && <span className="kv-nl">{"\n"}</span>}
          </span>
        </span>
      );
    }
    const lineSegs = splitSegmentsByRange(segments, lineStart, lineEnd);
    return (
      <span className="kv-row kv-row-plain" key={lineStart}>
        <span className="kv-val">
          {renderStyledSegments(lineSegs)}
          {hasNewline && <span className="kv-nl">{"\n"}</span>}
        </span>
      </span>
    );
  });
}

function extractChatHeaderLen(text: string): {
  headerLen: number;
  speakerKey: string;
} {
  const normalized = text.normalize("NFC");
  const firstLine = normalized.match(CHAT_HEADER_FIRST_LINE);
  if (firstLine) {
    const raw = firstLine[1];
    const speaker = raw
      .replace(/\s*(?:\([^)]*\)|\[[^\]]*\]|\d{1,2}:\d{2}\s*(?:[AP]\.?M\.?)?).*$/i, "")
      .trim()
      .toLowerCase();
    return { headerLen: Array.from(raw).length, speakerKey: speaker || raw.toLowerCase() };
  }
  const colon = normalized.match(CHAT_HEADER_COLON);
  if (colon) {
    const raw = colon[1];
    const speaker = raw
      .replace(/:$/, "")
      .replace(/\s*(?:\([^)]*\)|\[[^\]]*\]|\d{1,2}:\d{2}\s*(?:[AP]\.?M\.?)?).*$/i, "")
      .trim()
      .toLowerCase();
    return { headerLen: Array.from(raw).length, speakerKey: speaker || raw.toLowerCase() };
  }
  return { headerLen: 0, speakerKey: "" };
}

function renderChatContent(block: TextBlockItem, refs: PassageEvidence[]) {
  const normalized = block.text.normalize("NFC");
  const { headerLen } = extractChatHeaderLen(normalized);
  if (!headerLen) return renderRichText(block, refs);
  const totalLen = Array.from(normalized).length;
  const segments = styledSegments(normalized, refs, block.spans);
  const headSegs = splitSegmentsByRange(segments, 0, headerLen);
  const bodySegs = splitSegmentsByRange(segments, headerLen, totalLen);
  return (
    <>
      <span className="chat-sender">{renderStyledSegments(headSegs)}</span>
      {renderStyledSegments(bodySegs)}
    </>
  );
}

function textClassFor(block: TextBlockItem) {
  const base = block.role
    ? `passage-text passage-${block.role}`
    : "passage-text";
  const classes = [base];
  if (block.bold) classes.push("text-bold");
  if (block.italic) classes.push("text-italic");
  if (block.underline) classes.push("text-underline");
  return classes.join(" ");
}

function renderStandaloneText(
  block: TextBlockItem,
  refs: PassageEvidence[],
  chatSide?: "start" | "end",
) {
  const isKv = block.role === "meta" && isKvMetaText(block.text);
  const className = isKv
    ? `${textClassFor(block)} passage-kv-meta`
    : textClassFor(block);
  const props = {
    className,
    "data-dictionary-block": block.id,
    "data-role": block.role,
    "data-align": block.align,
    "data-divider": block.dividerBefore ? "true" : undefined,
    "data-chat-side": chatSide,
  };
  if (isKv) {
    return (
      <div key={block.id} {...props} data-kv-meta="true">
        {renderKvMeta(block, refs)}
      </div>
    );
  }
  if (block.role === "chat") {
    return (
      <p key={block.id} {...props}>
        {renderChatContent(block, refs)}
      </p>
    );
  }
  const body = renderRichText(block, refs);
  if (block.role === "heading")
    return (
      <h4 key={block.id} {...props}>
        {body}
      </h4>
    );
  if (block.role === "subheading")
    return (
      <h5 key={block.id} {...props}>
        {body}
      </h5>
    );
  return (
    <p key={block.id} {...props}>
      {body}
    </p>
  );
}

export function imageSource(
  block: Extract<ExamBlock, { kind: "image" }>,
  admin: boolean,
) {
  const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
  if (!new RegExp("^" + uuid + "$", "i").test(block.mediaId)) return null;
  if (admin) return "/api/v1/admin/media/" + block.mediaId;
  const prefix = "/api/v1/media/" + block.mediaId + "?sessionId=";
  return block.url?.startsWith(prefix) &&
    new RegExp("^" + uuid + "$", "i").test(block.url.slice(prefix.length))
    ? block.url
    : null;
}

export const StructuredContent = memo(function StructuredContent({
  blocks,
  admin = false,
  highlights,
  filledBlanks,
}: {
  blocks: ExamBlock[];
  admin?: boolean;
  highlights?: PassageEvidence[];
  filledBlanks?: ReadonlyMap<string, string>;
}) {
  const speakerSides = new Map<string, "start" | "end">();
  let chatCounter = 0;
  function sideForChat(block: TextBlockItem): "start" | "end" {
    const { speakerKey } = extractChatHeaderLen(block.text);
    if (speakerKey) {
      const known = speakerSides.get(speakerKey);
      if (known) return known;
      const side: "start" | "end" =
        speakerSides.size % 2 === 0 ? "start" : "end";
      speakerSides.set(speakerKey, side);
      return side;
    }
    const side: "start" | "end" = chatCounter % 2 === 0 ? "start" : "end";
    chatCounter += 1;
    return side;
  }

  const grouped = groupBlocks(blocks);
  const rendered: ReactNode[] = [];
  let chatRun: TextBlockItem[] = [];
  const flushChatRun = () => {
    if (!chatRun.length) return;
    const run = chatRun;
    chatRun = [];
    rendered.push(
      <div className="passage-chat-thread" key={`chat-thread-${run[0].id}`}>
        {run.map((item) =>
          renderStandaloneText(
            item,
            highlights?.filter((ref) => ref.blockId === item.id) ?? [],
            sideForChat(item),
          ),
        )}
      </div>,
    );
  };

  for (const [block, ...rest] of grouped) {
    if (
      !rest.length &&
      block.kind === "text" &&
      block.role === "chat" &&
      !block.dividerBefore
    ) {
      chatRun.push(block);
      continue;
    }
    flushChatRun();
    if (!rest.length && block.kind === "text" && block.role === "chat") {
      chatRun.push(block);
      continue;
    }
    const renderText = (item: TextBlockItem) => {
      const refs = highlights?.filter((ref) => ref.blockId === item.id) ?? [];
      return renderRichText(item, refs);
    };
    const renderBlank = (
      item: Extract<ExamBlock, { kind: "blank" }>,
      next?: ExamBlock,
      previous?: ExamBlock,
    ) => {
      const filled = filledBlanks?.get(item.questionId);
      const sharesPeriod =
        filled?.endsWith(".") &&
        next?.kind === "text" &&
        next.text.startsWith(".");
      return (
        <Fragment key={item.id}>
          {previous?.kind === "text" &&
          previous.text &&
          !/[\s([“"'-]$/u.test(previous.text)
            ? " "
            : null}
          <Blank
            id={item.questionId}
            label={item.inlineLabel}
            filled={sharesPeriod ? filled?.slice(0, -1) : filled}
          />
          {next?.kind === "text" &&
          next.text &&
          !/^[\s,.;:!?)\]”"'-]/u.test(next.text)
            ? " "
            : null}
        </Fragment>
      );
    };
    if (
      rest.length ||
      (block.kind === "blank" && block.inlineLabel !== undefined)
    ) {
      rendered.push(
        <p className="passage-text" key={block.id}>
          {[block, ...rest].map((item, index, items) =>
            item.kind === "text" ? (
              <span key={item.id} data-dictionary-block={item.id}>
                {renderText(item)}
              </span>
            ) : item.kind === "blank" ? (
              renderBlank(item, items[index + 1], items[index - 1])
            ) : null,
          )}
        </p>,
      );
      continue;
    }
    switch (block.kind) {
      case "text":
        rendered.push(
          renderStandaloneText(
            block,
            highlights?.filter((ref) => ref.blockId === block.id) ?? [],
          ),
        );
        break;
      case "blank":
        rendered.push(renderBlank(block));
        break;
      case "image": {
        const src = imageSource(block, admin);
        const spans = block.ocrOverlay?.spans;
        if (src && spans?.length) {
          const aspectRatio = `${block.ocrOverlay!.sourceWidth} / ${block.ocrOverlay!.sourceHeight}`;
          rendered.push(
            <figure
              key={block.id}
              className="ocr-image-stage"
              data-dictionary-block={block.id}
            >
              <div className="ocr-image-frame" style={{ aspectRatio }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={block.alt}
                  loading="lazy"
                  decoding="async"
                />
                <div className="ocr-text-layer">
                  {spans.map((span) => {
                    const spanRefs =
                      highlights?.filter(
                        (ref) =>
                          ref.blockId === block.id &&
                          ref.field === `ocr:${span.id}`,
                      ) ?? [];
                    const { x, y, w, h } = span.bboxPct;
                    const questions = distinctQuestions(
                      spanRefs.flatMap((ref) => ref.question ?? []),
                    );
                    return (
                      <Fragment key={span.id}>
                        <span
                          className="ocr-span"
                          data-ocr-span={span.id}
                          data-dictionary-field={`ocr:${span.id}`}
                          style={{
                            left: `${x}%`,
                            top: `${y}%`,
                            width: `${w}%`,
                            height: `${h}%`,
                          }}
                        >
                          {spanRefs.length
                            ? renderRichText(
                                { id: block.id, kind: "text", text: span.text },
                                spanRefs,
                                false,
                              )
                            : span.text}
                        </span>
                        {!!questions.length && (
                          <span
                            className="ocr-evidence-badges"
                            style={{
                              "--ocr-evidence-x": `${x}%`,
                              "--ocr-evidence-y": `${y}%`,
                              "--ocr-evidence-width": `${questions.length * 2}rem`,
                            } as CSSProperties}
                          >
                            <EvidenceBadges questions={questions} />
                          </span>
                        )}
                      </Fragment>
                    );
                  })}
                </div>
              </div>
            </figure>,
          );
          break;
        }
        rendered.push(
          <figure key={block.id}>
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt={block.alt}
                loading="lazy"
                decoding="async"
              />
            ) : (
              <figcaption>Không thể hiển thị ảnh. {block.alt}</figcaption>
            )}
          </figure>,
        );
        break;
      }
      case "table": {
        const cellText = (text: string, field: string) =>
          renderRichText(
            { id: block.id, kind: "text", text },
            highlights?.filter(
              (ref) => ref.blockId === block.id && ref.field === field,
            ) ?? [],
          );
        rendered.push(
          <div
            key={block.id}
            data-dictionary-block={block.id}
            data-variant={block.variant}
            data-divider={block.dividerBefore ? "true" : undefined}
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label={block.caption || "Bảng trong đoạn văn"}
          >
            <table>
              {block.caption && (
                <caption data-dictionary-field="table:caption">
                  {cellText(block.caption, "table:caption")}
                </caption>
              )}
              <thead className={block.hideHeaders ? "sr-only" : undefined}>
                <tr>
                  {block.headers.map((value, index) => (
                    <th
                      scope="col"
                      key={index}
                      data-align={block.columnAlign?.[index]}
                      data-dictionary-row="header"
                      data-dictionary-column={index}
                      data-dictionary-field={`table:header:${index}`}
                    >
                      {cellText(value, `table:header:${index}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, index) => (
                  <tr key={index}>
                    {row.map((value, column) => (
                      <td
                        key={column}
                        data-align={block.columnAlign?.[column]}
                        data-dictionary-row={index}
                        data-dictionary-column={column}
                        data-dictionary-field={`table:${index}:${column}`}
                      >
                        {cellText(value, `table:${index}:${column}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
        break;
      }
      default:
        rendered.push(
          <p className="notice" key={String((block as { id?: string }).id)}>
            Khối nội dung này chưa được hỗ trợ.
          </p>,
        );
    }
  }
  flushChatRun();
  return <div className="structured-content">{rendered}</div>;
});
