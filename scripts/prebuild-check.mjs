/**
 * Validates release prerequisites before electron-builder runs.
 * Fails the build when firebase-config.js is missing or still has placeholders.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const firebaseConfigPath = path.join(root, "firebase-config.js");

function fail(message) {
  console.error(`\n[prebuild] ${message}\n`);
  process.exit(1);
}

function warn(message) {
  console.warn(`[prebuild] warning: ${message}`);
}

if (!existsSync(firebaseConfigPath)) {
  fail(
    "firebase-config.js is missing. Copy firebase-config.example.js to firebase-config.js and add your Firebase web app config before building installers."
  );
}

const source = readFileSync(firebaseConfigPath, "utf8");
if (/REPLACE_ME/.test(source)) {
  fail(
    "firebase-config.js still contains REPLACE_ME placeholders. Production builds require a real Firebase web config."
  );
}

const sqlitePath = path.join(root, "data", "settings.sqlite");
if (existsSync(sqlitePath)) {
  warn("data/settings.sqlite exists locally; it is excluded from installers but verify dist output before publishing.");
}

const envPath = path.join(root, ".env");
if (existsSync(envPath)) {
  warn(".env exists locally; it is excluded from installers but never upload secrets with release artifacts.");
}

console.log("[prebuild] firebase-config.js looks ready for release.");
