import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const www = path.join(root, "www");

const ROOT_EXTENSIONS = new Set([".html", ".css", ".js"]);
const COPY_DIRS = ["characters", "backgrounds", "props", "data", "js"];

function emptyDir(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

emptyDir(www);

for (const name of fs.readdirSync(root)) {
  const p = path.join(root, name);
  if (!fs.statSync(p).isFile()) continue;
  const ext = path.extname(name).toLowerCase();
  if (ROOT_EXTENSIONS.has(ext)) {
    fs.copyFileSync(p, path.join(www, name));
  }
}

const entry = "app.html";
const entryPath = path.join(root, entry);
if (!fs.existsSync(entryPath)) {
  console.error(`prepare-www: missing ${entry}`);
  process.exit(1);
}
fs.copyFileSync(entryPath, path.join(www, "index.html"));

for (const dir of COPY_DIRS) {
  const src = path.join(root, dir);
  if (!fs.existsSync(src)) continue;
  fs.cpSync(src, path.join(www, dir), { recursive: true });
}

const iosPublic = path.join(root, "ios", "App", "App", "public");
if (fs.existsSync(path.dirname(iosPublic))) {
  emptyDir(iosPublic);
  fs.cpSync(www, iosPublic, { recursive: true });
  console.log("prepare-www: synced Capacitor public →", iosPublic);
} else {
  console.warn("prepare-www: ios/App/App/public not found — skip iOS sync");
}

console.log("prepare-www: wrote", www);
