/** Learner-facing Reading labels only; never use this for positions or IDs. */
export function readingNumber(n: number): number {
  return Number.isInteger(n) && n >= 1 && n <= 100 ? n + 100 : n;
}
