/**
 * Zips the `www/` folder produced by `npm run build:web`.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { zipDirectory } from "./lib/zip-dir.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const www = path.join(root, "www");
const outDir = path.join(root, "dist-web");
const zipPath = path.join(outDir, "ai-playground-web.zip");

if (!fs.existsSync(www)) {
  console.error("\n[package-web] www/ not found. Run: npm run build:web\n");
  process.exit(1);
}

const sizeMb = zipDirectory(www, zipPath);
console.log(`\n[package-web] ${zipPath} (${sizeMb} MB)`);
console.log("[package-web] For frontend + backend together, run: npm run package:deploy\n");
