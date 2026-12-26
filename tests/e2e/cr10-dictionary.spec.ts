// CR10 adapter of dictionary.spec.ts: original assertions, isolated CR10 DB and evidence paths.
import {
  expect,
  test,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { Client, type QueryResultRow } from "pg";
import ts from "typescript";
import { waitForNativeStartBudget } from "./cr10-native-budget";
import {
  stageImport,
  saveDraft,
  validateVersion,
  publishVersion,
} from "../../src/features/imports/content-service";
import type { ContentPackage } from "../../src/features/imports/content-contract";
import type { Query } from "../../src/features/imports/content-write";
import type { Session, TestSummary } from "../../src/features/reading/contract";
import type {
  DictionaryScope,
  LookupResponse,
  VocabularyMutationResponse,
  VocabularyResponse,
} from "../../src/features/dictionary/dictionary-contract";

// Browser DOM harness for the real selection helper, not a native app/API test.
// React hooks are intentionally not invoked here; native flows are separate below.
async function selectionHarness(page: Page) {
  const source = await readFile(
    "src/features/dictionary/use-text-selection.ts",
    "utf8",
  );
  const parsed = ts.createSourceFile(
    "selection.ts",
    source,
    ts.ScriptTarget.ES2022,
  );
  const helperModule = ts.factory.updateSourceFile(
    parsed,
    parsed.statements.filter((statement) => !ts.isImportDeclaration(statement)),
  );
  const javascript = ts.transpileModule(
    ts.createPrinter().printFile(helperModule),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
      },
    },
  ).outputText;
  await page.setContent(`<!doctype html><html><head><style>
    body { margin: 16px; font: 18px sans-serif; color: CanvasText; background: Canvas; color-scheme: light dark; }
    #root { max-width: 100%; } td { padding: 8px; } mark { color: inherit; }
    </style></head><body><main id="root">
      <p class="question-prompt">DEMO: Cafe\u0301 equipment is available.</p>
      <div class="structured-content"><p id="evidence">Please use <mark data-evidence="demo-evidence">the north entrance</mark> today.</p>
      <table><tbody><tr><td id="cell">Office equipment</td><td>Booking desk</td></tr></tbody></table></div>
      <p data-dictionary-text id="interactive">Open <button>answer control</button> now.</p>
      <input aria-label="Answer" value="unchanged">
      <p data-dictionary-ui data-dictionary-text id="popup">Dictionary UI must be ignored</p>
      <p data-dictionary-text id="long"></p>
    </main><p data-dictionary-text id="outside">Outside content</p></body></html>`);
  await page.evaluate(async (compiled) => {
    const url = URL.createObjectURL(
      new Blob([compiled], { type: "text/javascript" }),
    );
    const selectionModule = await import(url);
    Object.assign(window, {
      dictionarySelectionUnderTest: selectionModule.readTextSelection,
    });
    URL.revokeObjectURL(url);
  }, javascript);
}

async function selectText(page: Page, selector: string, text?: string) {
  return page.evaluate(
    ({ selector, text }) => {
      const element = document.querySelector(selector)!;
      const all = element.textContent ?? "";
      const start = text === undefined ? 0 : all.indexOf(text);
      if (start < 0) throw new Error("DEMO selection not found");
      const end = text === undefined ? all.length : start + text.length;
      const walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let position = 0;
      let startPoint: [Node, number] | undefined;
      let endPoint: [Node, number] | undefined;
      while (walk.nextNode()) {
        const node = walk.currentNode;
        const length = node.textContent?.length ?? 0;
        if (!startPoint && start <= position + length)
          startPoint = [node, start - position];
        if (end <= position + length) {
          endPoint = [node, end - position];
          break;
        }
        position += length;
      }
      if (!startPoint || !endPoint) throw new Error("DEMO range missing");
      const range = document.createRange();
      range.setStart(...startPoint);
      range.setEnd(...endPoint);
      const selected = window.getSelection()!;
      selected.removeAllRanges();
      selected.addRange(range);
      const reader = (
        window as unknown as {
          dictionarySelectionUnderTest: (root: HTMLElement) => {
            term: string;
            context: string;
            range: Range;
            rect: { left: number; right: number };
          } | null;
        }
      ).dictionarySelectionUnderTest;
      const result = reader(document.querySelector<HTMLElement>("#root")!);
      return result
        ? {
            term: result.term,
            context: result.context,
            rangeText: result.range.toString(),
          }
        : null;
    },
    { selector, text },
  );
}

