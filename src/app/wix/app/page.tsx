"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";

/**
 * Loaded inside the Wix site dashboard (Dashboard Page extension iframe).
 * URL configured in Wix Dev Center:
 *   https://slotwise.hindaralabs.com/wix/app
 *
 * Also used as post-install landing (redirect from /api/wix/callback).
 */
export default function WixDashboardAppPage() {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("Connecting to your Wix site…");
  const [frameSrc, setFrameSrc] = useState("/dashboard");

  const params = useMemo(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const q = new URLSearchParams(window.location.search);
      const welcome = q.get("welcome") === "1";
      const instanceId = q.get("instanceId") || q.get("instance_id") || "";
      const tenantId = q.get("tenantId") || q.get("metaSiteId") || "";
      const signedInstance =
        q.get("signedInstance") || q.get("instance") || q.get("token") || "";
      const path = q.get("path") || (welcome ? "/dashboard?welcome=1" : "/dashboard");

      try {
        if (instanceId || signedInstance) {
          const res = await fetch("/api/wix/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              instanceId: instanceId || undefined,
              tenantId: tenantId || undefined,
              signedInstance: signedInstance || undefined,
              instance: signedInstance || undefined,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
            dashboardPath?: string;
          };
          if (!res.ok) {
            if (!cancelled) {
              setStatus("error");
              setMessage(data.error || "Could not open Slotwise for this Wix site.");
            }
            return;
          }
          if (!cancelled) {
            const dest = data.dashboardPath || path;
            setFrameSrc(welcome && !dest.includes("welcome=") ? `${dest}${dest.includes("?") ? "&" : "?"}welcome=1` : dest);
            setStatus("ready");
          }
          return;
        }

        // Post-install top-level visit (or already signed in)
        const me = await fetch("/api/auth/session", { credentials: "include" });
        const session = me.ok ? await me.json().catch(() => null) : null;
        if (session?.user) {
          if (!cancelled) {
            setFrameSrc(path);
            setStatus("ready");
          }
          return;
        }

        if (!cancelled) {
          setStatus("error");
          setMessage(
            "Open Slotwise from your Wix dashboard menu, or install / reconnect below.",
          );
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
          setMessage("Connection failed. Refresh this page from your Wix dashboard.");
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [params]);

  if (status === "ready") {
    return (
      <iframe
        title="Slotwise dashboard"
        src={frameSrc}
        className="block h-[100dvh] w-full border-0 bg-[#f2f4f8]"
        allow="payment *; clipboard-write"
      />
    );
  }

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#f8fafc] px-6 text-center text-slate-800">
      <Image src="/logo.png" alt="" width={48} height={48} className="rounded-xl shadow-sm" />
      <h1
        className="mt-4 text-xl font-extrabold tracking-tight text-slate-950"
        style={{ fontFamily: "var(--font-sora), Sora, system-ui" }}
      >
        Slotwise
      </h1>
      <p className="mt-2 max-w-sm text-sm text-slate-600">{message}</p>
      {status === "loading" ? (
        <div className="mt-6 h-1.5 w-40 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-amber-500" />
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href="/api/wix/install"
            className="rounded-full bg-slate-950 px-5 py-2.5 text-sm font-bold text-white"
          >
            Install / reconnect
          </a>
          <Link
            href="/login"
            className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-900"
          >
            Sign in
          </Link>
        </div>
      )}
    </main>
  );
}
