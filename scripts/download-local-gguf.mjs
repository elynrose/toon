/**
 * Download a GGUF into data/models for embedded offline LLM (bundled or upgrade slot).
 *
 * Usage:
 *   node scripts/download-local-gguf.mjs --bundled
 *   node scripts/download-local-gguf.mjs --upgrade
 *
 * Env (see data/models/README.md):
 *   --bundled  uses BUNDLED_GGUF_URL and optional BUNDLED_GGUF_SHA256
 *   --upgrade  uses LOCAL_LLM_UPGRADE_URL and optional LOCAL_LLM_UPGRADE_SHA256
 *
 * Loads .env from project root when present.
 */

import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "node:url";
import {
  downloadGgufFromUrl,
  defaultModelsDir,
  BUNDLED_GGUF_NAME,
  UPGRADE_GGUF_NAME
} from "../server/local-ai.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");
dotenv.config({ path: path.join(PROJECT_ROOT, ".env") });

const bundled = process.argv.includes("--bundled");
const upgrade = process.argv.includes("--upgrade");
const mode = bundled ? "bundled" : upgrade ? "upgrade" : null;

if (!mode) {
  console.error("Usage: node scripts/download-local-gguf.mjs --bundled | --upgrade");
  process.exit(1);
}

const url =
  mode === "bundled"
    ? String(process.env.BUNDLED_GGUF_URL || "").trim()
    : String(process.env.LOCAL_LLM_UPGRADE_URL || "").trim();

const expectedSha256 =
  mode === "bundled"
    ? String(process.env.BUNDLED_GGUF_SHA256 || "").trim() || undefined
    : String(process.env.LOCAL_LLM_UPGRADE_SHA256 || "").trim() || undefined;

if (!url) {
  const key = mode === "bundled" ? "BUNDLED_GGUF_URL" : "LOCAL_LLM_UPGRADE_URL";
  console.error(`Missing ${key} in environment or .env`);
  process.exit(1);
}

const dest = path.join(defaultModelsDir(), mode === "bundled" ? BUNDLED_GGUF_NAME : UPGRADE_GGUF_NAME);

console.error(`Downloading to ${dest} …`);
const result = await downloadGgufFromUrl({ url, destAbsolutePath: dest, expectedSha256 });
console.error(`Done. ${result.bytes} bytes → ${result.path}`);
