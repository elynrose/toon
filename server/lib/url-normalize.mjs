/** Normalizes story API base URL for persistence and requests. */
export function normalizeStoryApiBase(raw) {
  let s = String(raw || "").trim();
  if (!s) return "http://localhost:3847";
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  try {
    const u = new URL(s);
    const path = (u.pathname || "/").replace(/\/+$/, "") || "";
    return `${u.protocol}//${u.host}${path}`;
  } catch {
    return "http://localhost:3847";
  }
}

/** Normalizes local LLM (Ollama) base URL. */
export function normalizeLocalLlmBase(raw) {
  let s = String(raw || "").trim();
  if (!s) return "http://127.0.0.1:11434";
  s = s.replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  try {
    const u = new URL(s);
    return `${u.protocol}//${u.host}`;
  } catch {
    return "http://127.0.0.1:11434";
  }
}
