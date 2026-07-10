/**
 * Builds the static web bundle in `www/` for upload to a web server (or Capacitor iOS).
 *
 * Web release (landing page as index.html):
 *   npm run build:web
 *
 * Capacitor iOS (app stage as index.html):
 *   npm run mobile:prepare
 *
 * Optional env:
 *   WEB_STORY_API_URL — written to www/web-config.json for the hosted API base URL
 *   WEB_AUTH_MODE     — off | optional | required (default optional)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const www = path.join(root, "www");

const webPackage = process.env.WEB_PACKAGE === "1";
const capacitorEntry = !webPackage;

const ROOT_EXTENSIONS = new Set([".html", ".css", ".js", ".svg"]);
const ROOT_SKIP_FILES = new Set([
  "firebase-config.example.js",
  "firebase-config.js",
  "debug-facings.html"
]);
const COPY_DIRS = ["characters", "backgrounds", "props", "js"];

const DATA_SKIP_DIR_NAMES = new Set(["hf-cache"]);
const DATA_SKIP_EXTENSIONS = new Set([".gguf", ".sqlite", ".safetensors"]);

function emptyDir(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function shouldSkipDataEntry(name) {
  const lower = name.toLowerCase();
  if (DATA_SKIP_DIR_NAMES.has(lower)) return true;
  const ext = path.extname(lower);
  return DATA_SKIP_EXTENSIONS.has(ext);
}

function copyDataDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    if (shouldSkipDataEntry(name)) continue;
    const from = path.join(src, name);
    const to = path.join(dest, name);
    const stat = fs.statSync(from);
    if (stat.isDirectory()) {
      copyDataDir(from, to);
    } else {
      fs.copyFileSync(from, to);
    }
  }
}

function fail(message) {
  console.error(`\n[prepare-www] ${message}\n`);
  process.exit(1);
}

/** @returns {"off" | "optional" | "required"} */
function resolveWebAuthMode() {
  const raw = String(process.env.WEB_AUTH_MODE || "").trim().toLowerCase();
  if (raw === "off" || raw === "none" || raw === "disabled" || raw === "0") return "off";
  if (raw === "required" || raw === "on" || raw === "strict" || raw === "1") return "required";
  if (raw === "optional") return "optional";
  return "optional";
}

function firebaseConfigIsReal(source) {
  return Boolean(source) && !/REPLACE_ME/.test(source);
}

function assertFirebaseConfigForBuild() {
  const configPath = path.join(root, "firebase-config.js");
  if (!fs.existsSync(configPath)) {
    fail(
      "firebase-config.js is missing. Copy firebase-config.example.js to firebase-config.js and add your Firebase web config, or set WEB_AUTH_MODE=off or optional."
    );
  }
  const source = fs.readFileSync(configPath, "utf8");
  if (!firebaseConfigIsReal(source)) {
    fail(
      "firebase-config.js still contains REPLACE_ME placeholders. Add your Firebase web config, or set WEB_AUTH_MODE=off or optional."
    );
  }
}

function writeFirebaseConfigForWeb(authMode) {
  const dest = path.join(www, "firebase-config.js");
  const realPath = path.join(root, "firebase-config.js");
  const examplePath = path.join(root, "firebase-config.example.js");

  if (authMode === "required") {
    assertFirebaseConfigForBuild();
    fs.copyFileSync(realPath, dest);
    return;
  }

  if (authMode === "optional" && fs.existsSync(realPath)) {
    const source = fs.readFileSync(realPath, "utf8");
    if (firebaseConfigIsReal(source)) {
      fs.copyFileSync(realPath, dest);
      return;
    }
  }

  if (!fs.existsSync(examplePath)) {
    fail("firebase-config.example.js is missing.");
  }
  fs.copyFileSync(examplePath, dest);
}

