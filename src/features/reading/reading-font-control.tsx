"use client";

import { Button } from "@/components/reading-ui";

export const readingFontSizes = [
  { value: "compact", label: "Nhỏ" },
  { value: "standard", label: "Chuẩn" },
  { value: "large", label: "Lớn" },
  { value: "xlarge", label: "Rất lớn" },
] as const;

export type ReadingFontSize = (typeof readingFontSizes)[number]["value"];

export function isReadingFontSize(value: string): value is ReadingFontSize {
  return readingFontSizes.some((item) => item.value === value);
}

/** Shared 4-level reading font scale control preserving accessible select and +/- steppers. */
export function ReadingFontControl({
  value,
  onChange,
  selectLabel,
}: {
  value: ReadingFontSize;
  onChange: (next: ReadingFontSize) => void;
  selectLabel: string;
}) {
  const index = readingFontSizes.findIndex((item) => item.value === value);
  const current = index >= 0 ? index : 1;
  return (
    <div className="reading-font-control" role="group" aria-label="Điều chỉnh cỡ chữ">
      <Button
        variant="outline"
        disabled={current <= 0}
        aria-label="Giảm cỡ chữ"
        onClick={() =>
          onChange(readingFontSizes[Math.max(0, current - 1)].value)
        }
      >
        A-
      </Button>
      <label>
        Cỡ chữ
        <select
          aria-label={selectLabel}
          value={value}
          onChange={(event) => {
            if (isReadingFontSize(event.target.value))
              onChange(event.target.value);
          }}
        >
          {readingFontSizes.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <Button
        variant="outline"
        disabled={current >= readingFontSizes.length - 1}
        aria-label="Tăng cỡ chữ"
        onClick={() =>
          onChange(
            readingFontSizes[
              Math.min(readingFontSizes.length - 1, current + 1)
            ].value,
          )
        }
      >
        A+
      </Button>
      {value !== "standard" && (
        <Button
          variant="outline"
          aria-label="Đặt lại cỡ chữ"
          onClick={() => onChange("standard")}
        >
          Đặt lại
        </Button>
      )}
    </div>
  );
}
