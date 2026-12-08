const APP_URL =
  (import.meta.env.VITE_SLOTWISE_URL as string | undefined)?.replace(/\/$/, "") ||
  "https://slotwise.hindaralabs.com";

export { APP_URL };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function wf(): any {
  return (window as unknown as { webflow?: unknown }).webflow;
}

async function getWebflowIdToken(): Promise<string | null> {
  try {
    const token = await wf()?.getIdToken?.();
    return typeof token === "string" && token.length > 20 ? token : null;
  } catch {
    return null;
  }
}

/** Short-lived Slotwise designer session (Bearer). Never use cookies. */
let sessionToken: string | null = null;
let sessionExpiresAtMs = 0;
let sessionSiteId: string | null = null;

export function clearDesignerSession() {
  sessionToken = null;
  sessionExpiresAtMs = 0;
  sessionSiteId = null;
}

async function ensureDesignerSession(webflowSiteId: string | null | undefined): Promise<string> {
  if (!webflowSiteId) {
    throw new Error("Webflow site id missing — open Slotwise from the Designer for a site.");
  }

  const stillValid =
    sessionToken &&
    sessionSiteId === webflowSiteId &&
    Date.now() < sessionExpiresAtMs - 60_000;
  if (stillValid && sessionToken) return sessionToken;

  const idToken = await getWebflowIdToken();
  if (!idToken) {
    throw new Error(
      "Could not get Webflow ID token. Update the Designer Extension and reopen Slotwise.",
    );
  }

  let res: Response;
  try {
    res = await fetch(`${APP_URL}/api/designer/session`, {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ idToken, webflowSiteId }),
    });
  } catch (e) {
    const reason = e instanceof Error ? e.message : "network error";
    throw new Error(
      reason === "Failed to fetch"
        ? `Cannot reach Slotwise (${APP_URL}). Check the site is online, then reconnect the Webflow app.`
        : reason,
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    token?: string;
    expiresAt?: string;
    expiresIn?: number;
  };
  if (!res.ok || !data.token) {
    clearDesignerSession();
    throw new Error(data.error || `Designer auth failed (${res.status})`);
  }

  sessionToken = data.token;
  sessionSiteId = webflowSiteId;
  if (data.expiresAt) {
    sessionExpiresAtMs = Date.parse(data.expiresAt) || Date.now() + 15 * 60_000;
  } else if (typeof data.expiresIn === "number") {
    sessionExpiresAtMs = Date.now() + data.expiresIn * 1000;
  } else {
    sessionExpiresAtMs = Date.now() + 15 * 60_000;
  }
  return sessionToken;
}

function siteHintFromInit(path: string, init?: RequestInit): string | null {
  try {
    const u = new URL(path, "https://slotwise.local");
    const fromQs = u.searchParams.get("webflowSiteId");
    if (fromQs) return fromQs;
  } catch {
    /* ignore */
  }
  if (init?.body && typeof init.body === "string") {
    try {
      const body = JSON.parse(init.body) as { webflowSiteId?: string | null };
      if (body.webflowSiteId) return body.webflowSiteId;
    } catch {
      /* ignore */
    }
  }
  return sessionSiteId;
}

export type InboxItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};

export function getInbox(params: { webflowSiteId?: string | null; publicKey?: string | null }) {
  const qs = new URLSearchParams();
  if (params.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params.publicKey) qs.set("publicKey", params.publicKey);
  return req<{ unread: number; items: InboxItem[] }>(`/api/designer/inbox?${qs}`);
}

