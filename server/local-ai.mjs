/**
 * Offline AI stack (runs inside the story server process):
 * - Speech: Whisper tiny (ONNX via @huggingface/transformers), after ffmpeg decodes mic blobs.
 * - TTS: Kokoro 82M (kokoro-js, CPU / onnxruntime-node).
 * - LLM: Ollama /api/chat, or embedded GGUF via node-llama-cpp (data/models/bundled.gguf, upgrade.gguf).
 *
 * First run downloads model weights into data/hf-cache (needs network once unless you pre-seed).
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import ffmpegPath from "ffmpeg-static";
import { assertSafePublicDownloadUrl } from "./lib/download-url.mjs";

const execFileAsync = promisify(execFile);

const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SERVER_DIR, "..");

/** Map OpenAI TTS voice names to Kokoro voice ids (see kokoro-js VOICES). */
const OPENAI_VOICE_TO_KOKORO = {
  alloy: "af_alloy",
  ash: "am_adam",
  ballad: "am_echo",
  coral: "af_bella",
  echo: "am_echo",
  fable: "af_jessica",
  onyx: "am_adam",
  nova: "af_nova",
  sage: "af_sky",
  shimmer: "af_nicole"
};

let whisperPipelinePromise = null;
let kokoroPromise = null;

export function defaultHfCacheDir() {
  return path.join(PROJECT_ROOT, "data", "hf-cache");
}

function pickMediaExt(mimeType) {
  const m = String(mimeType || "").toLowerCase();
  if (m.includes("webm")) return "webm";
  if (m.includes("mp4") || m.includes("m4a") || m.includes("mp3")) return "m4a";
  return "webm";
}

/**
 * Decode 16-bit PCM WAV to mono float32 [-1, 1] for Transformers.js in Node (no AudioContext).
 * ffmpeg here emits s16le mono 16 kHz.
 */
function pcmWavBufferToFloat32Mono(buf) {
  if (buf.length < 44) throw new Error("WAV file too small.");
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const riff = String.fromCharCode(buf[0], buf[1], buf[2], buf[3]);
  const wave = String.fromCharCode(buf[8], buf[9], buf[10], buf[11]);
  if (riff !== "RIFF" || wave !== "WAVE") throw new Error("Not a RIFF/WAVE file.");

  let offset = 12;
  let dataOffset = 0;
  let dataSize = 0;
  let numChannels = 1;
  let bitsPerSample = 16;

  while (offset + 8 <= buf.length) {
    const id = String.fromCharCode(buf[offset], buf[offset + 1], buf[offset + 2], buf[offset + 3]);
    const chunkSize = view.getUint32(offset + 4, true);
    if (id === "fmt ") {
      numChannels = view.getUint16(offset + 10, true);
      bitsPerSample = view.getUint16(offset + 22, true);
    } else if (id === "data") {
      dataOffset = offset + 8;
      dataSize = chunkSize;
      break;
    }
    offset += 8 + chunkSize;
    if (chunkSize % 2 === 1) offset += 1;
  }

  if (!dataSize || !dataOffset) throw new Error("WAV has no data chunk.");
  if (bitsPerSample !== 16) {
    throw new Error(`Expected 16-bit PCM WAV; got ${bitsPerSample}-bit.`);
  }

  const bytesPerFrame = 2 * numChannels;
  const frameCount = Math.floor(dataSize / bytesPerFrame);
  const out = new Float32Array(frameCount);

  if (numChannels === 1) {
    for (let i = 0; i < frameCount; i++) {
      out[i] = view.getInt16(dataOffset + i * 2, true) / 32768;
    }
  } else {
    for (let i = 0; i < frameCount; i++) {
      let sum = 0;
      for (let c = 0; c < numChannels; c++) {
        sum += view.getInt16(dataOffset + i * bytesPerFrame + c * 2, true);
      }
      out[i] = sum / numChannels / 32768;
    }
  }

  return out;
}

/**
 * @param {Buffer} buffer
 * @param {string} mimeType
 * @param {{ cacheDir?: string }} [opts]
 */
export async function transcribeWithLocalWhisper(buffer, mimeType, opts = {}) {
  if (!ffmpegPath) {
    throw new Error(
      "ffmpeg-static is unavailable; cannot decode recorded audio for local Whisper. Reinstall dependencies or use cloud mode."
    );
  }
  const cacheDir = opts.cacheDir || defaultHfCacheDir();
  await fs.mkdir(cacheDir, { recursive: true });

  const tmpBase = path.join(os.tmpdir(), `ap-whisper-${randomUUID()}`);
  const ext = pickMediaExt(mimeType);
  const inPath = `${tmpBase}.${ext}`;
  const wavPath = `${tmpBase}.wav`;
  await fs.writeFile(inPath, buffer);

  try {
    await execFileAsync(
      ffmpegPath,
      ["-y", "-i", inPath, "-ar", "16000", "-ac", "1", "-f", "wav", wavPath],
      { maxBuffer: 48 * 1024 * 1024 }
    );
  } catch (e) {
    throw new Error(`ffmpeg could not decode audio (${ext}). ${e.message || e}`);
  } finally {
    await fs.unlink(inPath).catch(() => {});
  }

  const { pipeline, env } = await import("@huggingface/transformers");
  env.cacheDir = cacheDir;

  if (!whisperPipelinePromise) {
    whisperPipelinePromise = pipeline("automatic-speech-recognition", "Xenova/whisper-tiny.en", {
      dtype: "q8",
      device: "cpu"
    });
  }
  const transcriber = await whisperPipelinePromise;

  let out;
  try {
    const wavBuf = await fs.readFile(wavPath);
    const samples = pcmWavBufferToFloat32Mono(wavBuf);
    // Pass raw Float32Array so @huggingface/transformers never calls read_audio() / AudioContext (Node).
    // whisper-tiny.en is English-only: do not pass `language` or `task` (library raises otherwise).
    out = await transcriber(samples, { return_timestamps: false });
  } finally {
    await fs.unlink(wavPath).catch(() => {});
  }

  const text = typeof out === "string" ? out : out?.text ?? "";
  return String(text).trim();
}

