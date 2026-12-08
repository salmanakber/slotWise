import { NextResponse } from "next/server";
import { decode, encode } from "next-auth/jwt";
import { Role } from "@prisma/client";
import { appOrigin } from "@/lib/wix";

export const dynamic = "force-dynamic";

/**
 * First-party bounce from Wix Editor Settings → Slotwise dashboard.
 * Query: ?t=<openToken>&path=/dashboard/branding
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("t") || "";
  let path = url.searchParams.get("path") || "/dashboard";
  if (!path.startsWith("/dashboard")) path = "/dashboard";

  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret || !token) {
    return NextResponse.redirect(new URL("/login", appOrigin()));
  }

  try {
    const payload = await decode({ token, secret });
    if (!payload || (payload as { purpose?: string }).purpose !== "wix-open" || !payload.sub) {
      return NextResponse.redirect(new URL("/login", appOrigin()));
    }

    const sessionToken = await encode({
      token: {
        id: String(payload.sub),
        sub: String(payload.sub),
        email: String(payload.email || ""),
        name: String(payload.name || payload.email || ""),
        role: (payload.role as Role) || Role.WORKSPACE_OWNER,
      },
      secret,
      maxAge: 60 * 60 * 24 * 7,
    });

    const dest = new URL(path, appOrigin());
    const res = NextResponse.redirect(dest);
    const secure = appOrigin().startsWith("https://");
    const cookieName = secure
      ? "__Secure-next-auth.session-token"
      : "next-auth.session-token";
    res.cookies.set(cookieName, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.redirect(new URL("/login", appOrigin()));
  }
}