export function markInboxRead(body: {
  webflowSiteId?: string | null;
  publicKey?: string | null;
  all?: boolean;
  ids?: string[];
}) {
  return req<{ unread: number; items: InboxItem[] }>("/api/designer/inbox", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type Bootstrap = {
  uninstalled?: boolean;
  reason?: string;
  site: {
    id: string;
    publicKey: string;
    name: string;
    timezone?: string;
    currency?: string;
    webflowSiteId: string | null;
    accent?: string;
    themeKey?: string;
  };
  counts?: { services: number; staff: number; bookings: number; bookingsThisMonth?: number };
  plan?: { tier: string; name: string; priceMonthly: number };
  entitlements?: {
    tier: string;
    label: string;
    priceLabel: string;
    eventsLimit: number | null;
    bookingsLimit?: number | null;
    upgradeUrl: string;
    gates: Record<string, { allowed: boolean; upgradeLabel: string }>;
  };
  payments?: {
    connected: boolean;
    chargesEnabled: boolean;
    payoutsEnabled: boolean;
    canChargePaidEvents?: boolean;
    paymentMode: string;
    depositPercent: number;
    setupUrl: string;
  };
  apps?: Array<{
    provider: string;
    label: string;
    connected: boolean;
    ready: boolean;
    email: string | null;
  }>;
  activeEvents?: Array<{
    id: string;
    name: string;
    durationMin: number;
    priceCents: number;
    color: string | null;
    featured: boolean;
  }>;
  recentBookings?: Array<{
    id: string;
    reference: string;
    customerName: string;
    customerEmail?: string;
    customerPhone?: string | null;
    notes?: string | null;
    serviceName: string;
    startsAt: string;
    endsAt?: string;
    amountCents?: number;
    depositCents?: number;
    currency?: string;
    status: string;
    meetingUrl?: string | null;
    meetingProvider?: string | null;
  }>;
};

export type Service = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  color: string | null;
  locationType: string;
  capacity: number;
  durationMin: number;
  priceCents: number;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  minNoticeMin: number;
  maxPerDay: number | null;
  active: boolean;
  featured: boolean;
};

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method || "GET").toUpperCase();
  const hasBody = init?.body != null && init.body !== "";
  const webflowSiteId = siteHintFromInit(path, init);
  const token = await ensureDesignerSession(webflowSiteId);

  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
    ...((init?.headers as Record<string, string> | undefined) || {}),
  };
  if (hasBody || (method !== "GET" && method !== "HEAD")) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }

  let res: Response;
  try {
    res = await fetch(`${APP_URL}${path}`, {
      ...init,
      method,
      headers,
      mode: "cors",
      // Bearer session — never ambient cookies (Marketplace: credentials a hostile page cannot obtain)
      credentials: "omit",
      cache: "no-store",
    });
  } catch (e) {
    const reason = e instanceof Error ? e.message : "network error";
    throw new Error(
      reason === "Failed to fetch"
        ? `Cannot reach Slotwise (${APP_URL}). Check the site is online, then reconnect the Webflow app.`
        : reason,
    );
  }

  // Refresh once on expired session
  if (res.status === 401) {
    clearDesignerSession();
    const retryToken = await ensureDesignerSession(webflowSiteId);
    headers.Authorization = `Bearer ${retryToken}`;
    res = await fetch(`${APP_URL}${path}`, {
      ...init,
      method,
      headers,
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
    });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || `Request failed (${res.status})`) as Error & {
      status?: number;
      upgrade?: boolean;
      data?: unknown;
    };
    err.status = res.status;
    err.upgrade = Boolean((data as { upgrade?: boolean }).upgrade);
    err.data = data;
    throw err;
  }
  return data as T;
}

export function bootstrap(params: { webflowSiteId?: string | null; publicKey?: string | null }) {
  const qs = new URLSearchParams();
  if (params.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params.publicKey) qs.set("publicKey", params.publicKey);
  return req<Bootstrap>(`/api/designer/bootstrap?${qs}`);
}

