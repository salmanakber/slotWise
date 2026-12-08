/**
 * Writes public/embed/widget.sri.txt for the versioned (immutable) widget bytes.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "0.5.1"; // keep in sync with src/lib/widget-runtime.ts
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const versionedPath = join(root, "public", "embed", `widget.${VERSION}.js`);
const fallbackPath = join(root, "public", "embed", "widget.js");
const sriPath = join(root, "public", "embed", "widget.sri.txt");

const widgetPath = existsSync(versionedPath) ? versionedPath : fallbackPath;
const url = `https://slotwise.hindaralabs.com/embed/widget.${VERSION}.js`;

const bytes = readFileSync(widgetPath);
const sha256Hex = createHash("sha256").update(bytes).digest("hex");
const sha256B64 = createHash("sha256").update(bytes).digest("base64");
const integrity = `sha256-${sha256B64}`;
writeFileSync(
  sriPath,
  [
    `integrity=${integrity}`,
    `sha256-hex=${sha256Hex}`,
    `bytes=${bytes.length}`,
    `file=${widgetPath}`,
    `url=${url}`,
    `script=<script src="${url}" integrity="${integrity}" crossorigin="anonymous"></script>`,
    "",
  ].join("\n"),
);
console.log("Wrote", sriPath);
console.log(integrity);
console.log("url=" + url);
console.log("bytes=" + bytes.length);
