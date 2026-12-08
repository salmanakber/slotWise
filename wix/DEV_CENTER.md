# Configure Slotwise as a Wix App

**Do not change anything in Webflow Dev Center / Marketplace.**  
This file is **Wix only**.

Mirror your existing Slotwise plans (same prices as Webflow product billing — one backend):

| Plan | Price | Rough limits |
|------|-------|----------------|
| Free | **$0**/mo | 25 bookings, 1 staff, 2 themes |
| Pro | **$15**/mo | 500 bookings, 3 staff, 4 themes, deposits |
| Business | **$39**/mo | Unlimited bookings, 15 staff, all themes, AI chat |
| Agency | **$99**/mo | Unlimited staff + multi-site / priority |

---

## A. Building your app

### 1. Create extensions — **Dashboard page (required for “inside Wix”)**

Owners should manage Slotwise **inside the Wix site dashboard**, not only in a separate tab.

| Extension type | Need it? | Notes |
|----------------|----------|--------|
| **Dashboard page** | **Yes** | Menu item **Slotwise** → iframe URL below |
| **Site Widget (Custom Element)** | **Yes** | Drag-and-drop booking block in Wix Editor (no copy/paste) |
| Embedded script | Optional | Site-wide auto inject (see §3b) |
| Backend / service plugin | No (for v1) | Booking APIs stay on Slotwise |

**Create → Dashboard page** (or Dashboard iframe):

| Field | Value |
|-------|--------|
| Name / menu label | `Slotwise` |
| URL | `https://slotwise.hindaralabs.com/wix/app` |

Details: `wix/app/README.md`. Do **not** change the Webflow Designer extension.

### 1b. Site Widget — **Slotwise Booking** (customer-facing block)

Owners place booking like any Wix element: **Add → App Widgets → Slotwise Booking**.

**Create extension → Site Widget (Custom Element):**

| Field | Value |
|-------|--------|
| Widget name | `Slotwise Booking` |
| Tag name | `slotwise-booking` *(or `slotwise-booking-scheduling` — must match a tag our script registers)* |
| Script URL | `https://slotwise.hindaralabs.com/wix/slotwise-booking.js` |
| Settings URL | `https://slotwise.hindaralabs.com/wix/widget/settings` *(optional — height / confirm link)* |
| Width | Stretch / flexible |
| Height | Auto or ~520px |
| Essential | **No** (so it appears in Add Elements) |
| Thumbnail | Slotwise logo (`https://slotwise.hindaralabs.com/logo.png`) |
| Short description | `In-page booking calendar for your Wix site` |

**Critical:** Tag name in Dev Center must equal a name registered in `slotwise-booking.js`.  
Our script registers both `slotwise-booking` and `slotwise-booking-scheduling`. If the live HTML shows a different tag, either change Dev Center to one of those, or tell us the tag so we can register it.

Default widget properties (if Dev Center asks):

| Prop / attribute | Value |
|------------------|--------|
| `publickey` | auto-filled by widget (or Settings) |
| `site` | same as publickey |
| `widgetkey` | unique per placed widget (auto) — enables per-widget branding + plan limits |
| `height` | `520` (optional) |

**Plans (Wix widgets):** Free = **1** booking widget · Pro = **5** · Business = **25** · Agency = unlimited.

After saving: **Test App** → Editor → **+** → **App Widgets** → drag **Slotwise Booking** → **Publish**.  
Settings is optional (confirm link / height) — not required to connect.

### 2. Create webhooks

| Event | Endpoint |
|-------|----------|
| **App Instance Removed** | `https://slotwise.hindaralabs.com/api/wix/uninstall` |

**Action:** Create webhook → choose **App Instance Removed** → paste that URL → Save → **Trigger test**.

Wix sends a **JWT** body (not plain `{ "instanceId" }`). Slotwise verifies it when a Public key is set, extracts `instanceId`, and returns **200** even for test/fake instances so Dev Center “Trigger test” succeeds. Real uninstalls deactivate the matching site.

Optional later: other events — not required for first listing.

### 3. Add permissions

Start **minimal**:

- **Read site, business, and email details** — name + timezone after install  
- **Read Site URLs** — reliable Editor deep-link after install (`Get Editor URLs`)  
- **Manage Embedded Scripts** — only if you add the Embedded Script extension below  

Do **not** request large write scopes (CMS write, contacts write, etc.) until a feature needs them.  
Never copy Webflow scopes into Wix.

Without **Read Site URLs**, Slotwise opens the classic Editor via `metaSiteId`, or **My Sites**.

### 3b. Optional — Embedded Script (no owner paste)

So booking injects automatically after install (owner still must **Publish**):

1. Dev Center → **Create extensions** → **Embedded Script**
2. Script type: **Functional** (or Analytics if required)
3. Paste this HTML (dynamic param name must be `publicKey`):

```html
<script>
(function () {
  var key = "{{publicKey}}";
  if (!key || key.indexOf("{{") === 0) return;
  function run() {
    if (document.querySelector('[data-slotwise-widget="' + key + '"]')) return;
    var d = document.createElement("div");
    d.setAttribute("data-slotwise-widget", key);
    d.setAttribute("data-site", key);
    d.style.cssText = "width:100%;max-width:720px;margin:24px auto;min-height:120px;";
    document.body.appendChild(d);
    var s = document.createElement("script");
    s.src = "https://slotwise.hindaralabs.com/embed/widget.js";
    s.async = true;
    s.crossOrigin = "anonymous";
    document.head.appendChild(s);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
</script>
```

