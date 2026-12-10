import type { SessionMode } from "./contract";
import type { Timing } from "./sync-contract";

export type ClockSample = {
  timing: Timing;
  mono: number;
  wall: number;
  transit: number;
};
export function sampleClock(timing: Timing, roundTrip = 0): ClockSample {
  return {
    timing,
    mono: performance.now(),
    wall: Date.now(),
    transit: Math.min(1000, roundTrip / 2),
  };
}
export function clockReading(
  sample: ClockSample,
  mono: number,
  wall: number,
  offline = false,
) {
  const monotonicElapsed = Math.max(0, mono - sample.mono);
  const wallElapsed = Math.max(0, wall - sample.wall);
  const drift = Math.abs(monotonicElapsed - wallElapsed);
  const elapsed =
    (offline ? Math.max(monotonicElapsed, wallElapsed) : monotonicElapsed) +
    sample.transit;
  const remaining = sample.timing.deadlineAt
    ? Math.max(
        0,
        Date.parse(sample.timing.deadlineAt) -
          Date.parse(sample.timing.serverNow) -
          elapsed,
      )
    : null;
  return {
    remaining,
    elapsed:
      sample.timing.elapsedMs +
      (sample.timing.status === "in_progress" ? elapsed : 0),
    drift,
  };
}
export const warningMinutes: Record<SessionMode, number> = {
  full_reading: 5,
  mini_reading: 3,
  practice: 1,
  wrong_retry: 1,
};
