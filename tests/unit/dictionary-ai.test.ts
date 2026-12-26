import { afterEach, describe, expect, it, vi } from "vitest";
import demo from "../fixtures/dictionary-ai-demo.json";
vi.mock("server-only", () => ({}));
import {
  generateDictionaryEntry,
  validateDictionaryAi,
} from "@/features/dictionary/dictionary-ai";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
function configured(free = "1") {
  vi.stubEnv("AI_ALLOW_CONTENT", "1");
  vi.stubEnv("AI_GROQ_ENABLED", "1");
  vi.stubEnv("AI_GROQ_API_KEY", "TEST_DATA_NOT_A_REAL_KEY");
  vi.stubEnv("AI_GROQ_MODEL", "openai/gpt-oss-20b");
  vi.stubEnv("AI_GROQ_FREE_PLAN", free);
}
const input = {
  text: "DEMO",
  context: "This is DEMO / TEST DATA.",
  kind: "word" as const,
};
describe("dictionary AI isolation and validation", () => {
  it("normalizes optional pronunciation and proficiency data and rejects invalid CEFR", () => {
    expect(validateDictionaryAi(demo)).toMatchObject({
      source: "ai",
      ipaUs: null,
      ipaUk: null,
      cefr: null,
    });
    expect(
      validateDictionaryAi({
        ...demo,
        ipaUs: "/ˈdemoʊ/",
        ipaUk: "/ˈdeməʊ/",
        cefr: "B1",
      }),
    ).toMatchObject({
      source: "ai",
      ipaUs: "ˈdemoʊ",
      ipaUk: "ˈdeməʊ",
      cefr: "B1",
    });
    expect(() => validateDictionaryAi({ ...demo, cefr: "Z9" })).toThrow(
      "INVALID_JSON",
    );
  });
  it("rejects empty meanings and oversized lists", () => {
    expect(() => validateDictionaryAi({ ...demo, meaningVi: " " })).toThrow(
      "INVALID_JSON",
    );
    expect(() =>
      validateDictionaryAi({ ...demo, synonyms: Array(13).fill("DEMO") }),
    ).toThrow("INVALID_JSON");
  });
  it("refuses a paid configuration before any network call", async () => {
    configured("0");
    const network = vi.spyOn(globalThis, "fetch");
    await expect(generateDictionaryEntry(input)).rejects.toThrow(
      "PROVIDER_DISABLED",
    );
    expect(network).not.toHaveBeenCalled();
  });
  it("validates provider JSON and sends no answer-key contract", async () => {
    configured();
    const network = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(demo) } }],
          usage: { prompt_tokens: 200, completion_tokens: 300 },
        }),
      ),
    );
    expect(await generateDictionaryEntry(input)).toMatchObject({
      entry: { source: "ai" },
      inputTokens: 200,
      outputTokens: 300,
    });
    const body = JSON.parse(String(network.mock.calls[0][1]?.body));
    expect(body.messages[1].content).not.toContain("correctOption");
    expect(body.messages[1].content).not.toContain("suggestedAnswer");
    expect(body.reasoning_effort).toBe("low");
  });
  it("does not retry quota failures or switch providers", async () => {
    configured();
    const network = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("", { status: 429 }));
    await expect(generateDictionaryEntry(input)).rejects.toThrow("QUOTA");
    expect(network).toHaveBeenCalledTimes(1);
  });
  it("reports invalid JSON and network timeout without returning partial fields", async () => {
    configured();
    const network = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("not-json"));
    await expect(generateDictionaryEntry(input)).rejects.toThrow(
      "INVALID_JSON",
    );
    network.mockRejectedValue(new DOMException("timed out", "TimeoutError"));
    await expect(generateDictionaryEntry(input)).rejects.toThrow("TIMEOUT");
  });
});
