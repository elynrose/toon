/**
 * Zips the `api/` folder produced by `npm run build:api`.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { zipDirectory } from "./lib/zip-dir.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const api = path.join(root, "api");
const outDir = path.join(root, "dist-deploy");
const zipPath = path.join(outDir, "ai-playground-api.zip");

if (!fs.existsSync(api)) {
  console.error("\n[package-api] api/ not found. Run: npm run build:api\n");
  process.exit(1);
}

const sizeMb = zipDirectory(api, zipPath);
console.log(`\n[package-api] ${zipPath} (${sizeMb} MB)`);
console.log("[package-api] On server: extract, cp .env.example .env, npm ci --omit=dev, npm start\n");
