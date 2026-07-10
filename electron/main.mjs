import { app, BrowserWindow, dialog } from "electron";
import http from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Dev: repo root. Packaged: app.asar root (Electron can read bundled files from here). */
function resolveProjectRoot() {
  if (app.isPackaged) return app.getAppPath();
  return path.resolve(__dirname, "..");
}

let projectRoot = path.resolve(__dirname, "..");
const uiPort = Number(process.env.ELECTRON_UI_PORT || 3846);
const storyPort = Number(process.env.STORY_SERVER_PORT || 3847);

let uiServer;
let storyServerModule = null;
let storyServerStartPromise = null;

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".webm": "video/webm",
  ".txt": "text/plain; charset=utf-8"
};

function resolveSafePath(rawPathname) {
  const decoded = decodeURIComponent(rawPathname || "/");
  const requested = decoded === "/" ? "/app.html" : decoded;
  const joined = path.join(projectRoot, requested);
  const normalizedRoot = path.normalize(projectRoot + path.sep);
  const normalizedFile = path.normalize(joined);
  if (!normalizedFile.startsWith(normalizedRoot)) return null;
  return normalizedFile;
}

function createUiServer() {
  return http.createServer((req, res) => {
    const pathname = String(req.url || "/").split("?")[0] || "/";
    const filePath = resolveSafePath(pathname);
    if (!filePath || !existsSync(filePath)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    let stat;
    try {
      stat = statSync(filePath);
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Unable to read file");
      return;
    }

    if (stat.isDirectory()) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Directory listing disabled");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const headers = { "Content-Type": contentTypes[ext] || "application/octet-stream" };
    // Avoid stale app-stage.js / CSS during development (Chromium caches aggressively without this).
    if ([".html", ".htm", ".js", ".mjs", ".css", ".json"].includes(ext)) {
      headers["Cache-Control"] = "no-store, max-age=0";
    }
    res.writeHead(200, headers);
    createReadStream(filePath).pipe(res);
  });
}

async function startUiServer() {
  if (uiServer) return;
  uiServer = createUiServer();
  await new Promise((resolve, reject) => {
    uiServer.once("error", reject);
    uiServer.listen(uiPort, "127.0.0.1", resolve);
  });
}

async function startStoryServer() {
  if (storyServerStartPromise) return storyServerStartPromise;
  process.env.STORY_SERVER_EMBED = "1";
  process.env.STORY_SERVER_PORT = String(storyPort);
  process.env.TOON_PACKAGED = app.isPackaged ? "1" : "0";
  if (app.isPackaged && !process.env.NODE_ENV) {
    process.env.NODE_ENV = "production";
  }
  const storyPath = path.join(projectRoot, "server", "story-server.mjs");
  const href = pathToFileURL(storyPath).href;
  storyServerStartPromise = (async () => {
    try {
      storyServerModule = await import(href);
      await storyServerModule.startServer();
    } catch (e) {
      storyServerStartPromise = null;
      storyServerModule = null;
      throw e;
    }
  })();
  return storyServerStartPromise;
}

function stopStoryServer() {
  if (storyServerModule?.stopStoryHttpServer) {
    void storyServerModule.stopStoryHttpServer().catch(() => {});
  }
  storyServerModule = null;
  storyServerStartPromise = null;
}

async function createMainWindow() {
  projectRoot = resolveProjectRoot();
  await startUiServer();
  await startStoryServer();

  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true
    }
  });

  await win.loadURL(`http://127.0.0.1:${uiPort}/login.html`);
}

app.whenReady().then(async () => {
  try {
    await createMainWindow();
  } catch (error) {
    await dialog.showErrorBox("Failed to launch Qanvaz", String(error));
    app.quit();
    return;
  }

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  stopStoryServer();
  if (uiServer) {
    uiServer.close();
    uiServer = null;
  }
});
