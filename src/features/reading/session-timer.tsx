"use client";

import { useEffect, useState } from "react";
import {
  clockReading,
  warningMinutes,
  type ClockSample,
} from "./session-clock";
import type { SessionMode } from "./contract";

export function SessionTimer({
  clock,
  sessionId,
  mode,
  offline,
  expire,
  resync,
  displayOnly = false,
}: {
  clock: ClockSample;
  sessionId: string;
  mode: SessionMode;
  offline: boolean;
  expire: () => void;
  resync: () => void;
  displayOnly?: boolean;
}) {
  const initial = clock.timing.deadlineAt
    ? Math.max(
        0,
        Date.parse(clock.timing.deadlineAt) -
          Date.parse(clock.timing.serverNow),
      )
    : clock.timing.elapsedMs;
  const [seconds, setSeconds] = useState(Math.ceil(initial / 1000));
  const [warning, setWarning] = useState(false);
  const threshold = warningMinutes[mode];
  useEffect(() => {
    const key = "reading-warning:" + sessionId;
    let warned = false;
    let driftReported = false;
    try {
      warned = sessionStorage.getItem(key) === "1";
    } catch {}
    function update() {
      const current = clockReading(
        clock,
        performance.now(),
        Date.now(),
        offline,
      );
      setSeconds(
        current.remaining === null
          ? Math.floor(current.elapsed / 1000)
          : Math.ceil(current.remaining / 1000),
      );
      if (displayOnly) return;
      if (current.drift > 2000 && !driftReported && !offline) {
        driftReported = true;
        resync();
      }
      if (current.remaining === 0 && clock.timing.status === "in_progress")
        expire();
      if (
        !warned &&
        clock.timing.status === "in_progress" &&
        current.remaining !== null &&
        current.remaining > 0 &&
        current.remaining <= threshold * 60000
      ) {
        warned = true;
        try {
          sessionStorage.setItem(key, "1");
        } catch {}
        setWarning(true);
      }
    }
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [clock, displayOnly, expire, mode, offline, resync, sessionId, threshold]);
  return (
    <span className="stack" style={{ gap: "0.25rem" }}>
      <time
        className="exam-clock"
        aria-label={
          clock.timing.deadlineAt ? "Thời gian còn lại" : "Thời gian đã luyện"
        }
      >
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </time>
      {warning && seconds > 0 && (
        <small role="status">Còn dưới {threshold} phút</small>
      )}
    </span>
  );
}
