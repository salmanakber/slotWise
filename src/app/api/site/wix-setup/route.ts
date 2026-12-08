import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { requireDemoSite } from "@/lib/site-admin";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import {
  createWixAccessToken,
  resolveWixEditorLinks,
  WIX_MY_SITES_URL,
} from "@/lib/wix";

export const dynamic = "force-dynamic";

/**
 * Wix-only setup state for the place-widget guide.
 * Never used by Webflow flows.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const site = await requireDemoSite();
    const channel = (site as { channel?: string }).channel || "WEBFLOW";
    if (channel !== "WIX") {
      return NextResponse.json({
        channel,
        isWix: false,
        widgetPlaced: false,
        publicKey: site.publicKey,
        wixSiteId: null,
        editorUrl: null,
        sitesUrl: WIX_MY_SITES_URL,
        linkSource: null,
      });
    }

    const placedAt = (site as { wixWidgetPlacedAt?: Date | null }).wixWidgetPlacedAt ?? null;
    let editorUrl = WIX_MY_SITES_URL;
    let metaSiteId: string | null = null;
    let linkSource: "editor-urls" | "editor" | "my-sites" = "my-sites";

    const token = await prisma.wixToken.findUnique({ where: { siteId: site.id } });
    if (token) {
      try {
        let access = "";
        try {
          if (token.accessTokenEncrypted) {
            access = decryptSecret(token.accessTokenEncrypted);
          }
        } catch {
          access = "";
        }
        if (!access || (token.expiresAt && token.expiresAt.getTime() < Date.now())) {
          const fresh = await createWixAccessToken(token.instanceId);
          access = fresh.access_token;
          await prisma.wixToken
            .update({
              where: { id: token.id },
              data: {
                accessTokenEncrypted: encryptSecret(access),
                expiresAt:
                  typeof fresh.expires_in === "number"
                    ? new Date(Date.now() + fresh.expires_in * 1000)
                    : null,
              },
            })
            .catch(() => undefined);
        }

        const links = await resolveWixEditorLinks(access);
        editorUrl = links.editorUrl;
        linkSource = links.source;
        metaSiteId = links.metaSiteId;

        // Heal leftover instanceId stored as wixSiteId (causes 403 on /dashboard/{id})
        if (links.metaSiteId && site.wixSiteId !== links.metaSiteId) {
          await prisma.site
            .update({
              where: { id: site.id },
              data: { wixSiteId: links.metaSiteId },
            })
            .catch(() => undefined);
        }
      } catch (e) {
        console.warn("[wix-setup] editor link resolve failed", e);
        editorUrl = WIX_MY_SITES_URL;
        linkSource = "my-sites";
      }
    }

    return NextResponse.json({
      channel: "WIX",
      isWix: true,
      widgetPlaced: Boolean(placedAt),
      widgetPlacedAt: placedAt,
      publicKey: site.publicKey,
      siteName: site.name,
      wixSiteId: metaSiteId,
      editorUrl,
      sitesUrl: WIX_MY_SITES_URL,
      linkSource,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unavailable" },
      { status: 503 },
    );
  }
}

const patchSchema = z.object({
  widgetPlaced: z.boolean(),
});

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  try {
    const site = await requireDemoSite();
    if ((site as { channel?: string }).channel !== "WIX") {
      return NextResponse.json({ error: "Not a Wix site" }, { status: 400 });
    }

    const updated = await prisma.site.update({
      where: { id: site.id },
      data: {
        wixWidgetPlacedAt: parsed.data.widgetPlaced ? new Date() : null,
      },
      select: {
        publicKey: true,
        wixWidgetPlacedAt: true,
        wixSiteId: true,
      },
    });

    return NextResponse.json({
      ok: true,
      widgetPlaced: Boolean(updated.wixWidgetPlacedAt),
      widgetPlacedAt: updated.wixWidgetPlacedAt,
      publicKey: updated.publicKey,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Save failed" },
      { status: 500 },
    );
  }
}
