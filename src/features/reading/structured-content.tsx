"use client";

import { createContext, memo, useContext, type ReactNode } from "react";
import type { ExamBlock } from "./contract";
import type { Evidence } from "./result-contract";
import { markedText } from "./evidence";

export const ActiveQuestion = createContext<string | undefined>(undefined);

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
  return (
    <span
      className="blank-marker"
      data-active={active}
      data-inline={label !== undefined && !filled ? true : undefined}
      aria-label={
        filled
          ? undefined
          : `${active ? "Chỗ trống đang làm" : "Chỗ trống"}${label === undefined ? "" : ` ${label}`}`
      }
    >
      {filled ?? (label === undefined ? "_____" : `____ [${label}]`)}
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

function renderRichText(item: TextBlockItem, refs: Evidence[]) {
  const spans = item.spans ?? [];
  if (!refs.length && !spans.length) return item.text;
  return markedText(item.text, refs, spans).map((segment) => {
    const content = segment.ids.length ? (
      <mark
        key={segment.start}
        tabIndex={-1}
        data-evidence={segment.ids.join(" ")}
      >
        {segment.text}
      </mark>
    ) : (
      segment.text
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

function textClassFor(block: TextBlockItem) {
  const base = block.role ? `passage-text passage-${block.role}` : "passage-text";
  const classes = [base];
  if (block.bold) classes.push("text-bold");
  if (block.italic) classes.push("text-italic");
  if (block.underline) classes.push("text-underline");
  return classes.join(" ");
}

function renderStandaloneText(block: TextBlockItem, refs: Evidence[]) {
  const props = {
    className: textClassFor(block),
    "data-dictionary-block": block.id,
    "data-role": block.role,
    "data-align": block.align,
    "data-divider": block.dividerBefore ? "true" : undefined,
  };
  const body = renderRichText(block, refs);
  if (block.role === "heading") return <h4 key={block.id} {...props}>{body}</h4>;
  if (block.role === "subheading") return <h5 key={block.id} {...props}>{body}</h5>;
  return <p key={block.id} {...props}>{body}</p>;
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
  highlights?: Evidence[];
  filledBlanks?: ReadonlyMap<string, string>;
}) {
  return (
    <div className="structured-content">
      {groupBlocks(blocks).map(([block, ...rest]) => {
        const renderText = (item: TextBlockItem) => {
          const refs =
            highlights?.filter((ref) => ref.blockId === item.id) ?? [];
          return renderRichText(item, refs);
        };
        const renderBlank = (
          item: Extract<ExamBlock, { kind: "blank" }>,
          next?: ExamBlock,
        ) => {
          const filled = filledBlanks?.get(item.questionId);
          const sharesPeriod =
            filled?.endsWith(".") &&
            next?.kind === "text" &&
            next.text.startsWith(".");
          return (
            <Blank
              key={item.id}
              id={item.questionId}
              label={item.inlineLabel}
              filled={sharesPeriod ? filled?.slice(0, -1) : filled}
            />
          );
        };
        if (
          rest.length ||
          (block.kind === "blank" && block.inlineLabel !== undefined)
        )
          return (
            <p className="passage-text" key={block.id}>
              {[block, ...rest].map((item, index, items) =>
                item.kind === "text" ? (
                  <span key={item.id} data-dictionary-block={item.id}>
                    {renderText(item)}
                  </span>
                ) : item.kind === "blank" ? (
                  renderBlank(item, items[index + 1])
                ) : null,
              )}
            </p>
          );
        switch (block.kind) {
          case "text":
            return renderStandaloneText(
              block,
              highlights?.filter((ref) => ref.blockId === block.id) ?? [],
            );
          case "blank":
            return renderBlank(block);
          case "image": {
            const src = imageSource(block, admin);
            return (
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
              </figure>
            );
          }
          case "table":
            return (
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
                  {block.caption && <caption>{block.caption}</caption>}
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
                          {value}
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
                            {value}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return (
              <p className="notice" key={String((block as { id?: string }).id)}>
                Khối nội dung này chưa được hỗ trợ.
              </p>
            );
        }
      })}
    </div>
  );
});
