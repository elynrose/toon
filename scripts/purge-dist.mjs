/**
 * Removes all top-level dist-* directories under the project root.
 * Deletes nested app.asar files first (common Windows lock) with brief retries.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function unlinkWithRetries(file, attempts = 4) {
  for (let i = 0; i < attempts; i++) {
    try {
      fs.unlinkSync(file);
      return true;
    } catch {
      await sleep(150 + i * 100);
    }
  }
  return false;
}

function walkAsarFiles(dir, out) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkAsarFiles(p, out);
    else if (e.name === "app.asar" || e.name === "default_app.asar") out.push(p);
  }
}

async function main() {
  const distDirs = fs
    .readdirSync(root, { withFileTypes: true })
    .filter(d => d.isDirectory() && d.name.startsWith("dist"))
    .map(d => path.join(root, d.name));

  for (const d of distDirs) {
    const asars = [];
    walkAsarFiles(d, asars);
    for (const f of asars) {
      const ok = await unlinkWithRetries(f);
      console.log(ok ? "deleted" : "could not delete (locked?)", f.slice(root.length + 1));
    }
    try {
      fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      console.log("removed", path.basename(d));
    } catch (e) {
      console.warn("partial remove", path.basename(d), e?.message || e);
    }
  }

  console.log("purge-dist: done");
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