/**
 * @param {string} text
 * @param {string} openAiVoice
 * @param {{ cacheDir?: string }} [opts]
 * @returns {Promise<Buffer>} WAV bytes
 */
export async function synthesizeWithKokoro(text, openAiVoice, opts = {}) {
  const cacheDir = opts.cacheDir || defaultHfCacheDir();
  await fs.mkdir(cacheDir, { recursive: true });

  const { KokoroTTS } = await import("kokoro-js");
  const { env } = await import("@huggingface/transformers");
  env.cacheDir = cacheDir;

  if (!kokoroPromise) {
    kokoroPromise = KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
      dtype: "q8",
      device: "cpu"
    });
  }
  const tts = await kokoroPromise;
  const v = String(openAiVoice || "").toLowerCase();
  const voice = OPENAI_VOICE_TO_KOKORO[v] || "af_heart";
  const raw = await tts.generate(text, { voice });
  const blob = raw.toBlob();
  const arr = await blob.arrayBuffer();
  return Buffer.from(arr);
}

function normalizeOllamaRoot(baseUrl) {
  let s = String(baseUrl || "").trim();
  if (!s) return "";
  s = s.replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  try {
    const u = new URL(s);
    return `${u.protocol}//${u.host}`;
  } catch {
    return "";
  }
}

/**
 * Chat completion via Ollama native HTTP API.
 *
 * @param {{ baseUrl: string, model: string, messages: {role:string,content:string}[], temperature?: number, jsonObject?: boolean }} p
 */
