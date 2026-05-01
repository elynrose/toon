# AI Playground launchers

- Windows launcher: `launch-toon-windows.bat`
- macOS launcher: `launch-toon-mac.command`

## Windows

- Double-click `launch-toon-windows.bat`.
- The launcher installs dependencies if needed, then runs `npm start`.

## macOS

- Make launcher executable once:
  - `chmod +x launch-toon-mac.command`
- Then double-click `launch-toon-mac.command`.
- The launcher installs dependencies if needed, then runs `npm start`.

## Full offline AI (desktop story server)

The Node `story-server` can run **without OpenAI** for story, character chat, tutor (voice question), and TTS:

1. Install **[Ollama](https://ollama.com/)** and pull a small Gemma model, e.g. `ollama pull gemma2:2b` (use a larger tag such as `gemma3:4b` if your Ollama build offers it and your machine can handle it).
2. Open **Settings** (or `settings.html`), set **AI mode** to **Offline**, confirm **Ollama URL** (default `http://127.0.0.1:11434`) and **model name**, then save.
3. Run `npm run story-server`. First run may download **Whisper** and **Kokoro** weights into `data/hf-cache/` (needs network once unless you pre-seed that folder).
4. **Speech-to-text** uses local **Whisper** (tiny, English); **TTS** uses local **Kokoro** 82M; **reasoning** uses Ollama. **AI image / prop generation** still requires an OpenAI key.

Optional: set env `OFFLINE_AI=1` (or `LOCAL_AI_MODE=local`) to force offline mode regardless of the saved setting.

## Desktop installers (Electron)

- **Windows:** from the repo root, run `npm run build:win`. Outputs land in `dist-app\` (portable `.exe` + NSIS installer). If the build fails with *file in use* on `app.asar`, close any running AI Playground (or Electron) instance and retry, or use `npm run build:win:fresh` (`dist-build-win\`) or `npm run build:win:isolated` (`dist-electron-out\`) so the packager writes a clean output folder.
- **macOS desktop:** run `npm run build:mac` **on a Mac** (electron-builder cannot produce mac targets from Windows). Signing is optional for local use (`CSC_IDENTITY_AUTO_DISCOVERY=false` is already set in the npm script).

## iOS app (Capacitor)

The iOS shell loads the same web UI from `www/` (generated from the main stage HTML and assets).

1. Run `npm run mobile:prepare` (or `npm run mobile:sync`) to refresh `www/` and copy into `ios/App/App/public`.
2. On a **Mac** with Xcode and **CocoaPods** (`sudo gem install cocoapods`), open the workspace: `npm run mobile:ios:open` (or `npx cap open ios`), then run **Pod Install** if prompted and build/archive in Xcode.
3. **Story / chat API:** the bundled Node `story-server` does not run inside the iOS app. Point the stage at a reachable URL (e.g. your Mac’s LAN IP and port `3847`) in settings, or use a deployed server. **Microphone** use is declared in `ios/App/App/Info.plist` (`NSMicrophoneUsageDescription`).
