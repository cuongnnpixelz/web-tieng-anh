import { catalog } from "@/features/imports/content-http";

export async function GET(request: Request) {
  return catalog(request, "collections");
}