export async function ollamaChatCompletion(p) {
  const root = normalizeOllamaRoot(p.baseUrl);
  if (!root) throw new Error("Invalid local LLM base URL.");

  const body = {
    model: String(p.model || "").trim() || "gemma2:2b",
    messages: p.messages.map(m => ({ role: m.role, content: m.content })),
    stream: false,
    options: { temperature: p.temperature ?? 0.85 }
  };
  if (p.jsonObject) body.format = "json";

  const res = await fetch(`${root}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const txt = await res.text();
  if (!res.ok) {
    const err = new Error(`Ollama chat error ${res.status}: ${txt.slice(0, 500)}`);
    err.status = res.status;
    throw err;
  }
  const data = JSON.parse(txt);
  return String(data.message?.content ?? "").trim();
}

/** Shipped baseline for air-gapped installs (place file beside app). */
export const BUNDLED_GGUF_NAME = "bundled.gguf";
/** Downloaded upgrade weights (hybrid, online once). */
export const UPGRADE_GGUF_NAME = "upgrade.gguf";

export function defaultModelsDir() {
  return path.join(PROJECT_ROOT, "data", "models");
}

/**
 * Resolve which GGUF file to load for embedded offline LLM.
 *
 * @param {{ activeSource: "bundled"|"downloaded"|"custom", customPath?: string }} p
 */
export async function resolveActiveGgufPath(p) {
  const source = String(p?.activeSource || "bundled").toLowerCase();
  const custom = String(p?.customPath || "").trim();
  const dir = defaultModelsDir();
  await fs.mkdir(dir, { recursive: true });

  if (source === "custom") {
    if (!custom) {
      throw new Error(
        "Embedded LLM: custom GGUF path is empty. Enter a full path in Settings or choose Bundled / Downloaded."
      );
    }
    await fs.access(custom);
    return path.resolve(custom);
  }
  if (source === "downloaded") {
    const upgradePath = path.join(dir, UPGRADE_GGUF_NAME);
    try {
      await fs.access(upgradePath);
    } catch {
      throw new Error(
        `Embedded LLM: upgrade model not found at ${upgradePath}. Download while online or copy a .gguf file there.`
      );
    }
    return upgradePath;
  }
  const bundledPath = path.join(dir, BUNDLED_GGUF_NAME);
  try {
    await fs.access(bundledPath);
  } catch {
    throw new Error(
      `Embedded LLM: bundled model not found at ${bundledPath}. Add ${BUNDLED_GGUF_NAME} for offline use, choose Downloaded/custom, or use Ollama instead.`
    );
  }
  return bundledPath;
}

/**
 * @param {{ role: string, content: string }[]} messages
 */
function openAiMessagesToChatHistory(messages) {
  const history = [];
  for (const m of messages || []) {
    const role = String(m.role || "").toLowerCase();
    const content = String(m.content ?? "");
    if (role === "system") history.push({ type: "system", text: content });
    else if (role === "user") history.push({ type: "user", text: content });
    else if (role === "assistant") history.push({ type: "model", response: [content] });
  }
  return history;
}

let ggufCache = {
  path: "",
  model: null,
  context: null
};

async function disposeGgufCache() {
  try {
    await ggufCache.context?.dispose?.();
  } catch (_) {}
  try {
    await ggufCache.model?.dispose?.();
  } catch (_) {}
  ggufCache = { path: "", model: null, context: null };
}

async function ensureGgufModelLoaded(modelPath) {
  const resolved = path.resolve(modelPath);
  if (ggufCache.path === resolved && ggufCache.model && ggufCache.context) {
    return ggufCache;
  }

  await disposeGgufCache();
  const { getLlama } = await import("node-llama-cpp");
  const llama = await getLlama();
  const model = await llama.loadModel({ modelPath: resolved });
  const context = await model.createContext({ contextSize: 8192 });
  ggufCache = { path: resolved, model, context };
  return ggufCache;
}

/**
 * @param {{ modelPath: string, messages: {role:string,content:string}[], temperature?: number, jsonObject?: boolean }} p
 */
export async function ggufChatCompletion(p) {
  const { getLlama, LlamaChat } = await import("node-llama-cpp");
  const llama = await getLlama();
  const { modelPath, messages, temperature = 0.85, jsonObject = false } = p;
  const { context } = await ensureGgufModelLoaded(modelPath);

  const history = openAiMessagesToChatHistory(messages);
  let grammar;
  if (jsonObject && llama?.createGrammarForJsonSchema) {
    try {
      grammar = await llama.createGrammarForJsonSchema({
        type: "object",
        additionalProperties: true
      });
    } catch (_) {
      grammar = undefined;
    }
  }

  const chat = new LlamaChat({
    contextSequence: context.getSequence(),
    chatWrapper: "auto"
  });
  try {
    const res = await chat.generateResponse(history, {
      temperature,
      maxTokens: 4096,
      grammar
    });
    return String(res.response ?? "").trim();
  } finally {
    chat.dispose();
  }
}

export async function invalidateGgufCache() {
  await disposeGgufCache();
}

/**
 * Stream-download a GGUF file to an absolute path (atomic rename from `.part`).
 *
 * @param {{ url: string, destAbsolutePath: string, expectedSha256?: string }} opts
 */
export async function downloadGgufFromUrl(opts) {
  const { createWriteStream } = await import("node:fs");
  const { pipeline } = await import("node:stream/promises");
  const { Readable } = await import("node:stream");
  const crypto = await import("node:crypto");

  const url = await assertSafePublicDownloadUrl(String(opts.url || "").trim());
  const dest = path.resolve(String(opts.destAbsolutePath || "").trim());
  if (!url) {
    throw new Error("Invalid download URL.");
  }
  if (!dest) throw new Error("Missing destination path.");

  await fs.mkdir(path.dirname(dest), { recursive: true });
  const part = `${dest}.part`;

  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Download failed HTTP ${res.status}: ${t.slice(0, 200)}`);
  }
  const cl = res.headers.get("content-length");
  const len = cl ? Number(cl) : 0;
  if (Number.isFinite(len) && len > 0 && len < 8 * 1024 * 1024) {
    throw new Error("Remote file is too small to be a plausible GGUF (check the URL).");
  }

  const body = res.body;
  if (!body) throw new Error("Empty response body.");

  await pipeline(Readable.fromWeb(body), createWriteStream(part));

  const st = await fs.stat(part);
  if (st.size < 8 * 1024 * 1024) {
    await fs.unlink(part).catch(() => {});
    throw new Error("Downloaded file is too small to be a plausible GGUF.");
  }

  if (opts.expectedSha256) {
    const hash = crypto.createHash("sha256");
    hash.update(await fs.readFile(part));
    const hex = hash.digest("hex");
    if (hex.toLowerCase() !== String(opts.expectedSha256).trim().toLowerCase()) {
      await fs.unlink(part).catch(() => {});
      throw new Error("SHA-256 mismatch after download; file discarded.");
    }
  }

  await fs.rename(part, dest);
  await invalidateGgufCache();
  return { path: dest, bytes: st.size };
}

/**
 * Stream-download a GGUF into data/models/upgrade.gguf.
 *
 * @param {{ url: string, expectedSha256?: string }} opts
 */
export async function downloadGgufToUpgrade(opts) {
  await fs.mkdir(defaultModelsDir(), { recursive: true });
  const dest = path.join(defaultModelsDir(), UPGRADE_GGUF_NAME);
  return downloadGgufFromUrl({
    url: opts.url,
    destAbsolutePath: dest,
    expectedSha256: opts.expectedSha256
  });
}
