"use client";

import { useEffect, useState } from "react";

type Tab = "widget" | "workspace";

type WixClient = {
  widget: {
    getProp: (k: string) => Promise<string>;
    setProp: (k: string, v: string) => Promise<void>;
  };
  fetchWithAuth: (url: string, init?: RequestInit) => Promise<Response>;
};

const WORKSPACE_LINKS: Array<{
  href: string;
  label: string;
  hint: string;
}> = [
  { href: "/dashboard/branding", label: "Branding", hint: "Theme, calendar style, install" },
  { href: "/dashboard/ai-chat", label: "Chat", hint: "Calendar AI assistant" },
  { href: "/dashboard/integrations", label: "Integrations", hint: "Calendar, video, tools" },
  { href: "/dashboard/services", label: "Events", hint: "Services & pricing" },
  { href: "/dashboard/availability", label: "Availability", hint: "Hours & time off" },
  { href: "/dashboard/bookings", label: "Bookings", hint: "Calendar & customers" },
  { href: "/dashboard/payments", label: "Payments", hint: "Deposits & Stripe" },
  { href: "/dashboard/staff", label: "Team", hint: "Staff on the widget" },
  { href: "/dashboard/plans", label: "Plans", hint: "Upgrade & usage" },
  { href: "/dashboard", label: "Overview", hint: "Full Slotwise workspace" },
];

/**
 * Wix Editor settings panel — widget controls + deep links into Slotwise workspace.
 */
