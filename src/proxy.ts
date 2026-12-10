import { NextResponse, type NextRequest } from "next/server";
import { localOrigin } from "@/server/env";

export function proxy(request: NextRequest) {
  const local = localOrigin();
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (
    !local || host !== local.host ||
    (origin !== null && origin !== local.origin) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    return new NextResponse("Local access only", { status: 403 });
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: "/((?!_next/static|_next/image|favicon.ico).*)",
};
