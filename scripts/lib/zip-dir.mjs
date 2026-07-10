/**
 * Shared zip helper for deploy packaging scripts.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export function zipDirectory(sourceDir, zipPath) {
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`Source directory not found: ${sourceDir}`);
  }
  fs.mkdirSync(path.dirname(zipPath), { recursive: true });
  if (fs.existsSync(zipPath)) fs.rmSync(zipPath, { force: true });

  if (process.platform === "win32") {
    const ps = [
      "Compress-Archive",
      `-Path "${sourceDir.replace(/"/g, '`"')}\\*"`,
      `-DestinationPath "${zipPath.replace(/"/g, '`"')}"`,
      "-Force"
    ].join(" ");
    const r = spawnSync("powershell", ["-NoProfile", "-Command", ps], { stdio: "inherit" });
    if (r.status !== 0) throw new Error("Compress-Archive failed");
  } else {
    const r = spawnSync("zip", ["-r", zipPath, "."], { cwd: sourceDir, stdio: "inherit" });
    if (r.status !== 0) throw new Error("zip failed");
  }

  const sizeMb = (fs.statSync(zipPath).size / (1024 * 1024)).toFixed(1);
  return sizeMb;
}
