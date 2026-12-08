import type { Metadata } from "next";
import { WixGuideClient } from "./wix-guide-client";

export const metadata: Metadata = {
  title: "Wix install guide — Slotwise",
  description:
    "Place Slotwise Booking on your Wix site with the Editor App Widget — no copy/paste.",
  alternates: { canonical: "/docs/wix" },
  robots: { index: true, follow: true },
};

export default function WixDocsPage() {
  return <WixGuideClient />;
}
