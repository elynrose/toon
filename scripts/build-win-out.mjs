/**
 * Windows build to dist-win-out-<random> so electron-builder does not fight
 * a locked dist-app/win-unpacked/resources/app.asar (e.g. app still running).
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = `dist-win-out-${randomBytes(4).toString("hex")}`;
const env = { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" };
const r = spawnSync(
  "npx",
  ["electron-builder", "--win", "--config.directories.output=" + out],
  { cwd: root, env, stdio: "inherit", shell: true }
);
process.exit(r.status === null ? 1 : r.status);