export default function WixWidgetSettingsPage() {
  const [tab, setTab] = useState<Tab>("widget");
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "limit">("loading");
  const [message, setMessage] = useState("Connecting…");
  const [publicKey, setPublicKey] = useState("");
  const [widgetKey, setWidgetKey] = useState("");
  const [siteName, setSiteName] = useState("");
  const [useWorkspace, setUseWorkspace] = useState(true);
  const [calendarStyle, setCalendarStyle] = useState<"MONTH" | "WEEK" | "HORIZONTAL">("MONTH");
  const [themeKey, setThemeKey] = useState("amber-light");
  const [height, setHeight] = useState("520");
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [client, setClient] = useState<WixClient | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const { createClient } = await import("@wix/sdk");
        const { editor, widget } = await import("@wix/editor");
        const c = createClient({
          host: editor.host(),
          auth: editor.auth(),
          modules: { widget },
        }) as unknown as WixClient;
        if (!cancelled) setClient(c);

        const existingKey = await c.widget.getProp("publickey").catch(() => "");
        const existingWidget = await c.widget.getProp("widgetkey").catch(() => "");
        const existingHeight = await c.widget.getProp("height").catch(() => "");
        if (typeof existingKey === "string" && /^sw_/.test(existingKey) && !cancelled) {
          setPublicKey(existingKey);
        }
        if (typeof existingWidget === "string" && existingWidget && !cancelled) {
          setWidgetKey(existingWidget);
        }
        if (typeof existingHeight === "string" && existingHeight && !cancelled) {
          setHeight(existingHeight);
        }

        const apiUrl = `${window.location.origin}/api/wix/widget-config`;
        let res = await c.fetchWithAuth(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            widgetKey: typeof existingWidget === "string" ? existingWidget : undefined,
          }),
        });
        if (!res.ok && res.status !== 402) {
          const retry = await c.fetchWithAuth(apiUrl, { method: "GET" });
          if (retry.ok) res = retry;
        }

        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          publicKey?: string;
          name?: string;
          widgetKey?: string;
          useWorkspaceBrand?: boolean;
          calendarStyle?: string | null;
          limit?: number;
          used?: number;
        };

        if (res.status === 402) {
          if (!cancelled) {
            setStatus("limit");
            setMessage(
              data.error ||
                `Widget limit reached (${data.used}/${data.limit}). Upgrade to add another booking block.`,
            );
          }
          return;
        }

        if (!res.ok || !data.publicKey) {
          if (typeof existingKey === "string" && /^sw_/.test(existingKey)) {
            if (!cancelled) {
              setStatus("ready");
              setMessage("Widget already linked.");
            }
            return;
          }
          throw new Error(data.error || "Could not resolve booking site");
        }

        await c.widget.setProp("publickey", data.publicKey);
        await c.widget.setProp("site", data.publicKey);
        if (data.widgetKey) await c.widget.setProp("widgetkey", data.widgetKey);

        if (!cancelled) {
          setPublicKey(data.publicKey);
          setWidgetKey(data.widgetKey || "");
          setSiteName(data.name || "");
          setUseWorkspace(data.useWorkspaceBrand !== false);
          const cs = String(data.calendarStyle || "MONTH").toUpperCase();
          if (cs === "WEEK" || cs === "HORIZONTAL" || cs === "MONTH") setCalendarStyle(cs);
          setStatus("ready");
          setMessage("Connected. Use Widget for this block, or Workspace for full Slotwise.");
        }
      } catch (e) {
        console.error("[wix/widget/settings]", e);
        if (!cancelled) {
          setStatus("error");
          setMessage(e instanceof Error ? e.message : "Could not connect");
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  async function openWorkspace(path: string) {
    setOpening(path);
    try {
      if (!client) throw new Error("Editor client not ready");
      const res = await client.fetchWithAuth(`${window.location.origin}/api/wix/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        openToken?: string;
      };
      if (!res.ok || !data.openToken) {
        throw new Error(data.error || "Could not open workspace");
      }
      const openUrl =
        `${window.location.origin}/api/wix/open?t=${encodeURIComponent(data.openToken)}` +
        `&path=${encodeURIComponent(path)}`;
      window.open(openUrl, "_blank", "noopener,noreferrer");
    } catch (e) {
      window.open(
        `${window.location.origin}/wix/app?path=${encodeURIComponent(path)}`,
        "_blank",
        "noopener,noreferrer",
      );
      if (e instanceof Error) setMessage(e.message);
    } finally {
      setOpening(null);
    }
  }

  async function saveWidgetBrand() {
    if (!widgetKey || !client) return;
    setSaving(true);
    try {
      await client.widget.setProp("widgetkey", widgetKey);
      if (publicKey) {
        await client.widget.setProp("publickey", publicKey);
        await client.widget.setProp("site", publicKey);
      }
      const h = String(Math.max(320, parseInt(height, 10) || 520));
      await client.widget.setProp("height", h);
      setHeight(h);

      const res = await fetch("/api/site/wix-widgets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          widgetKey,
          useWorkspaceBrand: useWorkspace,
          calendarStyle,
          themeKey: useWorkspace ? null : themeKey,
        }),
      });

      if (res.status === 401) {
        await client.fetchWithAuth(`${window.location.origin}/api/wix/widget-brand`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            widgetKey,
            useWorkspaceBrand: useWorkspace,
            calendarStyle,
            themeKey: useWorkspace ? null : themeKey,
          }),
        });
      } else if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error || "Save failed");
      }

      setMessage("Saved for this widget. Publish your site to update the live page.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const tabBtn = (id: Tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      style={{
        flex: 1,
        border: 0,
        borderBottom: tab === id ? "2px solid #f59e0b" : "2px solid transparent",
        background: "transparent",
        padding: "10px 8px",
        fontSize: 13,
        fontWeight: 800,
        color: tab === id ? "#0f172a" : "#64748b",
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );

  return (
    <main
      style={{
        margin: 0,
        minHeight: "100vh",
        fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        background: "#f8fafc",
        color: "#0f172a",
        padding: 0,
      }}
    >
      <div style={{ padding: "16px 20px 8px" }}>
        <p
          style={{
            margin: 0,
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "#b45309",
          }}
        >
          Slotwise
        </p>
        <h1 style={{ margin: "6px 0 0", fontSize: 18, fontWeight: 800 }}>Settings</h1>
        <p style={{ margin: "6px 0 0", fontSize: 12, lineHeight: 1.45, color: "#64748b" }}>
          {message}
        </p>
      </div>

      <div
        style={{
          display: "flex",
          borderBottom: "1px solid #e2e8f0",
          background: "#fff",
          position: "sticky",
          top: 0,
          zIndex: 2,
        }}
      >
        {tabBtn("widget", "Widget")}
        {tabBtn("workspace", "Workspace")}
      </div>

      <div style={{ padding: 20 }}>
        {publicKey && tab === "widget" ? (
          <div
            style={{
              marginBottom: 14,
              padding: 12,
              borderRadius: 12,
              border: "1px solid #e2e8f0",
              background: "#fff",
              fontSize: 12,
              color: "#64748b",
            }}
          >
            {siteName ? (
              <p style={{ margin: "0 0 4px", fontWeight: 700, color: "#0f172a" }}>{siteName}</p>
            ) : null}
            <div>
              Connected · <code>{publicKey}</code>
            </div>
          </div>
        ) : null}

        {status === "loading" ? (
          <p style={{ fontSize: 13, color: "#64748b" }}>Connecting…</p>
        ) : null}

        {status === "ready" && tab === "widget" ? (
          <div style={{ display: "grid", gap: 14 }}>
            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>
              Min height (px)
              <input
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                inputMode="numeric"
                style={{
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: "1px solid #e2e8f0",
                  fontWeight: 600,
                }}
              />
            </label>

            <fieldset style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: 12, margin: 0 }}>
              <legend style={{ fontSize: 12, fontWeight: 800, padding: "0 6px" }}>
                Branding scope
              </legend>
              <label
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "flex-start",
                  fontSize: 13,
                  marginBottom: 8,
                }}
              >
                <input
                  type="radio"
                  name="scope"
                  checked={useWorkspace}
                  onChange={() => setUseWorkspace(true)}
                />
                <span>
                  <strong>Workspace theme</strong>
                  <br />
                  <span style={{ color: "#64748b", fontSize: 12 }}>
                    Use Slotwise → Branding default.
                  </span>
                </span>
              </label>
              <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13 }}>
                <input
                  type="radio"
                  name="scope"
                  checked={!useWorkspace}
                  onChange={() => setUseWorkspace(false)}
                />
                <span>
                  <strong>This widget only</strong>
                  <br />
                  <span style={{ color: "#64748b", fontSize: 12 }}>
                    Own theme for this booking block.
                  </span>
                </span>
              </label>
            </fieldset>

            {!useWorkspace ? (
              <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>
                Theme
                <select
                  value={themeKey}
                  onChange={(e) => setThemeKey(e.target.value)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 10,
                    border: "1px solid #e2e8f0",
                    fontWeight: 600,
                  }}
                >
                  <option value="amber-light">Amber</option>
                  <option value="ocean">Ocean</option>
                  <option value="forest">Forest</option>
                  <option value="slate">Slate</option>
                  <option value="rose">Rose</option>
                  <option value="violet">Violet</option>
                  <option value="sand">Sand</option>
                  <option value="ink">Ink</option>
                </select>
              </label>
            ) : null}

            <label style={{ display: "grid", gap: 6, fontSize: 12, fontWeight: 700 }}>
              Calendar style
              <select
                value={calendarStyle}
                onChange={(e) =>
                  setCalendarStyle(e.target.value as "MONTH" | "WEEK" | "HORIZONTAL")
                }
                style={{
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: "1px solid #e2e8f0",
                  fontWeight: 600,
                }}
              >
                <option value="MONTH">Month</option>
                <option value="WEEK">Week strip</option>
                <option value="HORIZONTAL">Wide board</option>
              </select>
            </label>

            <button
              type="button"
              disabled={saving || !widgetKey}
              onClick={() => void saveWidgetBrand()}
              style={{
                border: 0,
                borderRadius: 12,
                padding: "12px 16px",
                background: "#0f172a",
                color: "#fff",
                fontSize: 13,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {saving ? "Saving…" : "Save widget settings"}
            </button>

            <button
              type="button"
              onClick={() => setTab("workspace")}
              style={{
                border: "1px solid #e2e8f0",
                borderRadius: 12,
                padding: "10px 14px",
                background: "#fff",
                color: "#0f172a",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Open workspace links →
            </button>
          </div>
        ) : null}

        {status === "ready" && tab === "workspace" ? (
          <div style={{ display: "grid", gap: 8 }}>
            <p style={{ margin: "0 0 4px", fontSize: 12, color: "#64748b", lineHeight: 1.45 }}>
              Opens your Slotwise workspace in a new tab (same site as Manage).
            </p>
            {WORKSPACE_LINKS.map((link) => (
              <button
                key={link.href}
                type="button"
                disabled={opening === link.href}
                onClick={() => void openWorkspace(link.href)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  textAlign: "left",
                  border: "1px solid #e2e8f0",
                  borderRadius: 12,
                  padding: "12px 14px",
                  background: "#fff",
                  cursor: "pointer",
                }}
              >
                <span>
                  <strong style={{ display: "block", fontSize: 13, color: "#0f172a" }}>
                    {link.label}
                  </strong>
                  <span style={{ fontSize: 11, color: "#64748b" }}>{link.hint}</span>
                </span>
                <span style={{ fontSize: 12, fontWeight: 800, color: "#b45309" }}>
                  {opening === link.href ? "…" : "Open"}
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {status === "limit" || status === "error" ? (
          <a
            href={status === "limit" ? "/dashboard/plans" : "/api/wix/install"}
            target="_blank"
            rel="noreferrer"
            style={{
              display: "inline-flex",
              marginTop: 8,
              padding: "10px 16px",
              borderRadius: 999,
              background: "#0f172a",
              color: "#fff",
              fontSize: 13,
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            {status === "limit" ? "Upgrade plan" : "Reconnect Slotwise"}
          </a>
        ) : null}
      </div>
    </main>
  );
}
