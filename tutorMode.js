(function () {
  const VOICE_BY_KEY = {
    milo: "fable",
    girl: "nova",
    luna: "shimmer",
    pixel: "alloy",
    dog: "onyx",
    nori: "sage",
    oldman: "echo",
    cherry: "coral"
  };

  const askButton = document.getElementById("askTutorButton");
  const storyApiBase = document.getElementById("storyApiBase");
  const recordingArea = document.getElementById("recordingArea");
  const bridge = window.ToonStoryBridge;
  if (!askButton || !bridge) return;

  let askEnabled = false;
  let busy = false;

  function focusCharacterChatPanel() {
    const link = document.querySelector('a.app-rail-link[href="#panel-chat"]');
    if (link) link.click();
  }

  function enterCreationMode() {
    if (document.body.classList.contains("creation-mode")) return;
    document.body.classList.add("creation-mode");
    focusCharacterChatPanel();
    bridge.setStatus(
      "Creation mode",
      "Use Character chat to describe backgrounds or props—the scene will update when the assistant returns image prompts."
    );
    bridge.setStageSubtitle(
      "Creation mode: type in Character chat to generate or change backgrounds and props on stage.",
      5200
    );
  }

  function exitCreationMode() {
    document.body.classList.remove("creation-mode");
  }

  function onRecordingBackdropClick(e) {
    if (!askEnabled) return;
    if (document.body.classList.contains("is-recording")) return;
    if (e.target.closest(".scene-prop")) return;
    if (document.body.classList.contains("creation-mode")) {
      bridge.setStageSubtitle("Already in creation mode—use Character chat (right rail).", 2600);
      return;
    }
    const ok = window.confirm(
      "Switch to creation mode?\n\nYou can ask in Character chat to create or change backgrounds and props; updates apply to the scene."
    );
    if (!ok) return;
    enterCreationMode();
  }

  if (recordingArea) {
    recordingArea.addEventListener("click", onRecordingBackdropClick, true);
  }

  function apiRoot() {
    if (window.QanvazStoryApi?.resolveStoryApiRoot) {
      return window.QanvazStoryApi.resolveStoryApiRoot();
    }
    let raw = (storyApiBase?.value || "http://localhost:3847").trim();
    if (!raw) raw = "http://localhost:3847";
    if (!/^https?:\/\//i.test(raw)) raw = `http://${raw}`;
    try {
      const u = new URL(raw);
      const path = u.pathname.replace(/\/+$/, "");
      return `${u.protocol}//${u.host}${path}`;
    } catch {
      return "http://localhost:3847";
    }
  }

  function apiUrl(path) {
    const root = apiRoot().replace(/\/+$/, "");
    const rel = String(path || "").replace(/^\/+/, "");
    return new URL(rel, `${root}/`).href;
  }

  function setNote(title, detail = "Click a character to ask a question.") {
    bridge.setStatus(title, detail);
  }

  function chooseMimeType() {
    const choices = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus"
    ];
    for (const m of choices) {
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) return m;
    }
    return "";
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onloadend = () => {
        const raw = String(fr.result || "");
        const comma = raw.indexOf(",");
        resolve(comma >= 0 ? raw.slice(comma + 1) : raw);
      };
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(blob);
    });
  }

  function castForCharacter(characterEl) {
    return [{
      key: characterEl.dataset.key,
      name: characterEl.dataset.name || characterEl.dataset.key,
      expertise: characterEl.dataset.expertise || "AI literacy basics"
    }];
  }

  async function postTutorTurn(body) {
    const fetcher = bridge.fetchWithAuth || fetch;
    const r = await fetcher(apiUrl("/api/tutor-turn"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const text = await r.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Bad response (${r.status}): ${text.slice(0, 200)}`);
    }
    if (!r.ok) {
      const hint = data.hint ? ` ${data.hint}` : "";
      throw new Error((data.error || `HTTP ${r.status}`) + hint);
    }
    return data;
  }

  async function fetchTtsMp3(text, voice) {
    const fetcher = bridge.fetchWithAuth || fetch;
    const r = await fetcher(apiUrl("/api/tts"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice })
    });
    if (!r.ok) {
      const t = await r.text();
      throw new Error(`TTS ${r.status}: ${t.slice(0, 200)}`);
    }
    return r.arrayBuffer();
  }

  async function recordAskClip() {
    await bridge.obtainMicStream();
    if (!bridge.getMicStream()) throw new Error("No microphone stream.");
    await bridge.resumeAudioContext();

    const tap = bridge.createTutorRecorderStream();
    if (!tap?.stream) throw new Error("Could not open ask audio stream.");

    const mimeType = chooseMimeType();
    const recorder = new MediaRecorder(tap.stream, mimeType ? { mimeType } : undefined);
    const chunks = [];
    recorder.ondataavailable = event => {
      if (event.data && event.data.size) chunks.push(event.data);
    };

    const monitorCtx = new (window.AudioContext || window.webkitAudioContext)();
    const source = monitorCtx.createMediaStreamSource(tap.stream);
    const analyser = monitorCtx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const wave = new Uint8Array(analyser.fftSize);

    const stopState = {
      stopped: false,
      startedAt: performance.now(),
      speechStartedAt: 0,
      lastSpeechAt: 0
    };

    const rmsLevel = () => {
      analyser.getByteTimeDomainData(wave);
      let sum = 0;
      for (let i = 0; i < wave.length; i++) {
        const centered = (wave[i] - 128) / 128;
        sum += centered * centered;
      }
      return Math.sqrt(sum / wave.length);
    };

    const tryStop = () => {
      if (stopState.stopped || recorder.state !== "recording") return;
      stopState.stopped = true;
      recorder.stop();
    };

    let frame = null;
    const monitor = () => {
      if (stopState.stopped || recorder.state !== "recording") return;
      const now = performance.now();
      const level = rmsLevel();
      const speaking = level > 0.03;
      if (speaking) {
        if (!stopState.speechStartedAt) stopState.speechStartedAt = now;
        stopState.lastSpeechAt = now;
      }

      const elapsed = now - stopState.startedAt;
      const silenceMs = stopState.lastSpeechAt ? now - stopState.lastSpeechAt : 0;
      const hasSpeech = Boolean(stopState.speechStartedAt);

      if (elapsed > 9000) return tryStop();
      if (!hasSpeech && elapsed > 4000) return tryStop();
      if (hasSpeech && elapsed > 1200 && silenceMs > 1100) return tryStop();

      frame = requestAnimationFrame(monitor);
    };

    await new Promise((resolve, reject) => {
      recorder.addEventListener("stop", resolve, { once: true });
      recorder.addEventListener("error", e => reject(e.error || new Error("Recorder error")), { once: true });
      recorder.start(250);
      monitor();
    }).finally(async () => {
      stopState.stopped = true;
      if (frame) cancelAnimationFrame(frame);
      try { source.disconnect(); } catch (_) { /* ignore */ }
      try { analyser.disconnect(); } catch (_) { /* ignore */ }
      try { await monitorCtx.close(); } catch (_) { /* ignore */ }
      tap.release();
    });

    return new Blob(chunks, { type: mimeType || "audio/webm" });
  }

  async function askCharacter(characterEl) {
    if (!askEnabled || busy) return;
    if (!characterEl.classList.contains("on-stage")) {
      setNote("That character is hidden.", "Toggle them on in the Characters panel first.");
      return;
    }

    busy = true;
    askButton.disabled = true;
    const name = characterEl.dataset.name || "Character";
    setNote(`${name}: listening...`, "Speak your question now.");

    try {
      const blob = await recordAskClip();
      if (blob.size < 1600) {
        setNote(`${name}: no clear audio`, "Click again and speak a bit louder.");
        return;
      }

      const audioBase64 = await blobToBase64(blob);
      setNote(`${name}: thinking...`, "Transcribing and preparing an answer.");
      const data = await postTutorTurn({
        audioBase64,
        mimeType: blob.type || "audio/webm",
        cast: castForCharacter(characterEl)
      });

      const transcript = String(data.transcript || "").trim();
      const reply = String(data.reply || "").trim();
      if (!reply) {
        setNote(`${name}: no reply`, transcript || "Try asking again.");
        return;
      }

      bridge.setChatExclusiveSpeaker(characterEl);
      try {
        bridge.ensureAnalyserOnly();
        bridge.startLipSyncLoop();
        await bridge.resumeAudioContext();
        bridge.setActiveCharacter(characterEl);
        bridge.setTalkingCharacter(characterEl);
        bridge.setFacing(characterEl, bridge.DIRECTION.CENTER);
        bridge.setStatus(`${name} is answering`, reply.slice(0, 180));

        const voice = VOICE_BY_KEY[characterEl.dataset.key] || "nova";
        const mp3 = await fetchTtsMp3(reply, voice);
        await bridge.playTtsBuffer(mp3);

        if (transcript) setNote(`${name}: done`, `You said: "${transcript}"`);
        else setNote(`${name}: done`, "Click a character to ask another question.");
      } finally {
        bridge.setChatExclusiveSpeaker(null);
      }
    } catch (error) {
      setNote("Ask failed", error.message || String(error));
    } finally {
      busy = false;
      askButton.disabled = false;
    }
  }

  function syncAskButton() {
    askButton.classList.toggle("is-on", askEnabled);
    askButton.setAttribute("aria-pressed", askEnabled ? "true" : "false");
    askButton.textContent = askEnabled ? "Ask: On" : "Ask: Off";
  }

  askButton.addEventListener("click", () => {
    askEnabled = !askEnabled;
    syncAskButton();
    if (askEnabled) {
      setNote("Ask mode enabled", "Click a character to ask—or click the stage backdrop to switch to creation mode.");
    } else {
      exitCreationMode();
      setNote("Ask mode disabled", "Use Start mic + hover for regular lip-sync.");
    }
  });

  bridge.characters.forEach(characterEl => {
    characterEl.addEventListener("click", () => {
      askCharacter(characterEl);
    });
  });

  syncAskButton();
})();
