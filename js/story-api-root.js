/**
 * Resolves the story-server base URL for browser clients (Settings, stage, lessons).
 * Priority: localStorage → hosted same-origin → #storyApiBase (non-localhost) → localhost dev default.
 */
(function () {
  const LS_KEY = "toonStoryApiBase";
  const LOCAL_DEV = "http://127.0.0.1:3847";

  function isLocalDevUrl(url) {
    try {
      const h = new URL(url).hostname;
      return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
    } catch {
      return false;
    }
  }

  function normalizeStoryApiRoot(raw) {
    let s = String(raw || "").trim();
    if (!s) return "";
    if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
    try {
      const u = new URL(s);
      const path = (u.pathname || "/").replace(/\/+$/, "") || "";
      return `${u.protocol}//${u.host}${path}`;
    } catch {
      return "";
    }
  }

  function hostedDefaultRoot() {
    try {
      const { protocol, hostname, origin } = window.location;
      if (!protocol.startsWith("http")) return "";
      if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]") return "";
      return normalizeStoryApiRoot(origin);
    } catch {
      return "";
    }
  }

  function readLocalStorageRoot() {
    try {
      return normalizeStoryApiRoot(localStorage.getItem(LS_KEY) || "");
    } catch {
      return "";
    }
  }

  function resolveStoryApiRoot() {
    const fromLs = readLocalStorageRoot();
    if (fromLs) return fromLs;

    const hosted = hostedDefaultRoot();
    if (hosted) return hosted;

    const el = document.getElementById("storyApiBase");
    const fromInput = normalizeStoryApiRoot(el?.value || "");
    if (fromInput && !(isLocalDevUrl(fromInput) && !isLocalDevUrl(window.location.href))) {
      return fromInput;
    }

    return LOCAL_DEV;
  }

  function persistStoryApiRoot(url) {
    const normalized = normalizeStoryApiRoot(url);
    if (!normalized) return normalized;
    try {
      localStorage.setItem(LS_KEY, normalized);
    } catch (_) {
      /* ignore */
    }
    const el = document.getElementById("storyApiBase");
    if (el) el.value = normalized;
    return normalized;
  }

  function hydrateStoryApiBaseInput() {
    const resolved = resolveStoryApiRoot();
    const el = document.getElementById("storyApiBase");
    if (el) el.value = resolved;
    try {
      if (!localStorage.getItem(LS_KEY)) localStorage.setItem(LS_KEY, resolved);
    } catch (_) {
      /* ignore */
    }
    return resolved;
  }

  window.QanvazStoryApi = {
    LS_KEY,
    LOCAL_DEV,
    normalizeStoryApiRoot,
    resolveStoryApiRoot,
    persistStoryApiRoot,
    hydrateStoryApiBaseInput,
    hostedDefaultRoot
  };
})();
