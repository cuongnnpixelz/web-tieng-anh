export type Profile = {
  displayName: string;
  locale: "vi" | "en";
  readingGoal: number | null;
};

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function parseProfile(value: unknown): Profile | null {
  const input = record(value);
  if (
    !input ||
    Object.keys(input).some(
      (key) => !["displayName", "locale", "readingGoal"].includes(key),
    )
  )
    return null;
  const { displayName, locale, readingGoal = null } = input;
  if (
    typeof displayName !== "string" ||
    !displayName.trim() ||
    Array.from(displayName.trim()).length > 80 ||
    (locale !== "vi" && locale !== "en") ||
    (readingGoal !== null &&
      (typeof readingGoal !== "number" ||
        !Number.isInteger(readingGoal) ||
        readingGoal < 5 ||
        readingGoal > 495 ||
        readingGoal % 5 !== 0))
  )
    return null;
  return { displayName: displayName.trim(), locale, readingGoal };
}
