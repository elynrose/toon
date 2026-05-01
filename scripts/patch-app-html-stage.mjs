/**
 * Replaces the large inline script after video-gallery-store.js with js/app-stage.js.
 * Run after extract-app-stage.mjs when regenerating from a backup.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(root, "app.html");
let html = fs.readFileSync(htmlPath, "utf8");

const anchor = `<script src="video-gallery-store.js"></script>`;
const i = html.indexOf(anchor);
if (i < 0) {
  console.error("patch-app-html-stage: anchor not found");
  process.exit(1);
}
const pos = i + anchor.length;
const rest = html.slice(pos);
const s = rest.indexOf("<script>");
const e = rest.indexOf("</script>", s);
if (s < 0 || e < 0) {
  console.error("patch-app-html-stage: script block not found");
  process.exit(1);
}
const endClose = e + "</script>".length;
const replacement = `\n  <script src="js/app-stage.js"></script>\n`;
html = html.slice(0, pos + s) + replacement + html.slice(pos + endClose);
fs.writeFileSync(htmlPath, html);
console.log("patch-app-html-stage: updated", htmlPath);
