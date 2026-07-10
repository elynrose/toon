# Local GGUF models (hybrid offline LLM)

Place quantized **GGUF** weights here for **embedded** offline mode (`Settings` -> Offline -> **Embedded GGUF**).

| File | Purpose |
| --- | --- |
| `bundled.gguf` | **Air-gap baseline** - ship this with your installer or copy onto USB. The app loads it when "Bundled" is selected. |
| `upgrade.gguf` | **Downloaded upgrade** - created when you use **Download upgrade model** in Settings (needs internet once), or copy a file manually to this exact name. |

This repo **does not** commit `.gguf` files because they are too large and model licensing is your responsibility. Use **Ollama** instead if you do not want embedded files.

## Licenses

Only bundle or redistribute weights whose **license** allows your use case, such as commercial app use or offline classroom USB distribution. Verify the **exact checkpoint / quant** you download, not just the base model name.

## One-Time Download (CLI)

From the project root, set variables in `.env`, then:

```bash
npm run download-bundled-gguf
npm run download-upgrade-gguf
```

- **`npm run download-bundled-gguf`** writes **`bundled.gguf`** using **`BUNDLED_GGUF_URL`** and optional **`BUNDLED_GGUF_SHA256`**.
- **`npm run download-upgrade-gguf`** writes **`upgrade.gguf`** using **`LOCAL_LLM_UPGRADE_URL`** and optional **`LOCAL_LLM_UPGRADE_SHA256`**.

Use a **direct HTTPS URL** to a single `.gguf` file, such as a Hugging Face download/resolve link. After `bundled.gguf` exists, choose **Embedded GGUF** -> **Bundled** in Settings and save offline mode.

## Story Server Environment

On the machine that runs `npm run story-server`, set:

- **`LOCAL_LLM_UPGRADE_URL`** - HTTPS URL to one `.gguf` file, used when the Settings field "download URL override" is empty.
- **`LOCAL_LLM_UPGRADE_SHA256`** - optional hex SHA-256 of that file after download.

Restart the story server after changing `.env`.

## `.env` Examples

```bash
# CLI: npm run download-bundled-gguf
BUNDLED_GGUF_URL=https://example.com/path/model.Q4_K_M.gguf
BUNDLED_GGUF_SHA256=

# CLI: npm run download-upgrade-gguf and Settings -> Download when URL field empty
LOCAL_LLM_UPGRADE_URL=https://example.com/path/larger-model.Q4_K_M.gguf
LOCAL_LLM_UPGRADE_SHA256=
```
