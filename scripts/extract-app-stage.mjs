import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(root, "app.html");
const html = fs.readFileSync(htmlPath, "utf8");

const anchor = `<script src="video-gallery-store.js"></script>`;
const idx = html.indexOf(anchor);
if (idx < 0) {
  console.error("extract-app-stage: anchor not found");
  process.exit(1);
}
const rest = html.slice(idx + anchor.length);
const scriptOpen = "<script>";
const scriptClose = "</script>";
const start = rest.indexOf(scriptOpen);
if (start < 0) {
  console.error("extract-app-stage: opening script not found");
  process.exit(1);
}
const innerStart = start + scriptOpen.length;
const endTag = rest.indexOf(scriptClose, innerStart);
if (endTag < 0) {
  console.error("extract-app-stage: closing script not found");
  process.exit(1);
}
const js = rest.slice(innerStart, endTag).trimEnd() + "\n";
const outDir = path.join(root, "js");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "app-stage.js");
fs.writeFileSync(outPath, js);
console.log("extract-app-stage: wrote", outPath, `(${js.length} bytes)`);
