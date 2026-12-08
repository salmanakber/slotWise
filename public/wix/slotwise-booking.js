/**
 * Wix Site Widget (Custom Element) — Slotwise Booking.
 * Registers: slotwise-booking, slotwise-booking-scheduling
 *
 * Attributes: publickey, site, widgetkey, height
 * Live site: stretches full width for Wide board; busts iframe cache via brandingVersion.
 */
(function () {
  var ORIGIN = "https://slotwise.hindaralabs.com";
  var TAGS = ["slotwise-booking", "slotwise-booking-scheduling"];

  function keyFrom(el) {
    var raw =
      el.getAttribute("publickey") ||
      el.getAttribute("publicKey") ||
      el.getAttribute("site") ||
      el.getAttribute("data-site") ||
      "";
    raw = String(raw || "").trim();
    if (!raw || raw.indexOf("{{") === 0) return "";
    if (/^sw_[a-zA-Z0-9]+$/.test(raw)) return raw;
    var m = raw.match(/\/book\/(sw_[a-zA-Z0-9]+)/);
    return m ? m[1] : "";
  }

  function widgetKeyFrom(el) {
    var raw =
      el.getAttribute("widgetkey") ||
      el.getAttribute("widgetKey") ||
      el.getAttribute("data-widget") ||
      "";
    raw = String(raw || "").trim();
    if (!raw || raw.indexOf("{{") === 0) return "";
    return raw;
  }

  function resizeIframe(iframe) {
    try {
      var doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
      if (!doc || !doc.body) return;
      var h = Math.max(doc.body.scrollHeight, doc.documentElement.scrollHeight, 420);
      iframe.style.height = h + "px";
    } catch (_) {}
  }

  function applyHorizontalLayout(el, on) {
    if (on) {
      el.style.setProperty("display", "block", "important");
      el.style.setProperty("width", "100%", "important");
      el.style.setProperty("max-width", "100%", "important");
      el.style.setProperty("min-width", "0", "important");
      el.setAttribute("data-calendar", "HORIZONTAL");
    } else {
      el.style.removeProperty("width");
      el.style.removeProperty("max-width");
      el.removeAttribute("data-calendar");
    }
  }

  function showPlaceholder(root, title, body) {
    root.innerHTML =
      '<div style="font-family:system-ui,sans-serif;padding:24px;border:1px dashed #cbd5e1;border-radius:12px;background:#f8fafc;color:#334155;text-align:center">' +
      '<strong style="display:block;font-size:15px;color:#0f172a;margin-bottom:6px">' +
      title +
      "</strong>" +
      '<span style="font-size:13px;line-height:1.45">' +
      body +
      "</span></div>";
  }

  function bookSrc(key, widgetKey, bust) {
    var q = "?embed=1";
    if (widgetKey) q += "&widget=" + encodeURIComponent(widgetKey);
    if (bust) q += "&_sw=" + encodeURIComponent(String(bust));
    return ORIGIN + "/book/" + encodeURIComponent(key) + q;
  }

  function mountIframe(el, root, key, widgetKey, minH, bust) {
    var src = bookSrc(key, widgetKey, bust || Date.now());
    root.innerHTML = "";
    var iframe = document.createElement("iframe");
    iframe.setAttribute("src", src);
    iframe.setAttribute("title", "Slotwise booking");
    iframe.setAttribute("loading", "eager");
    iframe.setAttribute("allow", "payment *; clipboard-write; fullscreen");
    iframe.style.cssText =
      "width:100%;min-height:" +
      minH +
      "px;height:" +
      minH +
      "px;border:0;display:block;background:transparent;";
    iframe.addEventListener("load", function () {
      resizeIframe(iframe);
      window.setTimeout(function () {
        resizeIframe(iframe);
      }, 800);
    });
    root.appendChild(iframe);
    return iframe;
  }

  async function fetchAppId() {
    var res = await fetch(ORIGIN + "/api/wix/app-public", { credentials: "omit" });
    if (!res.ok) return null;
    var data = await res.json();
    return data && data.appId ? String(data.appId) : null;
  }

  async function peekBranding(key, widgetKey) {
    try {
      var url =
        ORIGIN +
        "/api/v1/sites/" +
        encodeURIComponent(key) +
        (widgetKey ? "?widget=" + encodeURIComponent(widgetKey) : "");
      var res = await fetch(url, { cache: "no-store", credentials: "omit" });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  async function autoLink(el) {
    if (el._swLinking) return el._swLinking;
    el._swLinking = (async function () {
      try {
        var appId = await fetchAppId();
        if (!appId) return null;
        var sdk = await import("https://esm.sh/@wix/sdk@1.21.19");
        var sitePkg = await import("https://esm.sh/@wix/site@1.42.0");
        var client = sdk.createClient({
          auth: sitePkg.site.auth(),
          host: sitePkg.site.host({ applicationId: appId }),
        });
        el.accessTokenListener = client.auth.getAccessTokenInjector();
        await new Promise(function (r) {
          setTimeout(r, 120);
        });
        var existingWidget = widgetKeyFrom(el);
        var res = await client.fetchWithAuth(ORIGIN + "/api/wix/widget-config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ widgetKey: existingWidget || undefined }),
        });
        var data = await res.json().catch(function () {
          return {};
        });
        if (res.status === 402) {
          el._swLimitError = data.error || "Widget limit reached — upgrade your plan.";
          return null;
        }
        if (res.ok && data.publicKey) {
          el.setAttribute("publickey", data.publicKey);
          el.setAttribute("site", data.publicKey);
          if (data.widgetKey) el.setAttribute("widgetkey", data.widgetKey);
          return data;
        }
      } catch (e) {
        console.warn("[slotwise-booking] auto-link failed", e);
      }
      return null;
    })();
    return el._swLinking;
  }

  function createSlotwiseClass() {
    return class SlotwiseBookingElement extends HTMLElement {
      static get observedAttributes() {
        return ["publickey", "site", "widgetkey", "height"];
      }

      constructor() {
        super();
        this._root = null;
        this._swLinking = null;
        this._onVis = null;
        this._onFocus = null;
        this._onMsg = null;
        this._lastRefresh = 0;
      }

      connectedCallback() {
        var self = this;
        this.render(true);

        this._onVis = function () {
          if (document.visibilityState === "visible") self.refreshIfNeeded();
        };
        this._onFocus = function () {
          self.refreshIfNeeded();
        };
        this._onMsg = function (ev) {
          try {
            if (!ev.data || ev.data.source !== "slotwise") return;
            if (ev.data.type === "ready" && ev.data.calendarStyle === "HORIZONTAL") {
              applyHorizontalLayout(self, true);
            } else if (ev.data.type === "ready") {
              applyHorizontalLayout(self, false);
            }
            if (ev.data.type === "resize" && typeof ev.data.height === "number") {
              var iframe = self._root && self._root.querySelector("iframe");
              if (iframe) iframe.style.height = Math.max(420, ev.data.height) + "px";
            }
          } catch (_) {}
        };
        document.addEventListener("visibilitychange", this._onVis);
        window.addEventListener("focus", this._onFocus);
        window.addEventListener("message", this._onMsg);
      }

      disconnectedCallback() {
        if (this._onVis) document.removeEventListener("visibilitychange", this._onVis);
        if (this._onFocus) window.removeEventListener("focus", this._onFocus);
        if (this._onMsg) window.removeEventListener("message", this._onMsg);
        this._onVis = this._onFocus = this._onMsg = null;
      }

      attributeChangedCallback() {
        this.render(false);
      }

      refreshIfNeeded() {
        var now = Date.now();
        if (now - this._lastRefresh < 1500) return;
        this._lastRefresh = now;
        this.render(true);
      }

      render(force) {
        var self = this;
        var minH = parseInt(this.getAttribute("height") || "520", 10) || 520;
        this.style.display = "block";
        this.style.boxSizing = "border-box";
        this.style.minHeight = minH + "px";

        if (!this._root) {
          this._root = document.createElement("div");
          this._root.setAttribute("data-slotwise-host", "1");
          this.appendChild(this._root);
        }

        var key = keyFrom(this);
        var wKey = widgetKeyFrom(this);

        if (key) {
          void (async function () {
            var meta = await peekBranding(key, wKey);
            var style =
              meta && meta.branding && meta.branding.calendarStyle
                ? String(meta.branding.calendarStyle).toUpperCase()
                : "";
            applyHorizontalLayout(self, style === "HORIZONTAL");
            var bust =
              (meta && meta.brandingVersion) ||
              (meta && meta.branding && meta.branding.updatedAt
                ? new Date(meta.branding.updatedAt).getTime()
                : Date.now());
            if (force) bust = Date.now();
            mountIframe(self, self._root, key, wKey, minH, bust);
          })();
          return;
        }

        if (!force && this._root.querySelector("[data-sw-waiting]")) return;

        showPlaceholder(this._root, "Slotwise Booking", "Connecting your booking calendar…");
        this._root.firstChild && this._root.firstChild.setAttribute("data-sw-waiting", "1");

        autoLink(this).then(function (data) {
          if (!self.isConnected) return;
          if (self._swLimitError) {
            showPlaceholder(
              self._root,
              "Upgrade to add another widget",
              self._swLimitError + " Open Slotwise → Plans to upgrade.",
            );
            return;
          }
          if (data && data.publicKey) {
            self.render(true);
            return;
          }
          if (!keyFrom(self)) {
            showPlaceholder(
              self._root,
              "Slotwise Booking",
              "Open <b>Settings</b> once to link this widget, then Publish.",
            );
          }
        });
      }
    };
  }

  TAGS.forEach(function (tag) {
    if (customElements.get(tag)) return;
    try {
      customElements.define(tag, createSlotwiseClass());
    } catch (e) {
      console.warn("[slotwise-booking] define failed for", tag, e);
    }
  });
})();
