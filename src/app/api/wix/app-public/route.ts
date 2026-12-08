import { NextResponse } from "next/server";
import { getPlatformSecrets } from "@/lib/platform-config";
import { PUBLIC_CORS_HEADERS, publicCorsOptions, publicJson } from "@/lib/cors";

export const dynamic = "force-dynamic";

/** Public (non-secret) Wix app id for the site widget auto-link client. */
export async function OPTIONS() {
  return publicCorsOptions();
}

export async function GET() {
  try {
    const secrets = await getPlatformSecrets();
    const appId =
      secrets.wixAppId?.trim() || process.env.WIX_APP_ID?.trim() || "";
    if (!appId) {
      return publicJson({ error: "Wix app not configured" }, { status: 503 });
    }
    return publicJson({ appId });
  } catch {
    return new NextResponse(JSON.stringify({ error: "Unavailable" }), {
      status: 503,
      headers: { ...PUBLIC_CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
}
