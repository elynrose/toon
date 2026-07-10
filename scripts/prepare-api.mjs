/**
 * Builds the Node story API bundle in `api/` for VPS / cloud hosting.
 *
 * On the server after upload:
 *   cd api
 *   cp .env.example .env   # edit secrets + STORY_SERVER_HOST
 *   npm ci --omit=dev
 *   npm start
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const apiDir = path.join(root, "api");

const API_DEPENDENCIES = [
  "@huggingface/transformers",
  "dotenv",
  "ffmpeg-static",
  "firebase-admin",
  "kokoro-js",
  "node-llama-cpp",
  "sqlite3",
  "stripe"
];

const DATA_SKIP_DIR_NAMES = new Set(["hf-cache"]);
const DATA_SKIP_EXTENSIONS = new Set([".gguf", ".sqlite", ".safetensors"]);

function emptyDir(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

function shouldSkipDataEntry(name) {
  const lower = name.toLowerCase();
  if (DATA_SKIP_DIR_NAMES.has(lower)) return true;
  return DATA_SKIP_EXTENSIONS.has(path.extname(lower));
}

function copyDataDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    if (shouldSkipDataEntry(name)) continue;
    const from = path.join(src, name);
    const to = path.join(dest, name);
    const stat = fs.statSync(from);
    if (stat.isDirectory()) copyDataDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

function fail(message) {
  console.error(`\n[prepare-api] ${message}\n`);
  process.exit(1);
}

const rootPkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const dependencies = {};
for (const name of API_DEPENDENCIES) {
  if (!rootPkg.dependencies?.[name]) {
    fail(`missing dependency ${name} in package.json`);
  }
  dependencies[name] = rootPkg.dependencies[name];
}

emptyDir(apiDir);

fs.cpSync(path.join(root, "server"), path.join(apiDir, "server"), { recursive: true });

for (const dir of ["backgrounds", "props"]) {
  const src = path.join(root, dir);
  if (fs.existsSync(src)) fs.cpSync(src, path.join(apiDir, dir), { recursive: true });
}

const dataSrc = path.join(root, "data");
if (fs.existsSync(dataSrc)) copyDataDir(dataSrc, path.join(apiDir, "data"));

const apiPkg = {
  name: "toon-story-api",
  version: rootPkg.version || "1.0.0",
  private: true,
  description: "AI Playground story / AI API server",
  license: rootPkg.license || "MIT",
  type: "module",
  engines: rootPkg.engines || { node: ">=22" },
  scripts: {
    start: "node server/story-server.mjs",
    health: "node -e \"fetch('http://127.0.0.1:'+(process.env.STORY_SERVER_PORT||3847)+'/health').then(r=>r.json()).then(j=>console.log(j)).catch(e=>{console.error(e);process.exit(1)})\""
  },
  dependencies
};
fs.writeFileSync(path.join(apiDir, "package.json"), `${JSON.stringify(apiPkg, null, 2)}\n`, "utf8");

const envExample = fs.readFileSync(path.join(root, ".env.example"), "utf8");
const hostedEnv = `${envExample.trim()}

# Hosted API (required on a VPS — listen on loopback; put nginx in front)
STORY_SERVER_HOST=127.0.0.1
STORY_SERVER_PORT=3847
NODE_ENV=production
`;
fs.writeFileSync(path.join(apiDir, ".env.example"), `${hostedEnv}\n`, "utf8");

fs.writeFileSync(
  path.join(apiDir, "ecosystem.config.cjs"),
  `module.exports = {
  apps: [
    {
      name: "toon-api",
      script: "server/story-server.mjs",
      interpreter: "node",
      cwd: __dirname,
      env: {
        NODE_ENV: "production",
        STORY_SERVER_HOST: "127.0.0.1",
        STORY_SERVER_PORT: "3847"
      }
    }
  ]
};
`,
  "utf8"
);

fs.writeFileSync(
  path.join(apiDir, "DEPLOY-API.txt"),
  `AI Playground — story API (Node backend)
=========================================

Requirements:
  - Node.js 22+
  - Linux x64 recommended (native modules: sqlite3, optional offline AI)

Setup on your server:
  1. Upload this folder (e.g. /var/www/toon/api)
  2. cp .env.example .env
  3. Edit .env:
       STORY_SERVER_HOST=127.0.0.1
       STORY_SERVER_PORT=3847
       NODE_ENV=production
       OPENAI_API_KEY=...            (or set keys in Settings UI after deploy)
       FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON=...  (for sign-in + Pro entitlements)
       STRIPE_SECRET_KEY=...         (optional billing)
  4. npm ci --omit=dev
  5. npm start
     Or with PM2: pm2 start ecosystem.config.cjs

Reverse proxy (nginx) should forward HTTPS to http://127.0.0.1:3847
See ../nginx.example.conf in the full deploy bundle.

Health check: GET /health
API routes:    GET/POST /api/...
`,
  "utf8"
);

console.log("[prepare-api] wrote", apiDir);
console.log("[prepare-api] on server run: cd api && cp .env.example .env && npm ci --omit=dev && npm start");
