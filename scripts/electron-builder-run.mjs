/**
 * Invokes electron-builder CLI with CSC_IDENTITY_AUTO_DISCOVERY=false (no cross-env).
 * Usage: node scripts/electron-builder-run.mjs [--win] [--dir] [...]
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
process.env.CSC_IDENTITY_AUTO_DISCOVERY = "false";

const require = createRequire(import.meta.url);
let cliPath;
try {
  const pkgJson = path.dirname(require.resolve("electron-builder/package.json"));
  cliPath = path.join(pkgJson, "cli.js");
} catch {
  console.error("electron-builder is not installed. Run: npm install");
  process.exit(1);
}

const args = process.argv.slice(2);
const r = spawnSync(process.execPath, [cliPath, ...args], {
  stdio: "inherit",
  cwd: root,
  env: process.env,
  shell: false
});
process.exit(r.status === null ? 1 : r.status);
