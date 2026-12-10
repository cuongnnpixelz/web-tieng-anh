import { examRoute } from "@/features/reading/http";

type Context = { params: Promise<{ segments?: string[] }> };

export async function GET(request: Request, context: Context) {
  return examRoute(request, (await context.params).segments ?? []);
}
export const POST = GET;
export const PUT = GET;