export function uninstallWebflow(body: {
  webflowSiteId?: string | null;
  publicKey?: string | null;
}) {
  return req<{ ok: boolean; message?: string; customCodeCleared?: boolean }>(
    "/api/webflow/uninstall",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
}

/** Register + apply hosted widget.js on the current page only (Finding 4). */
export function ensureRuntime(body: {
  webflowSiteId?: string | null;
  publicKey?: string | null;
  webflowPageId?: string | null;
}) {
  return req<{
    ok: boolean;
    applied?: { scriptId: string; version: string; hostedLocation: string; scope?: string };
    note?: string;
    error?: string;
  }>("/api/designer/runtime", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function listServices(params: { webflowSiteId?: string | null; publicKey?: string | null }) {
  const qs = new URLSearchParams();
  if (params.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params.publicKey) qs.set("publicKey", params.publicKey);
  return req<{ services: Service[] }>(`/api/designer/services?${qs}`);
}

export function createService(body: Record<string, unknown>) {
  return req<{ service: Service }>("/api/designer/services", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function deleteService(
  id: string,
  params?: { webflowSiteId?: string | null; publicKey?: string | null },
) {
  const qs = new URLSearchParams({ id });
  if (params?.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params?.publicKey) qs.set("publicKey", params.publicKey);
  return req<{ ok: boolean }>(`/api/designer/services?${qs}`, {
    method: "DELETE",
  });
}

export function aiDescription(body: Record<string, unknown>) {
  return req<{ description: string; source: string }>("/api/designer/ai/description", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function importServices(body: Record<string, unknown>) {
  return req<{ created: number }>("/api/designer/services/import", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** Download export with Bearer auth (window.open cannot send Authorization). */
export async function exportServices(params: {
  webflowSiteId?: string | null;
  publicKey?: string | null;
  format: "json" | "csv";
}) {
  const qs = new URLSearchParams({ format: params.format });
  if (params.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params.publicKey) qs.set("publicKey", params.publicKey);
  const path = `/api/designer/services/export?${qs}`;
  const token = await ensureDesignerSession(params.webflowSiteId || sessionSiteId);
  const res = await fetch(`${APP_URL}${path}`, {
    method: "GET",
    mode: "cors",
    credentials: "omit",
    cache: "no-store",
    headers: {
      Accept: params.format === "csv" ? "text/csv" : "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error || `Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = params.format === "csv" ? "slotwise-events.csv" : "slotwise-events.json";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** @deprecated use exportServices — kept for call-site migration */
export function exportUrl(params: {
  webflowSiteId?: string | null;
  publicKey?: string | null;
  format: "json" | "csv";
}) {
  const qs = new URLSearchParams({ format: params.format });
  if (params.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params.publicKey) qs.set("publicKey", params.publicKey);
  return `${APP_URL}/api/designer/services/export?${qs}`;
}

export function publishSite(body: Record<string, unknown>) {
  return req<{ ok: boolean }>("/api/designer/publish", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type DesignerTheme = {
  key: string;
  name: string;
  bg: string;
  panel: string;
  ink: string;
  line: string;
  accent: string;
  radius: number;
  font: string;
  button: "solid" | "outline" | "soft";
};

export type DesignerBranding = {
  themeKey: string;
  accent: string;
  inkColor?: string | null;
  radius: number;
  font: string;
  layout?: "INLINE" | "POPUP" | "FLOATING" | string;
  calendarStyle?: "MONTH" | "WEEK" | "HORIZONTAL" | string;
  stripWidthPx?: number;
  popupButtonText?: string;
  businessName?: string | null;
  theme?: DesignerTheme;
};

export function listThemes() {
  return req<{ themes: DesignerTheme[] }>("/api/designer/themes");
}

export function getBranding(params: { webflowSiteId?: string | null; publicKey?: string | null }) {
  const qs = new URLSearchParams();
  if (params.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params.publicKey) qs.set("publicKey", params.publicKey);
  return req<{ branding: DesignerBranding }>(`/api/designer/branding?${qs}`);
}

export function patchBranding(body: {
  webflowSiteId?: string | null;
  publicKey?: string | null;
  themeKey?: string;
  accent?: string;
  inkColor?: string | null;
  radius?: number;
  font?: string;
  layout?: "INLINE" | "POPUP";
  calendarStyle?: "MONTH" | "WEEK" | "HORIZONTAL";
  stripWidthPx?: number;
  popupButtonText?: string;
}) {
  return req<{ branding: DesignerBranding }>("/api/designer/branding", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type CalendarChatAnalytics = {
  totals: {
    sessionsAll: number;
    sessions7: number;
    sessions30: number;
    messagesAll: number;
    messages7: number;
    avgMessagesPerSession: number;
  };
  daily?: Array<{ date: string; label: string; sessions: number; questions: number }>;
  bySource?: Array<{ source: string; count: number }>;
  popularQuestions: Array<{ question: string; count: number }>;
  recentSessions: Array<{
    id: string;
    visitorKey: string;
    messageCount: number;
    startedAt: string;
    lastMessageAt: string;
    source: string;
    preview: string;
    lastAssistant: string | null;
  }>;
};

export type CalendarChatPayload = {
  enabled: boolean;
  publicKey: string;
  analytics: CalendarChatAnalytics;
  allowed?: boolean;
  planTier?: string;
  planLabel?: string;
  upgradeUrl?: string;
  upgradeLabel?: string;
};

export function getCalendarChat(params: { webflowSiteId?: string | null; publicKey?: string | null }) {
  const qs = new URLSearchParams();
  if (params.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params.publicKey) qs.set("publicKey", params.publicKey);
  return req<CalendarChatPayload>(`/api/designer/calendar-chat?${qs}`);
}

export function patchCalendarChat(body: {
  webflowSiteId?: string | null;
  publicKey?: string | null;
  enabled: boolean;
}) {
  return req<CalendarChatPayload>("/api/designer/calendar-chat", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type AvailabilityDay = {
  dayOfWeek: number;
  enabled: boolean;
  startTime: string;
  endTime: string;
};

export type TimeOffRow = {
  id: string;
  startsAt: string;
  endsAt: string;
  reason: string | null;
};

export type AvailabilityPayload = {
  timezone: string;
  days: AvailabilityDay[];
  timeOff: TimeOffRow[];
};

export function getAvailability(params: { webflowSiteId?: string | null; publicKey?: string | null }) {
  const qs = new URLSearchParams();
  if (params.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params.publicKey) qs.set("publicKey", params.publicKey);
  return req<AvailabilityPayload>(`/api/designer/availability?${qs}`);
}

export function saveAvailabilityHours(body: {
  webflowSiteId?: string | null;
  publicKey?: string | null;
  days: AvailabilityDay[];
}) {
  return req<{ days: AvailabilityDay[]; timezone: string }>("/api/designer/availability", {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function createAvailabilityBlock(body: {
  webflowSiteId?: string | null;
  publicKey?: string | null;
  date: string;
  startTime: string;
  endTime: string;
  reason?: string | null;
  allDay?: boolean;
}) {
  return req<{ timeOff: TimeOffRow }>("/api/designer/availability", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function deleteAvailabilityBlock(params: {
  id: string;
  webflowSiteId?: string | null;
  publicKey?: string | null;
}) {
  const qs = new URLSearchParams({ id: params.id });
  if (params.webflowSiteId) qs.set("webflowSiteId", params.webflowSiteId);
  if (params.publicKey) qs.set("publicKey", params.publicKey);
  return req<{ ok: boolean }>(`/api/designer/availability?${qs}`, { method: "DELETE" });
}
