import { canonicalJson, sha256 } from "@/features/imports/content-write";
import type { AiSource } from "./ai-content";

export const promptVersion = "reading-explanation-v2";

export function isAutoApproveEnabled(
  env: Record<string, string | undefined> = process.env,
) {
  return env.AI_AUTO_APPROVE === "1";
}

export function resolveExplanationState(
  issues: readonly string[],
  autoApprove = isAutoApproveEnabled(),
): "approved" | "pending_review" | "needs_review" {
  if (issues.length > 0) return "needs_review";
  return autoApprove ? "approved" : "pending_review";
}

export function explanationKey(source: AiSource) {
  return sha256(canonicalJson({ source, language: "vi", promptVersion }));
}

export function reserveExplanationCost(
  config: {
    free: boolean;
    inputPrice: number;
    outputPrice: number;
    maxTokens: number;
  },
  inputBound: number,
  budget: number,
  spent: number,
) {
  if (config.free) return 0;
  const reserve =
    (inputBound * config.inputPrice + config.maxTokens * config.outputPrice) /
    1000000;
  if (
    !budget ||
    !config.inputPrice ||
    !config.outputPrice ||
    spent + reserve > budget
  )
    throw new Error("BUDGET");
  return reserve;
}
