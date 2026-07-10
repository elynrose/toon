# Offline setup (no OpenAI required)

Qanvaz can run **story, chat, tutor, lessons, and speech** entirely on your machine or server without OpenAI. Only **AI image generation** (backgrounds, props) still needs an OpenAI key in cloud mode.

## What runs offline

| Feature | Offline stack |
| --- | --- |
| Speech-to-text (mic, tutor) | Whisper tiny (local ONNX) |
| Text-to-speech | Kokoro 82M (local) |
| Story / chat / lessons text | Ollama **or** embedded GGUF |
| Background / prop images | OpenAI only (cloud) |

First run downloads Whisper and Kokoro weights into `data/hf-cache/` (needs network once).

---

## Option A — Desktop (Electron / local dev)

1. Install **[Ollama](https://ollama.com/)**
2. Pull a small model:
   ```bash
   ollama pull gemma2:2b
   ```
3. Start the app:
   ```bash
   npm install
   npm start
   ```
4. Open **Settings → Offline AI**:
   - **Offline AI:** On
   - **Backend:** Ollama
   - **Ollama URL:** `http://127.0.0.1:11434`
   - **Model:** `gemma2:2b`
5. Click **Save offline settings**

Or force offline via `.env`:

```env
OFFLINE_AI=on
```

---

## Option B — Hosted API server (VPS)

After deploying the `api/` folder from [DEPLOY.md](./DEPLOY.md):

### 1. Install Ollama on the server

```bash
curl -fsSL https://ollama.com/install.sh | sh
ollama pull gemma2:2b
```

### 2. Configure `api/.env`

```env
NODE_ENV=production
STORY_SERVER_HOST=127.0.0.1
STORY_SERVER_PORT=3847

AUTH_MODE=off
ENTITLEMENTS_RELAXED=1
OFFLINE_AI=on
```

No `OPENAI_API_KEY` needed for chat/story/speech.

### 3. Start the API

```bash
cd /var/www/qanvaz/api
npm ci --omit=dev
npm start
```

First request may take a minute while Whisper/Kokoro models download.

### 4. Configure in the web UI

**Settings → Offline AI:**

- Offline AI: **On**
- Backend: **Ollama**
- Ollama URL: `http://127.0.0.1:11434` (same machine as API)
- Model: `gemma2:2b`

Save offline settings.

---

## Option C — Embedded GGUF (no Ollama)

For air-gapped or single-binary deploys:

1. Place a model file in `api/data/models/`:
   - `bundled.gguf` — baseline
   - `upgrade.gguf` — larger upgrade (optional)

   Download helpers (on a machine with network):

   ```bash
   npm run download-bundled-gguf
   npm run download-upgrade-gguf
   ```

   See `data/models/README.md` for licenses.

2. In **Settings → Offline AI**:
   - Backend: **Embedded GGUF**
   - Weights source: Bundled / Downloaded / Custom path

3. Pro entitlement may be required for GGUF download from the UI; copy files manually for self-host.

---

## Verify offline mode

```bash
curl http://127.0.0.1:3847/health
```

Look for `"aiMode": "local"` in the response (non-production health).

In the app:

- Story and chat should work without OpenAI
- Mic / tutor lip-sync uses local Whisper
- Character speech uses Kokoro
- **Generate background** still needs OpenAI unless you upload your own images

---

## Performance tips

| Model | RAM | Quality |
| --- | --- | --- |
| `gemma2:2b` | ~4 GB | Good for kids' chat |
| `gemma2:9b` | ~8 GB+ | Better reasoning |
| `llama3.2:3b` | ~4 GB | Alternative small model |

Use a VPS with at least **4 GB RAM** for Ollama + Whisper + Kokoro together.

---

## Troubleshooting

| Issue | Fix |
| --- | --- |
| Ollama connection refused | Run `ollama serve`; check URL in Settings |
| Slow first response | Models loading; wait for hf-cache download |
| `OFFLINE_AI` ignored | Remove `OFFLINE_AI=on` from `.env` to allow UI toggle |
| Images still need OpenAI | Expected — upload backgrounds or add `OPENAI_API_KEY` |
