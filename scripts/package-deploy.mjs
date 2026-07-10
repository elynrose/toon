/**
 * Full deploy bundle: static web + Node API + nginx example + docs.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { zipDirectory } from "./lib/zip-dir.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const www = path.join(root, "www");
const api = path.join(root, "api");
const deployDir = path.join(root, "dist-deploy");
const bundleDir = path.join(deployDir, "ai-playground");
const zipPath = path.join(deployDir, "ai-playground-deploy.zip");

function run(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...env },
    shell: process.platform === "win32"
  });
  if (r.status !== 0) process.exit(r.status === null ? 1 : r.status);
}

const webAuthMode = String(process.env.WEB_AUTH_MODE || "optional").trim().toLowerCase();
const authMode = String(process.env.AUTH_MODE || "").trim().toLowerCase();

run("npm", ["run", "build:web"]);
run("npm", ["run", "build:api"]);

if (fs.existsSync(bundleDir)) fs.rmSync(bundleDir, { recursive: true, force: true });
fs.mkdirSync(bundleDir, { recursive: true });

fs.cpSync(www, path.join(bundleDir, "web"), { recursive: true });
fs.cpSync(api, path.join(bundleDir, "api"), { recursive: true });
fs.copyFileSync(path.join(root, "deploy", "nginx.example.conf"), path.join(bundleDir, "nginx.example.conf"));

const docsDir = path.join(bundleDir, "docs");
fs.mkdirSync(docsDir, { recursive: true });
for (const name of ["DEPLOY.md", "OFFLINE-SETUP.md"]) {
  const src = path.join(root, "docs", name);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(docsDir, name));
}

const storyApiUrl = String(process.env.WEB_STORY_API_URL || "").trim();
const deployNotes = `Qanvaz — full deploy bundle
==================================

This archive contains:

  web/                 Static frontend (upload to nginx root)
  api/                 Node story server (run with npm ci && npm start)
  nginx.example.conf   Reverse-proxy example for same-domain /api/
  docs/DEPLOY.md       Full server setup guide
  docs/OFFLINE-SETUP.md  Run without OpenAI (Whisper + Kokoro + Ollama)

Build settings for this bundle:
  WEB_AUTH_MODE=${webAuthMode || "(default optional)"}
  AUTH_MODE=${authMode || "(set in api/.env after upload)"}
  WEB_STORY_API_URL=${storyApiUrl || "(set in Settings after upload)"}

Quick start (Linux VPS)
-----------------------
1. Extract to /var/www/qanvaz/
2. API:
     cd /var/www/qanvaz/api
     cp .env.example .env
     # Minimal no-login cloud:
     #   AUTH_MODE=off
     #   ENTITLEMENTS_RELAXED=1
     #   OPENAI_API_KEY=sk-...
     # Minimal offline (no OpenAI):
     #   AUTH_MODE=off
     #   ENTITLEMENTS_RELAXED=1
     #   OFFLINE_AI=on
     #   (install Ollama on server + ollama pull gemma2:2b)
     npm ci --omit=dev
     npm start
3. Web: point nginx root to /var/www/qanvaz/web (see nginx.example.conf)
4. Open https://yourdomain.com → Settings → Story API URL → https://yourdomain.com

Read docs/OFFLINE-SETUP.md for full offline instructions.
Read docs/DEPLOY.md for auth modes, nginx, and troubleshooting.

Source: https://github.com/elynrose/toon
`;
fs.writeFileSync(path.join(bundleDir, "DEPLOY.txt"), deployNotes, "utf8");

const sizeMb = zipDirectory(bundleDir, zipPath);
console.log(`\n[package-deploy] ${zipPath} (${sizeMb} MB)`);
console.log("[package-deploy] Extract on your server and follow DEPLOY.txt\n");
