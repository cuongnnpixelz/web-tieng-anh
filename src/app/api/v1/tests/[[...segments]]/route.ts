import { catalog } from "@/features/imports/content-http";

export async function GET(
  request: Request,
  context: { params: Promise<{ segments?: string[] }> },
) {
  const [id, action, extra] = (await context.params).segments ?? [];
  if (extra) return new Response(null, { status: 404 });
  return catalog(request, "tests", id, action);
}
