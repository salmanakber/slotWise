import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PUBLIC_CORS_HEADERS } from "@/lib/cors";

/**
 * Public CORS for published-site / widget callers only.
 * Designer APIs (/api/designer/*) set their own origin allowlist + Bearer auth —
 * do not apply wildcard CORS there (Marketplace backend-auth guidelines).
 */
export function middleware(request: NextRequest) {
  if (request.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: PUBLIC_CORS_HEADERS });
  }

  const res = NextResponse.next();
  for (const [k, v] of Object.entries(PUBLIC_CORS_HEADERS)) {
    res.headers.set(k, v);
  }
  return res;
}

export const config = {
  matcher: [
    "/api/v1/:path*",
    "/api/wix/widget-config",
    "/api/wix/widget-brand",
    "/api/wix/session",
    "/api/wix/app-public",
  ],
};
