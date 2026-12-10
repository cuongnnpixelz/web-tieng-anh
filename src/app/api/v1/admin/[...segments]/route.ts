import { adminContent } from "@/features/imports/content-http";

type Context = { params: Promise<{ segments: string[] }> };

export async function GET(request: Request, context: Context) {
  return adminContent(request, (await context.params).segments);
}

export const POST = GET;
