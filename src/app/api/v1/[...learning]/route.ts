import { isUuid } from "@/features/reading/contract";
import {
  body,
  handle,
  invalid,
  notFound,
  output,
  rejectMutation,
  validKey,
  failure,
} from "@/features/reading/http";
import {
  analyticsData,
  dashboardData,
  historyData,
  notebookData,
  withLearning,
  vocabularyBlocked,
} from "@/features/learning/server";
import {
  filtersFrom,
  notebookLabels,
  recommendations,
  type NotebookKind,
} from "@/features/learning/model";

async function dispatch(
  request: Request,
  context: RouteContext<"/api/v1/[...learning]">,
) {
  const segments = (await context.params).learning;
  const [group, section, action] = segments;
  const path = segments.join("/");
  const known =
    path === "history" ||
    (group === "analytics" &&
      segments.length === 2 &&
      ["dashboard", "parts", "progress", "recommendations"].includes(
        section,
      )) ||
    (group === "notebook" &&
      segments.length === 2 &&
      Object.hasOwn(notebookLabels, section)) ||
    path === "notebook/wrong-answers/practice";
  if (!known) return notFound();
  try {
    if (request.method === "POST" && action === "practice") {
      const rejected = await rejectMutation(request);
      if (rejected) return rejected;
      const input = await body(request);
      const key = request.headers.get("idempotency-key") ?? "";
      if (
        !input ||
        !isUuid(input.versionId) ||
        !validKey(key) ||
        Object.keys(input).some(
          (k) =>
            ![
              "versionId",
              "questionIds",
              "part",
              "review",
              "cause",
              "minWrong",
              "q",
              "from",
              "to",
              "flagged",
              "collectionId",
            ].includes(k),
        )
      )
        return invalid();
      const { questionIds } = input;
      if (
        questionIds !== undefined &&
        (!Array.isArray(questionIds) ||
          !questionIds.length ||
          questionIds.length > 100 ||
          !questionIds.every(isUuid) ||
          new Set(questionIds.map((id) => id.toLowerCase())).size !==
            questionIds.length)
      )
        return invalid();
      const params = new URLSearchParams();
      for (const name of [
        "part",
        "review",
        "cause",
        "minWrong",
        "q",
        "from",
        "to",
        "flagged",
        "collectionId",
      ])
        if (input[name] !== undefined) params.set(name, String(input[name]));
      const filters = filtersFrom(params);
      if (!filters) return invalid();
      const rows = await withLearning((query) =>
        query<{ id: string | null }>(
          "SELECT reading.learning_retry($1,$2,$3,$4) AS id",
          [input.versionId, questionIds ?? null, filters, key],
        ),
      );
      return rows?.rows[0].id
        ? output({ id: rows.rows[0].id }, 201)
        : notFound();
    }
    if (request.method !== "GET" || action) return notFound();
    const params = new URL(request.url).searchParams;
    const cursor = params.get("cursor");
    if (cursor && path === "history") {
      const [at, id, extra] = cursor.split("|");
      if (!at || !id || extra !== undefined) return invalid();
      params.set("cursorAt", at);
      params.set("cursorId", id);
    }
    if (cursor && group === "notebook") params.set("offset", cursor);
    const filters = filtersFrom(params);
    if (!filters) return invalid();
    if (path === "history") {
      const page = await withLearning((query) => historyData(query, filters));
      if (!page) return notFound();
      const items = page.items.slice(0, 20),
        last = items.at(-1);
      return output({
        ...page,
        items,
        nextCursor:
          page.items.length > 20 && last
            ? last.started_at + "|" + last.id
            : null,
      });
    }
    if (group === "notebook") {
      if (section === "vocabulary" && await withLearning(vocabularyBlocked))
        return failure(403, "DICTIONARY_BLOCKED_DURING_MOCK", "Tra từ và sổ từ vựng đang tắt trong lúc thi thử.");
      const page = await withLearning((query) =>
        notebookData(query, section as NotebookKind, filters),
      );
      if (!page) return notFound();
      return output({
        ...page,
        items: page.items.slice(0, 20),
        nextCursor:
          page.items.length > 20
            ? String(Number(filters.offset ?? 0) + 20)
            : null,
      });
    }
    if (section === "dashboard")
      return output(
        await withLearning((query) => dashboardData(query, filters)),
      );
    const stats = await withLearning((query) => analyticsData(query, filters));
    if (!stats) return notFound();
    return output(
      section === "recommendations"
        ? { items: recommendations(stats) }
        : section === "parts"
          ? { items: stats.parts }
          : stats,
    );
  } catch (error) {
    return handle(error);
  }
}
export { dispatch as GET, dispatch as POST };
