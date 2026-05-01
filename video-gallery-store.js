/**
 * Persists completed screen recordings for the Video Gallery page (IndexedDB).
 * Exposed as window.ToonVideoGallery.
 */
(function (global) {
  const DB_NAME = "toonVideoGallery";
  const DB_VERSION = 1;
  const STORE = "recordings";

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = event => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id" });
        }
      };
    });
  }

  function captureVideoPosterBlob(videoBlob, maxWidth) {
    const cap = typeof maxWidth === "number" ? maxWidth : 280;
    const url = URL.createObjectURL(videoBlob);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.preload = "auto";
    video.src = url;

    return new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        URL.revokeObjectURL(url);
      };
      const done = (fn, arg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(arg);
      };

      const timer = setTimeout(() => {
        cleanup();
        done(resolve, null);
      }, 12000);

      video.onerror = () => {
        cleanup();
        done(reject, new Error("Could not load video for thumbnail"));
      };

      video.onloadeddata = () => {
        try {
          const dur = Number(video.duration);
          const t0 = Number.isFinite(dur) && dur > 0 ? Math.min(0.08, dur * 0.05) : 0.05;
          video.currentTime = Math.max(0.001, t0);
        } catch {
          video.currentTime = 0.05;
        }
      };

      video.onseeked = () => {
        try {
          const w = video.videoWidth;
          const h = video.videoHeight;
          if (!w || !h) {
            cleanup();
            done(resolve, null);
            return;
          }
          const scale = Math.min(1, cap / w);
          const cw = Math.max(1, Math.round(w * scale));
          const ch = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement("canvas");
          canvas.width = cw;
          canvas.height = ch;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            cleanup();
            done(resolve, null);
            return;
          }
          ctx.drawImage(video, 0, 0, cw, ch);
          canvas.toBlob(
            blob => {
              cleanup();
              done(resolve, blob);
            },
            "image/jpeg",
            0.85
          );
        } catch (e) {
          cleanup();
          done(reject, e);
        }
      };

      video.load();
    });
  }

  async function addRecordingFromBlob(fileName, blob) {
    if (!blob || typeof indexedDB === "undefined") return null;
    const id =
      global.crypto && typeof global.crypto.randomUUID === "function"
        ? global.crypto.randomUUID()
        : `rec-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const createdAt = Date.now();
    const mimeType = blob.type || "video/webm";
    let posterBlob = null;
    try {
      posterBlob = await captureVideoPosterBlob(blob);
    } catch {
      posterBlob = null;
    }

    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.oncomplete = () => resolve(id);
      tx.onerror = () => reject(tx.error);
      tx.objectStore(STORE).put({
        id,
        fileName: String(fileName || "recording.webm"),
        mimeType,
        createdAt,
        blob,
        posterBlob
      });
    });
  }

  async function listRecordings() {
    if (typeof indexedDB === "undefined") return [];
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function getRecording(id) {
    if (!id || typeof indexedDB === "undefined") return null;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  global.ToonVideoGallery = {
    addRecordingFromBlob,
    listRecordings,
    getRecording
  };
})(typeof window !== "undefined" ? window : globalThis);
