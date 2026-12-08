import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Avoid picking a parent workspace lockfile outside this repo
  outputFileTracingRoot: path.join(__dirname),
  images: {
    remotePatterns: [],
  },
  // In-page Webflow embed: script + public booking APIs must be CORS-readable.
  // Wix Dashboard Page extension iframes /wix/app (+ nested /dashboard).
  async headers() {
    const wixFrameAncestors =
      "frame-ancestors 'self' https://manage.wix.com https://*.wix.com https://*.wixsite.com https://editor.wix.com https://*.editor.wix.com https://*.editorx.com https://*.wixstudio.io https://*.wixstudio.com";
    return [
      {
        // Unversioned alias — short cache; do not use for SRI / Custom Code
        source: "/embed/widget.js",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, HEAD, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Accept" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
          { key: "Timing-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=300" },
        ],
      },
      {
        // Immutable versioned runtime (Finding 3) — content at this URL never changes
        source: "/embed/widget.:version.js",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, HEAD, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Accept" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
          { key: "Timing-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/embed/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, HEAD, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Accept" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
          { key: "Timing-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
      {
        source: "/api/v1/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, PUT, PATCH, DELETE, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Accept, Authorization" },
          { key: "Access-Control-Max-Age", value: "86400" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        // Editor settings panel + site widget auto-link (cross-origin)
        source: "/api/wix/widget-config",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Accept, Authorization" },
          { key: "Access-Control-Max-Age", value: "86400" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/api/wix/app-public",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Accept" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/api/wix/widget-brand",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Accept, Authorization" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/api/wix/session",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Accept, Authorization" },
          { key: "Access-Control-Allow-Credentials", value: "true" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
      {
        source: "/wix/app",
        headers: [
          // Allow Wix admin to iframe this page (do not set X-Frame-Options DENY)
          { key: "Content-Security-Policy", value: wixFrameAncestors },
        ],
      },
      {
        source: "/wix/widget/:path*",
        headers: [
          { key: "Content-Security-Policy", value: wixFrameAncestors },
        ],
      },
      {
        source: "/wix/slotwise-booking.js",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
          // Short cache — tag-name / auto-link fixes must reach Editor quickly
          { key: "Cache-Control", value: "public, max-age=60, must-revalidate" },
        ],
      },
      {
        source: "/dashboard/:path*",
        headers: [
          { key: "Content-Security-Policy", value: wixFrameAncestors },
        ],
      },
      {
        source: "/dashboard",
        headers: [
          { key: "Content-Security-Policy", value: wixFrameAncestors },
        ],
      },
    ];
  },
};

export default nextConfig;