4. Copy the extension **component GUID** → set on server: `WIX_EMBEDDED_SCRIPT_COMPONENT_ID=<guid>`
5. Add permission **Manage Embedded Scripts**
6. Reinstall / reconnect on a test site — Slotwise calls Embed Script with `publicKey` on install

Until this is set, owners use **Branding → Add to Wix** (button link or one Embed paste).

### 4. Test your app

1. Save App ID + secret + public key in Slotwise **Platform → Settings → Wix app**.
2. Open install: `https://slotwise.hindaralabs.com/api/wix/install`
3. Approve on a **test Wix site**.
4. Land on `/install/wix` → Dashboard → Branding → **Add to Wix** → paste snippet → **Publish**.
5. Confirm widget on the **live** URL.
6. In Dev Center **Test your app**, open App Market / site dashboard preview if offered.

---

## B. Publishing to the App Market

### 5. Create an App Market listing

| Field | Value |
|-------|--------|
| App name | Slotwise |
| Icon | Slotwise logo (`/logo.png`) |
| Marketing site | `https://slotwise.hindaralabs.com/wix` |
| Docs | `https://slotwise.hindaralabs.com/docs/wix` |
| Privacy | `https://slotwise.hindaralabs.com/privacy/wix` |
| Terms | `https://slotwise.hindaralabs.com/terms/wix` |
| Support | `hindarapro@gmail.com` |
| Copy | Paste from `documents/WIX_APP_MARKET_LISTING.md` |

**Install / App URL:** `https://slotwise.hindaralabs.com/api/wix/install`  
**Redirect / post-install:** `https://slotwise.hindaralabs.com/api/wix/callback`

### 6. Manage app pricing — **sort this carefully**

**Goal:** Match Slotwise catalog. **Do not change Webflow Marketplace pricing.**

#### Recommended choice in Wix: **Freemium** (not “Free only”)

- Users can **install free**
- Paid upgrades map to the same tiers as your dashboard  
- Billing source: prefer **billing inside Slotwise** (your existing Stripe / plans page) unless Wix forces Partners pricing for listing. If Wix only offers Free / Paid / Freemium packs:

**If Wix lets you define Freemium plans, use:**

| Wix plan name | Price | Aligns with Slotwise |
|---------------|-------|----------------------|
| Free | $0 / month | FREE |
| Pro | $15 / month | PRO |
| Business | $39 / month | BUSINESS |
| Agency | $99 / month | AGENCY |

**Plan blurbs (Wix pricing UI):**

- **Free** — Launch booking on your Wix site. Up to 25 bookings/month, 1 staff, 2 themes, email reminders.
- **Pro ($15)** — Grow with deposits & team. 500 bookings/month, 3 staff, 4 themes, Stripe deposits, SMS & analytics.
- **Business ($39)** — Scale without booking caps. Unlimited bookings, 15 staff, all themes, AI Calendar Chat, waitlist.
- **Agency ($99)** — Multi-client / unlimited staff. Everything in Business, unlimited staff, priority support.

**Important billing rule for v1:**

1. Keep **charging and entitlements in Slotwise** (Dashboard → Plans) so Webflow and Wix share one source of truth.  
2. On the Wix listing, choose **Freemium** and either:
   - Mirror the four prices above **for display**, and state clearly: *“Upgrade and billing are managed in your Slotwise dashboard after install”*, **or**
   - If Wix requires collecting payment via Wix: create the same four prices there, then later sync plan ↔ Slotwise (future work — do **not** invent a second Webflow price list).

**Avoid:**

- Listing as **Free only** if Pro/Business/Agency exist (misleading).  
- Different dollar amounts than Webflow/dashboard ($15 / $39 / $99).  
- Touching Webflow app pricing screens at all.

### 7. Submit for review

Before submit, fix blockers Wix shows, then confirm:

- [ ] Install URL + callback work on a real test site  
- [ ] Privacy `/privacy/wix` + Terms `/terms/wix`  
- [ ] Support email only `hindarapro@gmail.com`  
- [ ] Listing copy from `WIX_APP_MARKET_LISTING.md`  
- [ ] Pricing = Freemium with Free / $15 / $39 / $99 (same as Slotwise)  
- [ ] Webflow Dev Center **unchanged**

---

## Credentials → Slotwise (after OAuth screen exists)

Platform → **Settings** → **Wix app**:

- App ID  
- App secret  
- Public key (recommended)

Env fallback: `WIX_APP_ID`, `WIX_APP_SECRET`, `WIX_PUBLIC_KEY`.

---

## Common mistakes

| Problem | Fix |
|---------|-----|
| Pricing “Free” only | Use Freemium + same tiers as dashboard |
| Different prices than Webflow product | Keep $0 / $15 / $39 / $99 everywhere |
| Edited Webflow app by mistake | Open the **Wix** app only in Dev Center |
| Too many permissions | Site properties read only for v1 |
| Widget blank | Publish Wix site; check Branding embed on live URL |
