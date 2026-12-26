import type { ManifestEntry, Option } from "./contract";
import type { Part } from "@/features/imports/content-contract";

export function setAnswer(
  answers: Record<number, Option>,
  position: number,
  option: Option | null,
) {
  const next = { ...answers };
  if (option === null) delete next[position];
  else next[position] = option;
  return next;
}
export function setFlag(
  flags: ReadonlySet<number>,
  position: number,
  value: boolean,
) {
  const next = new Set(flags);
  if (value) next.add(position);
  else next.delete(position);
  return next;
}
export type NavigableEntry = {
  position: number;
  groupId: string | null;
  part?: Part;
};

export function move(
  manifest: readonly NavigableEntry[],
  position: number,
  target: "previous" | "next" | "first" | "last" | Part,
  options?: { byGroup?: boolean },
) {
  if (typeof target === "number")
    return manifest.find((entry) => entry.part === target)?.position;
  if (target === "first") return manifest[0]?.position;
  if (target === "last") return manifest.at(-1)?.position;
  const index = manifest.findIndex((entry) => entry.position === position);
  if (index < 0) return undefined;

  if (!options?.byGroup) {
    return manifest[index + (target === "next" ? 1 : -1)]?.position;
  }

  const currentGroup = manifest[index].groupId;
  if (target === "next") {
    let nextIndex = index + 1;
    if (currentGroup !== null) {
      while (
        nextIndex < manifest.length &&
        manifest[nextIndex].groupId === currentGroup
      ) {
        nextIndex++;
      }
    }
    return manifest[nextIndex]?.position;
  }

  let prevIndex = index - 1;
  if (currentGroup !== null) {
    while (prevIndex >= 0 && manifest[prevIndex].groupId === currentGroup) {
      prevIndex--;
    }
  }
  if (prevIndex < 0) return undefined;

  const targetGroup = manifest[prevIndex].groupId;
  if (targetGroup !== null) {
    while (prevIndex > 0 && manifest[prevIndex - 1].groupId === targetGroup) {
      prevIndex--;
    }
  }
  return manifest[prevIndex]?.position;
}
export function progress(
  manifest: ManifestEntry[],
  answers: Record<number, Option>,
) {
  const parts = {
    5: { answered: 0, total: 0 },
    6: { answered: 0, total: 0 },
    7: { answered: 0, total: 0 },
  };
  let answered = 0;
  for (const entry of manifest) {
    parts[entry.part].total++;
    if (answers[entry.position] !== undefined) {
      parts[entry.part].answered++;
      answered++;
    }
  }
  return { answered, unanswered: manifest.length - answered, parts };
}
export const windowKey = (entry: ManifestEntry) =>
  entry.groupId ?? entry.questionId;
