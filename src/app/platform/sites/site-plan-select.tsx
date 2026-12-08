"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const TIERS = ["FREE", "PRO", "BUSINESS", "AGENCY"] as const;

export function SitePlanSelect({
  siteId,
  currentTier,
  live,
}: {
  siteId: string;
  currentTier: string;
  live: boolean;
}) {
  const router = useRouter();
  const [tier, setTier] = useState(currentTier || "FREE");
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setTier(currentTier || "FREE");
  }, [currentTier]);

  async function assign(next: string) {
    if (!live) {
      window.alert("Connect Postgres to assign plans on real sites.");
      return;
    }
    if (next === tier || pending) return;
    setPending(true);
    setMsg("");
    try {
      const res = await fetch(`/api/platform/sites/${siteId}/plan`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Assign failed");
      setTier(json.tier || next);
      setMsg(`Set to ${json.label || next}`);
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Assign failed");
      setTier(currentTier || "FREE");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <select
        className="sw-btn min-w-[8.5rem] cursor-pointer py-1.5 text-[12.5px] font-semibold"
        value={tier}
        disabled={pending || !live}
        aria-label="Assign plan"
        onChange={(e) => void assign(e.target.value)}
      >
        {TIERS.map((t) => (
          <option key={t} value={t}>
            {t === "FREE"
              ? "Free"
              : t === "PRO"
                ? "Pro"
                : t === "BUSINESS"
                  ? "Business"
                  : "Agency"}
          </option>
        ))}
      </select>
      {msg ? (
        <span className="text-[11px] font-semibold" style={{ color: "var(--mut)" }}>
          {pending ? "Saving…" : msg}
        </span>
      ) : pending ? (
        <span className="text-[11px] font-semibold" style={{ color: "var(--mut)" }}>
          Saving…
        </span>
      ) : null}
    </div>
  );
}