test.describe("DOM selection helper harness — no native API/provider claims", () => {
  test("keeps selections spanning evidence nodes without changing controls or evidence", async ({
    page,
  }) => {
    await selectionHarness(page);
    const evidence = page.locator("[data-evidence]");
    const before = await evidence.evaluate((element) => element.outerHTML);
    expect(
      await selectText(page, "#evidence", "use the north entrance"),
    ).toMatchObject({
      term: "use the north entrance",
      context: "Please use the north entrance today.",
      rangeText: "use the north entrance",
    });
    await expect(page.getByLabel("Answer")).toHaveValue("unchanged");
    expect(await evidence.evaluate((element) => element.outerHTML)).toBe(
      before,
    );
  });

  test("handles table text at mobile width in dark mode without overflow or answer mutation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: "dark" });
    await selectionHarness(page);
    expect(await selectText(page, "#cell", "equipment")).toMatchObject({
      term: "equipment",
      context: "Office equipment",
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    await expect(page.getByLabel("Answer")).toHaveValue("unchanged");
    await expect(page.locator("[data-evidence]")).toHaveText(
      "the north entrance",
    );
  });

  test("normalizes NFC and rejects selections through controls, popup UI and outside scope", async ({
    page,
  }) => {
    await selectionHarness(page);
    expect(
      await selectText(page, ".question-prompt", "Cafe\u0301"),
    ).toMatchObject({ term: "Café" });
    expect(await selectText(page, "#interactive")).toBeNull();
    expect(await selectText(page, "#popup")).toBeNull();
    expect(await selectText(page, "#outside")).toBeNull();
    await page.locator("#long").evaluate((element) => {
      element.textContent = "x".repeat(2001);
    });
    expect(await selectText(page, "#long")).toBeNull();
    await page.locator("#long").evaluate((element) => {
      element.textContent = "... — !!!";
    });
    expect(await selectText(page, "#long")).toBeNull();
  });
});

// Native tests use only the new isolated CR09 database identified by this file.
// They never reset, truncate, delete databases, or load the personal .env file.
type IsolatedConfig = { dbName: string; owner: string; app: string };
type FixtureSummary = Pick<TestSummary, "id" | "slug" | "versionId"> & {
  miniPresets: { id: string }[];
};
let fixture: FixtureSummary;
const runId = randomUUID().slice(0, 8);
const library: DictionaryScope = { scope: "library" };
const baseURL = process.env.CR10_BASE_URL ?? "http://127.0.0.1:3160";

async function isolatedConfig() {
  const config = JSON.parse(
    await readFile(
      process.env.CR10_ENV_FILE ?? ".local-run/cr10-test-env.json",
      "utf8",
    ),
  ) as IsolatedConfig;
  if (!/^reading_cr10_[a-z0-9_]+$/i.test(config.dbName))
    throw new Error(
      "CR09 fixture writes require a dedicated reading_cr10_ database.",
    );
  for (const connection of [config.owner, config.app]) {
    const address = new URL(connection);
    if (
      !["localhost", "127.0.0.1", "[::1]"].includes(address.hostname) ||
      decodeURIComponent(address.pathname.slice(1)) !== config.dbName
    ) {
      throw new Error("CR09 fixture database identity/loopback check failed.");
    }
  }
  return config;
}

async function seedNativeFixture(
  request: APIRequestContext,
  suffix = "",
  officeEquipment = "Office equipment",
) {
  const config = await isolatedConfig();
  const source = JSON.parse(
    await readFile("templates/reading-import-example.json", "utf8"),
  ) as ContentPackage;
  source.test.slug = "demo-cr09-dictionary-" + runId + suffix;
  source.test.title = "DEMO / TEST DATA — Dictionary " + runId + suffix;
  source.test.isDemo = true;
  source.questions[0].prompt = "The equipment room is ___ than the old one.";
  source.questions[1].prompt =
    "A staff member will ___ new visitors at the booking desk.";
  const table = source.passages.find((item) => item.id === "p71single")!
    .blocks[0];
  if (table.kind !== "table") throw new Error("Expected DEMO table");
  table.headers.push("Equipment");
  table.rows[0].push(officeEquipment);
  table.rows[1].push("Booking desk");
  // Keep authored explanations so native selection never starts explanation AI.
  for (const question of source.questions)
    question.explanation ||= "DEMO / TEST DATA — authored explanation.";
  source.questions.find((question) => question.id === "q7")!.vocabulary = [
    {
      term: "entrance",
      meaningVi: "DEMO / TEST DATA — lối vào",
      context: "Please use the north entrance.",
    },
  ];
  const db = new Client({ connectionString: config.owner });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SET LOCAL ROLE reading_author");
    await db.query("SET LOCAL reading.personal_access = 'on'");
    const {
      rows: [actor],
    } = await db.query<{ id: string }>(
      "SELECT reading.initialize_personal_actor(NULL) AS id",
    );
    const query: Query = async <T>(sql: string, args?: unknown[]) =>
      db.query<T & QueryResultRow>(sql, args);
    const staged = await stageImport(
      query,
      actor.id,
      randomUUID(),
      Buffer.from(JSON.stringify(source)),
      source,
      null,
    );
    const draft = await saveDraft(query, actor.id, staged.id);
    await validateVersion(query, actor.id, draft.id, draft.revision);
    await publishVersion(
      query,
      actor.id,
      draft.id,
      draft.revision,
      randomUUID(),
    );
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    await db.end();
  }
  const response = await request.get("/api/v1/tests");
  expect(response.ok()).toBeTruthy();
  const catalog = (await response.json()) as { items: FixtureSummary[] };
  const entry = catalog.items.find((item) => item.slug === source.test.slug);
  if (!entry)
    throw new Error("Published CR09 DEMO is missing from isolated catalog");
  return entry;
}

async function mutationHeaders(request: APIRequestContext, key = randomUUID()) {
  const response = await request.get("/api/v1/exam-sessions/csrf");
  expect(response.status()).toBe(200);
  const { csrfToken } = (await response.json()) as { csrfToken: string };
  return {
    Origin: new URL(baseURL).origin,
    "X-CSRF-Token": csrfToken,
    "Idempotency-Key": key,
  };
}

async function vocabulary(
  request: APIRequestContext,
  data: unknown,
  key = randomUUID(),
) {
  return request.post("/api/v1/vocabulary", {
    headers: await mutationHeaders(request, key),
    data,
  });
}

async function completedDictionaryGenerations(text: string) {
  const config = await isolatedConfig();
  const db = new Client({ connectionString: config.owner });
  await db.connect();
  try {
    const {
      rows: [usage],
    } = await db.query<{ completed: number; attempts: number }>(
      `SELECT count(*) FILTER (WHERE u.state='completed')::int AS completed,
        count(*) FILTER (WHERE u.state<>'cache_hit')::int AS attempts
       FROM reading.dictionary_usage u JOIN reading.dict_translation_cache c USING(cache_key)
       WHERE c.payload->>'term'=$1 AND u.provider='mock'`,
      [text],
    );
    return usage;
  } finally {
    await db.end();
  }
}

async function demoScreenshot(page: Page, filename: string) {
  const directory =
    (process.env.CR10_EVIDENCE_DIR ?? "artifacts/CR10/browser") + "/dictionary";
  await mkdir(directory, { recursive: true });
  await page.screenshot({
    path: directory + "/" + filename,
    fullPage: true,
    animations: "disabled",
  });
}

