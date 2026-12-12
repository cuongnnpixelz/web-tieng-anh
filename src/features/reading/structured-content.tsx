"use client";

import { createContext, Fragment, memo, useContext } from "react";
import type { ExamBlock } from "./contract";
import type { Evidence } from "./result-contract";
import { markedText } from "./evidence";

export const ActiveQuestion = createContext<string | undefined>(undefined);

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

function groupBlocks(blocks: ExamBlock[]) {
  const groups: ExamBlock[][] = [];
  let run: ExamBlock[] = [];
  function flush() {
    if (run.some((block) => block.kind === "blank")) groups.push(run);
    else for (const block of run) groups.push([block]);
    run = [];
  }
  for (const block of blocks) {
    if (
      block.kind === "text" ||
      (block.kind === "blank" && block.inlineLabel !== undefined)
    ) {
      run.push(block);
    } else {
      flush();
      groups.push([block]);
    }
  }
  flush();
  return groups;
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
        const renderText = (item: Extract<ExamBlock, { kind: "text" }>) => {
          const refs =
            highlights?.filter((ref) => ref.blockId === item.id) ?? [];
          return refs.length
            ? markedText(item.text, refs).map((segment) =>
                segment.ids.length ? (
                  <mark
                    key={segment.start}
                    tabIndex={-1}
                    data-evidence={segment.ids.join(" ")}
                  >
                    {segment.text}
                  </mark>
                ) : (
                  segment.text
                ),
              )
            : item.text;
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
                  <Fragment key={item.id}>{renderText(item)}</Fragment>
                ) : item.kind === "blank" ? (
                  renderBlank(item, items[index + 1])
                ) : null,
              )}
            </p>
          );
        switch (block.kind) {
          case "text":
            return (
              <p className="passage-text" key={block.id}>
                {renderText(block)}
              </p>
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
                className="table-scroll"
                tabIndex={0}
                role="region"
                aria-label={block.caption || "Bảng trong đoạn văn"}
              >
                <table>
                  {block.caption && <caption>{block.caption}</caption>}
                  <thead>
                    <tr>
                      {block.headers.map((value, index) => (
                        <th scope="col" key={index}>
                          {value}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, index) => (
                      <tr key={index}>
                        {row.map((value, column) => (
                          <td key={column}>{value}</td>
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
