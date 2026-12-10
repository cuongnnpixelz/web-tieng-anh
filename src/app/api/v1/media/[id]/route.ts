import { publishedMedia } from "@/features/imports/content-http";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return publishedMedia(request, (await context.params).id);
}
