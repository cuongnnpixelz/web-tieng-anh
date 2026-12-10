"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/reading-ui";
import type { Part } from "@/features/imports/content-contract";
import {
  fullReady,
  modeLabels,
  practiceMinutes,
  readingParts,
  type StartRequest,
  type TestSummary,
} from "./contract";
import { createSession } from "./client";

export function Configuration({ test, practice, part }: { test: TestSummary; practice?: boolean; part?: Part }) {
  const availableParts = readingParts.filter((part) => test.partCounts[part]);
  const modes: StartRequest["mode"][] = [
    ...(fullReady(test) ? ["full_reading" as const] : []),
    "practice",
    ...(test.presets.length ? ["mini_reading" as const] : []),
  ];
  const [mode, setMode] = useState<StartRequest["mode"]>(practice ? "practice" : modes[0]);
  const [parts, setParts] = useState<Part[]>(part && availableParts.includes(part) ? [part] : availableParts);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [presetId, setPreset] = useState(test.presets[0]?.id ?? "");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const idempotency = useRef<{ data: string; key: string } | null>(null);
  const router = useRouter();
  const preset = test.presets.find((item) => item.id === presetId);
  const count =
    mode === "full_reading"
      ? test.questionCount
      : mode === "mini_reading"
        ? (preset?.questionCount ?? 0)
        : parts.reduce(
            (total, part) => total + (test.partCounts[part] ?? 0),
            0,
          );
  const duration =
    mode === "full_reading"
      ? test.durationMinutes
      : mode === "mini_reading"
        ? preset?.minutes
        : minutes;

  function activateTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offset =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!offset && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? modes.length - 1
          : (index + offset + modes.length) % modes.length;
    setMode(modes[next]);
    document.getElementById("mode-" + modes[next])?.focus();
  }
  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!count || pending) return;
    setPending(true);
    setError("");
    const base = { testId: test.id, versionId: test.versionId };
    const setup: StartRequest =
      mode === "practice"
        ? { ...base, mode, partNumbers: parts, durationMinutes: minutes }
        : mode === "mini_reading"
          ? { ...base, mode, presetId }
          : { ...base, mode };
    try {
      const data = JSON.stringify(setup);
      if (idempotency.current?.data !== data)
        idempotency.current = { data, key: crypto.randomUUID() };
      const created = await createSession(setup, idempotency.current.key);
      router.push("/exam/" + created.id);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Chưa mở được phòng thi.",
      );
      setPending(false);
    }
  }
  return (
    <form className="card stack exam-config" onSubmit={start}>
      <h2>Cấu hình làm bài</h2>
      <div className="tabs" role="tablist" aria-label="Chế độ làm bài">
        {modes.map((item, index) => (
          <button
            type="button"
            id={"mode-" + item}
            key={item}
            role="tab"
            aria-selected={mode === item}
            aria-controls="exam-config-panel"
            tabIndex={mode === item ? 0 : -1}
            onClick={() => setMode(item)}
            onKeyDown={(event) => activateTab(event, index)}
          >
            {modeLabels[item]}
          </button>
        ))}
      </div>
      <div
        className="stack"
        id="exam-config-panel"
        role="tabpanel"
        aria-labelledby={"mode-" + mode}
      >
        {mode === "full_reading" && (
          <p className="muted">Làm Part 5, 6 và 7 theo thứ tự của đề.</p>
        )}
        {mode === "practice" && (
          <>
            <fieldset className="field-group">
              <legend>Chọn Part</legend>
              <div className="choices-grid">
                {readingParts.map((part) => (
                  <label key={part} className="form-choice">
                    <input
                      type="checkbox"
                      checked={parts.includes(part)}
                      disabled={!test.partCounts[part]}
                      onChange={(event) =>
                        setParts(
                          event.target.checked
                            ? [...parts, part]
                            : parts.filter((current) => current !== part),
                        )
                      }
                    />
                    Part {part} ·{" "}
                    {test.partCounts[part]
                      ? test.partCounts[part] + " câu"
                      : "Không có"}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="field">
              Thời lượng
              <select
                value={minutes ?? ""}
                onChange={(event) =>
                  setMinutes(
                    event.target.value ? Number(event.target.value) : null,
                  )
                }
              >
                <option value="">Không giới hạn</option>
                {practiceMinutes.map((minute) => (
                  <option key={minute} value={minute}>
                    {minute} phút
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {mode === "mini_reading" && (
          <label className="field">
            Bộ câu hỏi Mini Reading
            <select
              value={presetId}
              onChange={(event) => setPreset(event.target.value)}
            >
              {test.presets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p className="configuration-summary" aria-live="polite">
        <strong>{count} câu</strong>
        <span>{duration ? duration + " phút" : "Không giới hạn"}</span>
      </p>
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={!count || pending}>
        {pending ? "Đang mở phòng thi…" : "Bắt đầu làm bài"}
      </Button>
    </form>
  );
}