async function lookup(request: APIRequestContext, data: unknown) {
  return request.post("/api/v1/dictionary/lookup", {
    headers: await mutationHeaders(request),
    data,
  });
}

async function startDemo(
  request: APIRequestContext,
  mode: "practice" | "mini_reading" = "practice",
  entry = fixture,
) {
  const data =
    mode === "practice"
      ? {
          testId: entry.id,
          versionId: entry.versionId,
          mode,
          partNumbers: [5, 6, 7],
          durationMinutes: null,
        }
      : {
          testId: entry.id,
          versionId: entry.versionId,
          mode,
          presetId: entry.miniPresets[0].id,
        };
  const response = await request.post("/api/v1/exam-sessions", {
    headers: await mutationHeaders(request),
    data,
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as Session;
}

async function finishDemo(request: APIRequestContext, session: Session) {
  const writerId = randomUUID();
  const path = "/api/v1/exam-sessions/" + session.id;
  const claimed = await request.put(path + "/writer", {
    headers: await mutationHeaders(request),
    data: { writerId, action: "claim" },
  });
  expect(claimed.status()).toBe(200);
  const current = (await (await request.get(path)).json()) as Session;
  const submitted = await request.post(path + "/submit", {
    headers: await mutationHeaders(request),
    data: { writerId, baseRevision: current.revision },
  });
  expect(submitted.ok()).toBeTruthy();
  await expect
    .poll(async () =>
      (await request.get("/api/v1/results/" + session.id)).status(),
    )
    .toBe(200);
}

async function selectApplicationText(
  element: Locator,
  text: string,
  byMouse = false,
) {
  await element.scrollIntoViewIfNeeded();
  const bounds = await element.evaluate(
    (element, { text, byMouse }) => {
      const content = element.textContent ?? "";
      const start = content.indexOf(text);
      if (start < 0) throw new Error("Missing native DEMO selection");
      const end = start + text.length;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let offset = 0;
      let begun = false;
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const next = offset + (node.textContent?.length ?? 0);
        if (!begun && start >= offset && start < next) {
          range.setStart(node, start - offset);
          begun = true;
        }
        if (begun && end <= next) {
          range.setEnd(node, end - offset);
          break;
        }
        offset = next;
      }
      if (byMouse) {
        const start = range.cloneRange();
        start.setEnd(range.startContainer, range.startOffset + 1);
        const end = range.cloneRange();
        end.setStart(range.endContainer, range.endOffset - 1);
        const first = start.getBoundingClientRect();
        const last = end.getBoundingClientRect();
        return {
          x1: first.left + 0.25,
          y1: first.top + first.height / 2,
          x2: last.right - 0.25,
          y2: last.top + last.height / 2,
        };
      }
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      document.dispatchEvent(new Event("selectionchange"));
      document.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      return null;
    },
    { text, byMouse },
  );
  if (bounds) {
    const { mouse } = element.page();
    await mouse.move(bounds.x1, bounds.y1);
    await mouse.down();
    await mouse.move(bounds.x2, bounds.y2, { steps: 12 });
    await mouse.up();
  }
}

test.describe("Native isolated app — mock DEMO provider only", () => {
  const pageErrors = new WeakMap<Page, string[]>();
  test.beforeEach(async ({ page }) => {
    const errors: string[] = [];
    pageErrors.set(page, errors);
    page.on("pageerror", (error) => errors.push(error.message));
  });
  test.afterEach(async ({ page }) => {
    expect(pageErrors.get(page) ?? []).toEqual([]);
  });
  test.beforeEach(async () => {
    await waitForNativeStartBudget();
  });
  test.beforeAll(async ({ request }) => {
    fixture = await seedNativeFixture(request);
  });

  test("lookup distinguishes local miss, DEMO generation, durable hit and changed context", async ({
    request,
  }) => {
    const text = "demoword" + runId;
    const query = {
      text,
      context: "DEMO inventory context " + runId,
      scope: library,
    };
    const missing = await lookup(request, { ...query, generate: false });
    expect(missing.status()).toBe(200);
    expect(await missing.json()).toMatchObject({
      status: "not_found",
      entry: null,
      cacheHit: false,
    });
    const generated = await lookup(request, { ...query, generate: true });
    expect(generated.status()).toBe(200);
    const first = (await generated.json()) as LookupResponse;
    expect(first).toMatchObject({
      status: "ready",
      cacheHit: false,
      entry: { source: "ai", ipaUs: null, ipaUk: null, cefr: null },
    });
    const demo = JSON.parse(
      await readFile("tests/fixtures/dictionary-ai-demo.json", "utf8"),
    ) as { meaningVi: string; toeicTip: string };
    expect(first.entry?.meaningVi).toBe(demo.meaningVi);
    expect(first.entry?.toeicTip).toMatch(/DEMO|TEST DATA/);
    const cached = await lookup(request, { ...query, generate: false });
    expect(cached.status()).toBe(200);
    expect(await cached.json()).toMatchObject({
      status: "ready",
      cacheHit: true,
      entry: first.entry,
    });
    const changed = await lookup(request, {
      ...query,
      context: "DEMO different context " + runId,
      generate: false,
    });
    expect(changed.status()).toBe(200);
    expect(await changed.json()).toMatchObject({
      status: "ready",
      cacheHit: true,
      entry: first.entry,
    });
    const changedCase = await lookup(request, {
      ...query,
      text: text.toUpperCase(),
      context: "DEMO uppercase context " + runId,
      generate: false,
    });
    expect(changedCase.status()).toBe(200);
    expect(await changedCase.json()).toMatchObject({
      status: "ready",
      cacheHit: true,
      entry: first.entry,
    });
    const localSession = await startDemo(request);
    const local = await lookup(request, {
      text: "entrance",
      context: "Please use the north entrance.",
      generate: false,
      scope: { scope: "practice", id: localSession.id, position: 9 },
    });
    expect(local.status()).toBe(200);
    expect(await local.json()).toMatchObject({
      status: "ready",
      entry: {
        source: "local",
        meaningVi: "DEMO / TEST DATA — lối vào",
        ipaUs: null,
        cefr: null,
      },
      source: { versionId: fixture.versionId },
    });
    const phrase = {
      text: "DEMO booking phrase " + runId,
      kind: "phrase",
      context: "DEMO phrase context " + runId,
      scope: library,
      generate: true,
    };
    // One CSRF bootstrap avoids racing cookie rotation instead of cache claims.
    const headers = await mutationHeaders(request);
    const raced = await Promise.all(
      [0, 1].map(() =>
        request.post("/api/v1/dictionary/lookup", {
          headers: { ...headers, "Idempotency-Key": randomUUID() },
          data: phrase,
        }),
      ),
    );
    expect(raced.some((response) => response.status() === 200)).toBe(true);
    for (const response of raced) {
      expect([200, 409]).toContain(response.status());
      const body = await response.json();
      if (response.status() === 200)
        expect(body).toMatchObject({
          status: "ready",
          entry: { term: phrase.text, meaningVi: demo.meaningVi },
        });
      else expect(["LOOKUP_RUNNING", "DICTIONARY_BUSY"]).toContain(body.code);
    }
    expect(await completedDictionaryGenerations(phrase.text)).toEqual({
      completed: 1,
      attempts: 1,
    });
    const phraseHit = await lookup(request, { ...phrase, generate: false });
    expect(phraseHit.status()).toBe(200);
    expect(await phraseHit.json()).toMatchObject({
      status: "ready",
      cacheHit: true,
    });
    const phraseChangedContext = await lookup(request, {
      ...phrase,
      context: "DEMO different phrase context " + runId,
      generate: false,
    });
    expect(phraseChangedContext.status()).toBe(200);
    expect(await phraseChangedContext.json()).toMatchObject({
      status: "not_found",
      cacheHit: false,
    });
    const sentence = await lookup(request, {
      text: "DEMO equipment is available for " + runId + ".",
      kind: "sentence",
      context: "DEMO sentence context " + runId,
      scope: library,
      generate: true,
    });
    expect(sentence.status()).toBe(200);
    expect(await sentence.json()).toMatchObject({
      status: "ready",
      cacheHit: false,
      entry: {
        source: "ai",
        meaningVi: demo.meaningVi,
        ipaUs: null,
        cefr: null,
      },
    });
  });

  test("native routes reject hostile structural input and missing CSRF without generation", async ({
    request,
  }) => {
    for (const body of [
      { text: "equipment", scope: library, correctOption: 1 },
      { text: "equipment\u0000", scope: library },
      { text: "x".repeat(2001), scope: library },
      { text: "equipment", scope: { scope: "library", id: randomUUID() } },
    ]) {
      const response = await lookup(request, body);
      expect([400, 422]).toContain(response.status());
    }
    for (const action of ["__proto__", "constructor", "toString"]) {
      const response = await vocabulary(request, { action, scope: library });
      expect([400, 422]).toContain(response.status());
    }
    const unexpectedProvider = await vocabulary(request, {
      action: "save",
      scope: library,
      text: "DEMO rejected provider metadata " + runId,
      provider: "deepseek",
    });
    expect([400, 422]).toContain(unexpectedProvider.status());
    const noCsrf = await request.post("/api/v1/dictionary/lookup", {
      data: { text: "equipment", scope: library, generate: false },
    });
    expect(noCsrf.status()).toBe(403);
    expect(await noCsrf.json()).toMatchObject({ code: "CSRF_FAILED" });
  });

  test("saved words, collection membership and SRS retries are deduplicated", async ({
    request,
  }) => {
    const collection = await vocabulary(request, {
      action: "collection",
      scope: library,
      name: "DEMO collection " + runId,
    });
    expect(collection.status()).toBe(200);
    const { id: collectionId } =
      (await collection.json()) as VocabularyMutationResponse;
    const text = "democard" + runId;
    const action = {
      action: "save",
      scope: library,
      text,
      meaningVi: "DEMO meaning",
      note: "DEMO initial",
      collectionId,
    };
    const key = randomUUID();
    const saved = await vocabulary(request, action, key);
    expect(saved.status()).toBe(200);
    const first = (await saved.json()) as VocabularyMutationResponse;
    const repeated = await vocabulary(request, action, key);
    expect(repeated.status()).toBe(200);
    expect(await repeated.json()).toMatchObject({ id: first.id });
    const duplicate = await vocabulary(request, action);
    expect(duplicate.status()).toBe(200);
    expect(await duplicate.json()).toMatchObject({ id: first.id });
    const renamedName = "DEMO renamed collection " + runId;
    const renamed = await vocabulary(request, {
      action: "collection",
      scope: library,
      id: collectionId,
      name: renamedName,
    });
    expect(renamed.status()).toBe(200);
    expect(await renamed.json()).toMatchObject({
      accepted: true,
      id: collectionId,
    });
    const edit = await vocabulary(request, {
      action: "update",
      scope: library,
      id: first.id,
      note: "DEMO edited",
      meaningVi: "DEMO edited meaning",
    });
    expect(edit.status()).toBe(200);
    const list = await request.get(
      "/api/v1/vocabulary?scope=library&q=" + text,
    );
    expect(list.status()).toBe(200);
    const result = (await list.json()) as VocabularyResponse;
    expect(result.items).toHaveLength(1);
    const item = result.items[0];
    expect(item).toMatchObject({
      id: first.id,
      note: "DEMO edited",
      meaningVi: "DEMO edited meaning",
    });
    expect(item.collectionIds.filter((id) => id === collectionId)).toHaveLength(
      1,
    );
    expect(
      result.collections.filter((item) => item.id === collectionId),
    ).toHaveLength(1);
    expect(
      result.collections.find((item) => item.id === collectionId)?.name,
    ).toBe(renamedName);
    expect(
      result.collections.some(
        (item) => item.name === "DEMO collection " + runId,
      ),
    ).toBe(false);
    const inRenamedCollection = await request.get(
      "/api/v1/vocabulary?scope=library&q=" +
        text +
        "&collectionId=" +
        collectionId,
    );
    expect(inRenamedCollection.status()).toBe(200);
    const grouped = (await inRenamedCollection.json()) as VocabularyResponse;
    expect(grouped.items.map((word) => word.id)).toEqual([first.id]);
    const reviewKey = randomUUID();
    const review = {
      action: "review",
      scope: library,
      id: item.id,
      revision: item.revision,
      grade: 2,
    };
    const graded = await vocabulary(request, review, reviewKey);
    expect(graded.status()).toBe(200);
    const replay = await vocabulary(request, review, reviewKey);
    expect(replay.status()).toBe(200);
    expect(await replay.json()).toEqual(await graded.json());
    const stale = await vocabulary(request, review);
    expect(stale.status()).toBe(409);
    const mismatched = await vocabulary(
      request,
      { ...review, grade: 0 },
      reviewKey,
    );
    expect(mismatched.status()).toBe(409);
    const after = (await (
      await request.get("/api/v1/vocabulary?scope=library&q=" + text)
    ).json()) as VocabularyResponse;
    expect(after.items[0].repetitions).toBe(item.repetitions + 1);
    expect(after.items[0].revision).toBe(item.revision + 1);
  });

  test("native option double-click preserves no answer and a previously selected answer; mobile popup clamps and closes", async ({
    page,
  }) => {
    const alternateMeaning = "DEMO / TEST DATA — nghĩa thứ hai";
    const generation: boolean[] = [];
    await page.route("**/api/v1/dictionary/lookup", async (route) => {
      const generate = route.request().postDataJSON().generate as boolean;
      generation.push(generate);
      if (!generate) return route.continue();
      const response = await route.fetch();
      const result = (await response.json()) as LookupResponse;
      if (!result.entry) return route.fulfill({ response });
      await route.fulfill({
        response,
        json: {
          ...result,
          entry: { ...result.entry, otherMeanings: [alternateMeaning] },
        },
      });
    });
    const session = await startDemo(page.request);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/exam/" + session.id);
    const text = page
      .locator(".exam-option-content > span:first-child")
      .filter({ hasText: /^quiet$/ });
    await expect(text).toBeVisible();
    await text.dblclick({ delay: 80 });
    const popup = page.getByRole("dialog", { name: "Từ điển thông minh" });
    await expect(popup).toBeVisible();
    const ai = popup.getByRole("button", { name: "Tra bằng AI", exact: true });
    await expect(ai).toBeVisible();
    expect(generation).toEqual([false]);
    await ai.click();
    const meaning = popup.locator(".dictionary-definition");
    const save = popup.getByRole("button", { name: "Thêm vào giỏ" });
    await expect(meaning).toBeInViewport({ ratio: 1 });
    await expect(save).toBeInViewport({ ratio: 1 });
    expect(generation).toEqual([false, true]);
    await expect(popup.getByRole("tablist")).toHaveCount(0);
    await expect(
      popup.getByRole("heading", { name: "Ví dụ", exact: true }),
    ).toBeAttached();
    await demoScreenshot(page, "dictionary-native-popup-390-dark.png");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(save).toBeInViewport({ ratio: 1 });
    await demoScreenshot(page, "dictionary-bye-flow-mobile-light.png");
    const alternate = popup.getByRole("button", { name: alternateMeaning });
    await alternate.click();
    await expect(alternate).toHaveAttribute("aria-pressed", "true");
    await expect(popup.getByLabel("Nghĩa cá nhân")).toHaveValue(
      alternateMeaning,
    );
    await alternate.click();
    await expect(alternate).toHaveAttribute("aria-pressed", "false");
    await expect(popup.getByLabel("Nghĩa cá nhân")).toHaveValue(
      await meaning.innerText(),
    );
    const editMeaning = popup.getByRole("button", { name: "Sửa", exact: true });
    await editMeaning.click();
    await expect(popup.getByLabel("Nghĩa cá nhân")).toBeFocused();
    await expect(popup.getByLabel("Nghĩa cá nhân")).toBeInViewport({
      ratio: 1,
    });
    await expect(save).toBeInViewport({ ratio: 1 });
    await expect(page.locator("input[type='radio']:checked")).toHaveCount(0);
    const before = (await (
      await page.request.get("/api/v1/exam-sessions/" + session.id)
    ).json()) as Session;
    expect(before.answers).toEqual({});
    const box = await popup.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390.5);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844.5);
    await page.keyboard.press("Escape");
    await expect(popup).toHaveCount(0);
    await page.getByRole("radio").nth(1).check();
    await expect
      .poll(
        async () =>
          (
            (await (
              await page.request.get("/api/v1/exam-sessions/" + session.id)
            ).json()) as Session
          ).answers[1],
      )
      .toBe(2);
    await text.dblclick({ delay: 80 });
    await expect(popup).toBeVisible();
    await expect(meaning.or(ai)).toBeVisible();
    expect(generation).toEqual([false, true, false]);
    await expect(page.getByRole("radio").nth(1)).toBeChecked();
    expect(
      (
        (await (
          await page.request.get("/api/v1/exam-sessions/" + session.id)
        ).json()) as Session
      ).answers[1],
    ).toBe(2);
    await page.keyboard.press("Escape");
    await expect(text).toHaveText("quiet");
  });

  test("native table lookup saves a verified highlight without changing answers or evidence markup", async ({
    page,
  }) => {
    const phrase = "Office equipment " + runId;
    const popupFixture = await seedNativeFixture(
      page.request,
      "-popup",
      phrase,
    );
    const session = await startDemo(page.request, "practice", popupFixture);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/exam/" + session.id);
    await page
      .getByRole("button", { name: "Danh sách câu", exact: true })
      .click();
    await page.getByRole("button", { name: /^Câu 107,/ }).click();
    const cell = page.getByRole("cell", {
      name: phrase,
      exact: true,
    });
    await expect(cell).toBeVisible();
    const readAnswers = async () =>
      (
        (await (
          await page.request.get("/api/v1/exam-sessions/" + session.id)
        ).json()) as Session
      ).answers;
    const before = await readAnswers();
    const marks = await page
      .locator("[data-evidence]")
      .evaluateAll((elements) => elements.map((element) => element.outerHTML));
    await selectApplicationText(cell, phrase);
    const trigger = page.getByRole("button", { name: "Tra vùng chữ đã chọn" });
    await expect(trigger).toBeVisible();
    await expect(page.getByTestId("dictionary-popup")).toHaveCount(0);
    await trigger.click();
    const popup = page.getByRole("dialog", { name: "Từ điển thông minh" });
    await expect(popup).toBeVisible();
    const definition = popup.locator(".dictionary-definition");
    const ai = popup.getByRole("button", { name: "Tra bằng AI", exact: true });
    await expect(definition.or(ai)).toBeVisible();
    if (await ai.isVisible()) await ai.click();
    await expect(definition).toBeVisible();
    await expect(
      popup.getByRole("heading", { name: phrase, exact: true }),
    ).toBeVisible();
    await demoScreenshot(page, "dictionary-bye-flow-desktop-light.png");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(
      popup.getByRole("button", { name: "Thêm vào giỏ" }),
    ).toBeInViewport();
    await demoScreenshot(page, "dictionary-bye-flow-desktop-dark.png");
    const collectionName = "DEMO Part 7 " + runId;
    await popup.getByText("Bộ từ mới", { exact: true }).click();
    await popup.getByLabel("Tên bộ từ mới").fill(collectionName);
    await popup.getByRole("button", { name: "Tạo bộ từ" }).click();
    const collection = popup.getByRole("combobox", {
      name: "Bộ từ",
      exact: true,
    });
    const collectionOption = collection.getByRole("option", {
      name: collectionName,
    });
    await expect(collectionOption).toBeAttached();
    const collectionId = await collectionOption.getAttribute("value");
    expect(collectionId).toBeTruthy();
    await expect(collection).toHaveValue(collectionId!);
    await popup.getByRole("button", { name: "Sửa", exact: true }).click();
    await popup.getByLabel("Nghĩa cá nhân").fill("DEMO table meaning " + runId);
    await popup.getByRole("button", { name: "Thêm vào bộ từ" }).click();
    await expect(
      popup.getByText("Đã lưu từ vào giỏ từ vựng.", { exact: true }),
    ).toBeVisible();
    await popup.getByRole("button", { name: "Tô sáng", exact: true }).click();
    await expect(
      popup.getByText("Đã lưu tô sáng.", { exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".dictionary-surface")).toHaveAttribute(
      "data-dictionary-highlight-count",
      /[1-9]/,
    );
    await cell.scrollIntoViewIfNeeded();
    await demoScreenshot(page, "dictionary-native-table-highlight.png");
    expect(await readAnswers()).toEqual(before);
    expect(
      await page
        .locator("[data-evidence]")
        .evaluateAll((elements) =>
          elements.map((element) => element.outerHTML),
        ),
    ).toEqual(marks);
    const saved = (await (
      await page.request.get(
        "/api/v1/vocabulary?scope=practice&id=" + session.id + "&position=7",
      )
    ).json()) as VocabularyResponse;
    expect(
      saved.highlights.some(
        (highlight) =>
          highlight.term.toLowerCase() === phrase.toLowerCase() &&
          highlight.source.versionId === session.versionId,
      ),
    ).toBe(true);
    expect(
      saved.items.find(
        (item) => item.term.toLowerCase() === phrase.toLowerCase(),
      ),
    ).toMatchObject({
      meaningVi: "DEMO table meaning " + runId,
      collectionIds: expect.arrayContaining([collectionId]),
      source: { part: 7, versionId: session.versionId },
    });
  });

  test("native vocabulary basket adds, deduplicates, edits, groups and reviews a flashcard", async ({
    page,
  }) => {
    const text = "demoui" + runId;
    const name = "DEMO UI collection " + runId;
    await page.goto("/dashboard/vocabulary");
    const basket = page.getByRole("region", { name: "Giỏ từ vựng thông minh" });
    await expect(basket).toBeVisible();
    await basket.getByLabel("Từ / cụm từ / câu", { exact: true }).fill(text);
    await basket
      .getByLabel("Nghĩa của bạn", { exact: true })
      .fill("DEMO UI meaning");
    await basket
      .getByRole("button", { name: "Thêm vào giỏ", exact: true })
      .click();
    const item = basket
      .getByTestId("vocabulary-item")
      .filter({ has: page.getByRole("heading", { name: text, exact: true }) });
    await expect(item).toHaveCount(1);
    await basket.getByLabel("Từ / cụm từ / câu", { exact: true }).fill(text);
    await basket
      .getByRole("button", { name: "Thêm vào giỏ", exact: true })
      .click();
    await expect(
      basket.getByLabel("Từ / cụm từ / câu", { exact: true }),
    ).toHaveValue("");
    await expect(item).toHaveCount(1);
    await basket.getByLabel("Tên bộ từ mới", { exact: true }).fill(name);
    await basket
      .getByRole("button", { name: "Tạo bộ từ", exact: true })
      .click();
    await expect(
      basket.getByLabel("Tên bộ từ mới", { exact: true }),
    ).toHaveValue("");
    await item
      .getByLabel("Bộ từ cho " + text, { exact: true })
      .selectOption({ label: name });
    await item
      .getByRole("button", { name: "Thêm vào bộ", exact: true })
      .click();
    await expect(
      item.getByRole("button", {
        name: `Bỏ ${text} khỏi ${name}`,
        exact: true,
      }),
    ).toHaveCount(1);
    await item.getByText("Sửa từ " + text, { exact: true }).click();
    await item
      .getByLabel("Nghĩa cá nhân: " + text, { exact: true })
      .fill("DEMO UI edited meaning");
    await item
      .getByLabel("Ghi chú: " + text, { exact: true })
      .fill("DEMO UI note");
    await item
      .getByRole("button", { name: "Lưu chỉnh sửa", exact: true })
      .click();
    await expect(
      item.locator("p").filter({ hasText: /^DEMO UI edited meaning$/ }),
    ).toBeVisible();
    await expect(
      item.locator("p").filter({ hasText: /^DEMO UI note$/ }),
    ).toBeVisible();
    await basket.getByLabel("Tìm từ", { exact: true }).fill(text);
    await basket
      .getByLabel("Lọc bộ từ", { exact: true })
      .selectOption({ label: name });
    await expect(item).toHaveCount(1);
    const before = (await (
      await page.request.get("/api/v1/vocabulary?scope=library&q=" + text)
    ).json()) as VocabularyResponse;
    expect(before.items).toHaveLength(1);
    expect(before.items[0].meaningVi).toBe("DEMO UI edited meaning");
    expect(before.items[0].note).toBe("DEMO UI note");
    await demoScreenshot(page, "dictionary-native-vocabulary-basket.png");
    await basket
      .getByRole("button", { name: "Học flashcard", exact: true })
      .click();
    await expect(
      basket
        .getByTestId("vocabulary-flashcard")
        .getByRole("heading", { name: text, exact: true }),
    ).toBeVisible();
    await basket.getByRole("button", { name: "Lật thẻ", exact: true }).click();
    await expect(basket.getByTestId("flashcard-back")).toContainText(
      "DEMO UI edited meaning",
    );
    await basket.getByRole("button", { name: "Nhớ", exact: true }).click();
    await expect(
      basket.getByRole("heading", {
        name: "Đã ôn xong danh sách này",
        exact: true,
      }),
    ).toBeVisible();
    const after = (await (
      await page.request.get("/api/v1/vocabulary?scope=library&q=" + text)
    ).json()) as VocabularyResponse;
    expect(after.items).toHaveLength(1);
    expect(after.items[0].repetitions).toBe(before.items[0].repetitions + 1);
  });

  test("a saved word appears in every verified source and keeps one review card", async ({
    page,
  }) => {
    const first = await startDemo(page.request);
    const otherTest = await seedNativeFixture(page.request, "-second");
    const second = await startDemo(page.request, "practice", otherTest);
    const save = async (session: Session, position: number) => {
      const result = await vocabulary(page.request, {
        action: "save",
        text: "equipment",
        context: position === 7 ? "Office equipment" : "The equipment room is",
        meaningVi: "DEMO",
        scope: { scope: "practice", id: session.id, position },
      });
      expect(
        result.ok(),
        `save at position ${position}: ${await result.text()}`,
      ).toBeTruthy();
      return ((await result.json()) as { id: string }).id;
    };
    const word = await save(first, 1);
    expect(await save(first, 7)).toBe(word);
    expect(await save(second, 1)).toBe(word);
    expect(await save(second, 1)).toBe(word);
    for (const [testId, part] of [
      [fixture.id, "5"],
      [fixture.id, "7"],
      [otherTest.id, "5"],
    ]) {
      const params = new URLSearchParams({
        sourceTest: testId,
        sourcePart: part,
        q: "equipment",
        sourceGroups: "true",
      });
      const result = await page.request.get("/api/v1/vocabulary?" + params);
      expect(result.ok()).toBeTruthy();
      const payload = (await result.json()) as VocabularyResponse;
      expect(payload.items.map((item) => item.id)).toEqual([word]);
      expect(
        payload.sourceGroups?.tests.find((group) => group.id === testId)?.parts,
      ).toContainEqual({ part: Number(part), total: 1 });
    }
    await page.goto(
      `/dashboard/vocabulary?sourceTest=${fixture.id}&sourcePart=7`,
    );
    await expect(
      page.getByRole("button", { name: /^Part 7 / }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("heading", { name: "equipment", exact: true }),
    ).toBeVisible();

    const config = await isolatedConfig();
    const db = new Client({ connectionString: config.owner });
    await db.connect();
    try {
      await db.query(
        `WITH inserted AS (
          INSERT INTO reading.dictionary_words(actor_id, term, normalized)
          SELECT actor_id, $2 || i, $2 || i FROM reading.dictionary_words
          CROSS JOIN generate_series(1,51) i WHERE id=$1 RETURNING actor_id,id
        )
        INSERT INTO reading.dictionary_word_sources(actor_id,word_id,test_id,part,test_title)
        SELECT actor_id,id,$3,6,'DEMO / TEST DATA' FROM inserted`,
        [word, "demo-pagination-" + runId, otherTest.id],
      );
    } finally {
      await db.end();
    }
    const params = new URLSearchParams({
      sourceTest: otherTest.id,
      sourcePart: "6",
      sourceGroups: "true",
    });
    const firstPage = await page.request.get("/api/v1/vocabulary?" + params);
    expect(firstPage.ok()).toBeTruthy();
    const firstData = (await firstPage.json()) as VocabularyResponse;
    expect(firstData.total).toBe(51);
    expect(firstData.items).toHaveLength(50);
    expect(
      firstData.sourceGroups?.tests.find((group) => group.id === otherTest.id)
        ?.parts,
    ).toContainEqual({ part: 6, total: 51 });
    params.set("cursor", firstData.nextCursor!);
    const secondPage = await page.request.get("/api/v1/vocabulary?" + params);
    expect(secondPage.ok()).toBeTruthy();
    expect(
      ((await secondPage.json()) as VocabularyResponse).items,
    ).toHaveLength(1);
  });

  test("native Review selection spans evidence nodes without rewriting evidence or answers", async ({
    page,
  }) => {
    const session = await startDemo(page.request);
    await finishDemo(page.request, session);
    await page.goto("/results/" + session.id + "/review?position=9");
    const paragraph = page
      .locator(".structured-content p")
      .filter({ hasText: "Please use the north entrance." });
    await expect(paragraph).toBeVisible();
    const marks = paragraph.locator("[data-evidence]");
    await expect(marks).not.toHaveCount(0);
    const before = await marks.evaluateAll((elements) =>
      elements.map((element) => element.outerHTML),
    );
    const answers = (
      (await (
        await page.request.get("/api/v1/exam-sessions/" + session.id)
      ).json()) as Session
    ).answers;
    await selectApplicationText(paragraph, "use the north entrance", true);
    const trigger = page.getByRole("button", { name: "Tra vùng chữ đã chọn" });
    await expect(trigger).toBeVisible();
    await expect(page.getByTestId("dictionary-popup")).toHaveCount(0);
    await trigger.click();
    const popup = page.getByRole("dialog", { name: "Từ điển thông minh" });
    await expect(popup).toBeVisible();
    const definition = popup.locator(".dictionary-definition");
    const ai = popup.getByRole("button", { name: "Tra bằng AI", exact: true });
    await expect(definition.or(ai)).toBeVisible();
    if (await ai.isVisible()) await ai.click();
    await expect(definition).toBeVisible();
    await page.keyboard.press("Escape");
    expect(
      await marks.evaluateAll((elements) =>
        elements.map((element) => element.outerHTML),
      ),
    ).toEqual(before);
    expect(
      (
        (await (
          await page.request.get("/api/v1/exam-sessions/" + session.id)
        ).json()) as Session
      ).answers,
    ).toEqual(answers);
  });

  test("native popup handles a route-mocked unavailable provider without a paid fallback", async ({
    page,
  }) => {
    const session = await startDemo(page.request);
    const generation: boolean[] = [];
    await page.route("**/api/v1/dictionary/lookup", async (route) => {
      const generate = route.request().postDataJSON().generate as boolean;
      generation.push(generate);
      if (!generate) {
        return route.fulfill({
          json: {
            status: "not_found",
            entry: null,
            cacheHit: false,
            source: null,
          },
        });
      }
      await route.fulfill({
        status: 503,
        json: {
          code: "PROVIDER_DISABLED",
          message: "DEMO provider unavailable",
        },
      });
    });
    await page.goto("/exam/" + session.id);
    const prompt = page
      .locator(".question-prompt,.question-stem")
      .filter({ hasText: "The equipment room" })
      .first();
    await selectApplicationText(prompt, "equipment room");
    const trigger = page.getByRole("button", { name: "Tra vùng chữ đã chọn" });
    await expect(trigger).toBeVisible();
    await expect(page.getByTestId("dictionary-popup")).toHaveCount(0);
    expect(generation).toEqual([]);
    await trigger.click();
    const popup = page.getByRole("dialog", { name: "Từ điển thông minh" });
    const ai = popup.getByRole("button", { name: "Tra bằng AI", exact: true });
    await expect(ai).toBeVisible();
    await ai.click();
    await expect(popup.getByRole("alert")).toContainText(
      "DEMO provider unavailable",
    );
    expect(generation).toEqual([false, true]);
    // A provider outage must not prevent the separate manual-meaning save flow.
    // Do not equate an unavailable AI response with a disabled personal notebook.
    await popup.getByRole("button", { name: "Sửa", exact: true }).click();
    await popup
      .getByLabel("Nghĩa cá nhân")
      .fill("DEMO manual meaning during outage " + runId);
    await expect(
      popup.getByRole("button", { name: /^Thêm vào/ }),
    ).toBeEnabled();
    await popup.getByRole("button", { name: /^Thêm vào/ }).click();
    await expect(
      popup.getByText("Đã lưu từ vào giỏ từ vựng.", { exact: true }),
    ).toBeVisible();
    expect(generation).toEqual([false, true]);
    await page.keyboard.press("Escape");
    await expect(popup).toHaveCount(0);
  });

  test("server rejects dictionary and vocabulary during a strict Mock even with forged library scope", async ({
    request,
  }) => {
    const session = await startDemo(request, "mini_reading");
    try {
      for (const data of [
        { text: "equipment", scope: library, generate: false },
        { text: "equipment", scope: library, generate: true },
        {
          text: "equipment",
          scope: { scope: "practice", id: session.id, position: 1 },
          generate: false,
        },
      ]) {
        const response = await lookup(request, data);
        expect(response.status()).toBe(403);
        expect(await response.json()).toMatchObject({
          code: "DICTIONARY_BLOCKED_DURING_MOCK",
        });
      }
      for (const path of [
        "/api/v1/vocabulary?scope=library",
        "/api/v1/notebook/vocabulary",
      ]) {
        const response = await request.get(path);
        expect(response.status()).toBe(403);
        expect(await response.json()).toMatchObject({
          code: "DICTIONARY_BLOCKED_DURING_MOCK",
        });
      }
      const save = await vocabulary(request, {
        action: "save",
        text: "forged",
        scope: library,
      });
      expect(save.status()).toBe(403);
      expect(await save.json()).toMatchObject({
        code: "DICTIONARY_BLOCKED_DURING_MOCK",
      });
      for (const method of ["PUT", "PATCH", "DELETE"]) {
        const response = await request.fetch(
          `/api/v1/results/${session.id}/vocabulary/${randomUUID()}`,
          {
            method,
            headers: await mutationHeaders(request),
            ...(method === "DELETE"
              ? {}
              : {
                  data:
                    method === "PUT"
                      ? { saved: true }
                      : { note: "DEMO blocked legacy write" },
                }),
          },
        );
        expect(response.status()).toBe(403);
        expect(await response.json()).toMatchObject({
          code: "DICTIONARY_BLOCKED_DURING_MOCK",
        });
      }
    } finally {
      await finishDemo(request, session);
    }
    expect(
      (await request.get("/api/v1/vocabulary?scope=library")).status(),
    ).toBe(200);
  });
});
