/**
 * Removes known electron-builder output dirs. Includes prior `dist-win-out-*`
 * safe builds; run before `npm run build:win:safe` if you want a clean slate.
 * Stale `resources/app.asar` may stay locked — close Explorer/AV or reboot.
 */
import { spawnSync } from "node:child_process";
import { readdirSync, statSync, unlinkSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

if (process.platform === "win32") {
  spawnSync("taskkill", ["/F", "/IM", "electron.exe", "/T"], { stdio: "ignore" });
  spawnSync("taskkill", ["/F", "/IM", "AI Playground.exe", "/T"], { stdio: "ignore" });
}

const EXACT_NAMES = new Set([
  "dist-app",
  "dist-build-win",
  "dist-electron",
  "dist-electron-ai-playground",
  "dist-electron-out",
  "dist-electron-rebuild",
  "dist-release-windows",
  "dist-rebuild-temp",
  "dist-win-rebuild",
]);

const isLockedAsar = (abs) =>
  /[/\\]resources[/\\]app\.asar$/i.test(abs.replaceAll("/", "\\"));

function walkRemoveFiles(dir) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, name.name);
    if (name.isDirectory()) walkRemoveFiles(p);
    else if (!isLockedAsar(p)) {
      try {
        unlinkSync(p);
      } catch {
        /* skip */
      }
    }
  }
}

function dirsToClean() {
  const paths = [];
  for (const name of readdirSync(root)) {
    if (!statSync(join(root, name)).isDirectory()) continue;
    if (EXACT_NAMES.has(name) || /^dist-win-out-[a-f0-9]{8}$/i.test(name)) {
      paths.push(join(root, name));
    }
  }
  return paths;
}

const rmOpts = { recursive: true, force: true, maxRetries: 5, retryDelay: 150 };

let removed = 0;
for (const full of dirsToClean()) {
  walkRemoveFiles(full);
  try {
    rmSync(full, rmOpts);
    removed++;
    console.log("removed", full.slice(root.length + 1));
  } catch {
    console.warn("partial:", full.slice(root.length + 1), "(close AI Playground / Explorer, or delete the folder manually)");
  }
}

console.log(removed ? `Done (${removed} dirs removed).` : "Nothing removed.");
