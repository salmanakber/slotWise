# Wix extensions (Slotwise)

## Dashboard page (admin inside Wix)

| Field | Value |
|-------|--------|
| Menu label | **Slotwise** |
| URL | `https://slotwise.hindaralabs.com/wix/app` |

## Site Widget — customer booking block (no copy/paste)

| Field | Value |
|-------|--------|
| Widget name | **Slotwise Booking** |
| Tag name | `slotwise-booking` |
| Script URL | `https://slotwise.hindaralabs.com/wix/slotwise-booking.js` |
| Settings URL | `https://slotwise.hindaralabs.com/wix/widget/settings` |
| Essential | **No** (must appear under Add → App Widgets) |
| Thumbnail | `https://slotwise.hindaralabs.com/logo.png` |

### Owner flow

1. Install Slotwise on the site  
2. Wix Editor → **+** → **App Widgets** → **Slotwise Booking**  
3. Drop on page → **Settings** (links public key) → **Publish**

### Files

| Path | Role |
|------|------|
| `public/wix/slotwise-booking.js` | Custom element |
| `/wix/widget/settings` | Editor settings panel |
| `/api/wix/widget-config` | Resolves `publicKey` for this instance |

Webflow Designer Extension is separate — do not change it for Wix work.