function writeWebConfig(authMode) {
  const storyApiBase = String(process.env.WEB_STORY_API_URL || "").trim();
  const payload = {
    storyApiBase,
    authMode,
    builtAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(www, "web-config.json"), `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

function patchLandingLinksForOpenAccess() {
  const indexPath = path.join(www, "index.html");
  if (!fs.existsSync(indexPath)) return;
  let html = fs.readFileSync(indexPath, "utf8");
  html = html.replace(/href="login\.html"/g, 'href="app.html"');
  fs.writeFileSync(indexPath, html, "utf8");
}

function writeDeployNotes(authMode) {
  const authNote =
    authMode === "off"
      ? "Login is OFF (WEB_AUTH_MODE=off). No firebase-config.js required."
      : authMode === "optional"
        ? "Login is optional. Ship firebase-config.js only if you want sign-in."
        : "Login is REQUIRED. firebase-config.js must be configured at build time.";

  const notes = `Qanvaz — static web bundle
========================

Upload everything in this folder to your web server's public document root
(for example public_html/, www/, or /var/www/html/).

Entry points:
  index.html   — marketing landing page
  login.html   — sign-in (Firebase, when login enabled)
  app.html     — main stage
  lessons.html — lesson catalog
  gallery.html — gallery
  settings.html — API keys and story server URL

Auth: ${authNote}
Set matching AUTH_MODE in api/.env (e.g. AUTH_MODE=off for no-login self-host).

Story API (required for AI features):
  The UI talks to the Node story server. Host it on the same domain (reverse proxy)
  or another HTTPS origin, then set the URL in Settings or build with WEB_STORY_API_URL.

Files not included (by design):
  - .env, service-account JSON, SQLite databases, GGUF weights, hf-cache
`;
  fs.writeFileSync(path.join(www, "DEPLOY.txt"), notes, "utf8");
}

const webAuthMode = resolveWebAuthMode();
emptyDir(www);

for (const name of fs.readdirSync(root)) {
  const p = path.join(root, name);
  if (!fs.statSync(p).isFile()) continue;
  if (ROOT_SKIP_FILES.has(name)) continue;
  const ext = path.extname(name).toLowerCase();
  if (!ROOT_EXTENSIONS.has(ext)) continue;
  fs.copyFileSync(p, path.join(www, name));
}

if (capacitorEntry) {
  const entry = "app.html";
  const entryPath = path.join(root, entry);
  if (!fs.existsSync(entryPath)) {
    fail(`missing ${entry}`);
  }
  fs.copyFileSync(entryPath, path.join(www, "index.html"));
  console.log("prepare-www: index.html ← app.html (Capacitor entry)");
} else if (!fs.existsSync(path.join(www, "index.html"))) {
  fail("missing index.html for web package");
}

for (const dir of COPY_DIRS) {
  const src = path.join(root, dir);
  if (!fs.existsSync(src)) continue;
  fs.cpSync(src, path.join(www, dir), { recursive: true });
}

const dataSrc = path.join(root, "data");
if (fs.existsSync(dataSrc)) {
  copyDataDir(dataSrc, path.join(www, "data"));
}

writeFirebaseConfigForWeb(webAuthMode);
writeWebConfig(webAuthMode);
if (webAuthMode === "off") {
  patchLandingLinksForOpenAccess();
}
if (webPackage) writeDeployNotes(webAuthMode);

if (capacitorEntry) {
  const iosPublic = path.join(root, "ios", "App", "App", "public");
  if (fs.existsSync(path.dirname(iosPublic))) {
    emptyDir(iosPublic);
    fs.cpSync(www, iosPublic, { recursive: true });
    console.log("prepare-www: synced Capacitor public →", iosPublic);
  } else {
    console.warn("prepare-www: ios/App/App/public not found — skip iOS sync");
  }
}

console.log("prepare-www: wrote", www);
console.log(`prepare-www: WEB_AUTH_MODE=${webAuthMode}`);
if (webPackage) {
  console.log("prepare-www: web bundle ready — run npm run package:web to create a zip");
}
