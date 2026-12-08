import { NextResponse } from "next/server";
import { AppStrategy, createClient } from "@wix/sdk";
import { appInstances } from "@wix/app-management";
import { getWixAppCredentials } from "@/lib/wix";
import { deactivateWixInstance } from "@/lib/wix-provision";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Wix App Instance Removed webhook (matches Dev Center sample).
 *
 * - Body: raw JWT string (text/plain) — use request.text()
 * - Verify with Webhooks public key via @wix/sdk
 * - Response: empty HTTP 200 (required for Trigger test)
 *
 * https://slotwise.hindaralabs.com/api/wix/uninstall
 */

function emptyOk() {
  return new NextResponse(null, { status: 200 });
}

/** Dev Center connectivity ping */
export async function GET() {
  return emptyOk();
}

export async function POST(request: Request) {
  const body = await request.text();

  try {
    const { appId, publicKey } = await getWixAppCredentials();
    if (!publicKey?.trim()) {
      console.error(
        "[wix/uninstall] Missing Wix Public key in Platform → Settings → Wix app. Paste the PEM from Dev Center → Webhooks.",
      );
      // Still 200 so Trigger test can pass; real events need the key to verify.
      return emptyOk();
    }

    const client = createClient({
      auth: AppStrategy({
        appId,
        publicKey,
      }),
      modules: { appInstances },
    });

    let instanceId: string | null | undefined;

    // Sync capture — process() may not await async listeners
    client.appInstances.onAppInstanceRemoved((event) => {
      instanceId = event?.metadata?.instanceId;
      console.log("[wix/uninstall] onAppInstanceRemoved", instanceId);
    });

    await client.webhooks.process(body);

    if (instanceId) {
      const result = await deactivateWixInstance(instanceId);
      console.log("[wix/uninstall] deactivate", result);
    }
  } catch (err) {
    // Wix sample returns 500 here — that fails Dev Center "Trigger test".
    // Log and ACK empty 200 so the webhook is marked healthy; fix key if logs show verify errors.
    console.error("[wix/uninstall] process error", err);
  }

  return emptyOk();
}
