(function () {
  const VOICE_BY_KEY = {
    milo: "fable",
    girl: "nova",
    luna: "shimmer",
    pixel: "alloy",
    dog: "onyx",
    nori: "sage",
    oldman: "echo",
    cherry: "coral",
    narrator: "shimmer"
  };

  const PERSONA_BY_KEY = {
    milo: "Curious young inventor; energetic, asks lots of questions.",
    girl: "Lily is warm and practical; looks out for the group.",
    luna: "Luna is a creative builder; turns big ideas into simple step-by-step experiments.",
    pixel: "Playful robot; short punchy lines, occasional beep jokes.",
    dog: "Loyal goof; emotional, easily distracted by snacks.",
    nori: "Calm strategist; dry wit, gentle corrections.",
    oldman: "Charles has storyteller energy; tangents, wisdom, mild grumbling.",
    cherry: "Cherry is upbeat and encouraging; loves creative twists and gentle fact-checks."
  };

  const storyApiBase = document.getElementById("storyApiBase");
  const storyPrompt = document.getElementById("storyPrompt");
  const storyStartBtn = document.getElementById("storyStartBtn");
  const storyStopBtn = document.getElementById("storyStopBtn");
  const storyStatus = document.getElementById("storyStatus");

  if (!storyStartBtn || !window.ToonStoryBridge) return;

  let abort = null;

  function setStoryNote(text) {
    if (storyStatus) storyStatus.textContent = text;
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

  /** Joins root + path without accidental //api/... */
  function apiUrl(path) {
    const root = apiRoot().replace(/\/+$/, "");
    const rel = String(path || "").replace(/^\/+/, "");
    return new URL(rel, `${root}/`).href;
  }

  function buildCast(bridge) {
    const visible = bridge.getVisibleOnStage();
    return visible.map(c => ({
      key: c.dataset.key,
      name: c.dataset.name || c.dataset.key,
      personality: PERSONA_BY_KEY[c.dataset.key] || "Theatrical ensemble member."
    }));
  }

  async function fetchJson(url, options) {
    const fetcher = window.ToonStoryBridge?.fetchWithAuth || fetch;
    const r = await fetcher(url, options);
    const text = await r.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Bad JSON (${r.status}): ${text.slice(0, 200)}`);
    }
    if (!r.ok) {
      const hint = data.hint ? ` ${data.hint}` : "";
      throw new Error((data.error || `HTTP ${r.status}`) + hint);
    }
    return data;
  }

  async function fetchTtsMp3(text, voice, signal) {
    const fetcher = window.ToonStoryBridge?.fetchWithAuth || fetch;
    const r = await fetcher(apiUrl("/api/tts"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice }),
      signal
    });
    if (!r.ok) {
      const t = await r.text();
      throw new Error(`TTS ${r.status}: ${t.slice(0, 200)}`);
    }
    return r.arrayBuffer();
  }

  storyStopBtn.addEventListener("click", () => {
    if (abort) abort.abort();
  });

  storyStartBtn.addEventListener("click", async () => {
    if (window.ToonStoryBridge?.isProAccessActive && !window.ToonStoryBridge.isProAccessActive()) {
      setStoryNote("Pro required for story generation.");
      return;
    }
    const bridge = window.ToonStoryBridge;
    const cast = buildCast(bridge);
    if (cast.length === 0) {
      setStoryNote("Show at least one character on stage (right panel) before playing a story.");
      return;
    }

    abort = new AbortController();
    const { signal } = abort;
    storyStartBtn.disabled = true;
    storyStopBtn.disabled = false;
    bridge.setStoryPlaybackActive?.(true);
    setStoryNote("Requesting story beats…");

    try {
      const plan = await fetchJson(apiUrl("/api/story"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: storyPrompt?.value || "", cast }),
        signal
      });

      const beats = plan.beats;
      if (!Array.isArray(beats) || beats.length === 0) {
        setStoryNote("No beats returned.");
        return;
      }

      bridge.ensureAnalyserOnly();
      bridge.startLipSyncLoop();
      await bridge.resumeAudioContext();

      for (let i = 0; i < beats.length; i++) {
        if (signal.aborted) break;
        const beat = beats[i];
        const speakerKey = String(beat.speaker || "").toLowerCase().trim();
        const text = String(beat.text || "").trim();
        const lookAt = beat.look_at ? String(beat.look_at).toLowerCase().trim() : "";

        if (!text) continue;

        const speakerEl =
          speakerKey === "narrator" ? null : bridge.getCharacterByKey(speakerKey);

        if (speakerKey !== "narrator" && (!speakerEl || !speakerEl.classList.contains("on-stage"))) {
          setStoryNote(`Skipping line (${speakerKey} not on stage): ${text.slice(0, 60)}…`);
          continue;
        }

        if (speakerEl) {
          if (lookAt) bridge.faceCharacterToward(speakerEl, lookAt);
          bridge.setTalkingCharacter(speakerEl);
          bridge.setStatus(`${speakerEl.dataset.name || speakerKey}`, text.slice(0, 120));
        } else {
          bridge.setTalkingCharacter(null);
          bridge.setStatus("Narrator", text.slice(0, 120));
        }

        setStoryNote(`Line ${i + 1} / ${beats.length}`);

        const voice = VOICE_BY_KEY[speakerKey] || "nova";
        const mp3 = await fetchTtsMp3(text, voice, signal);
        await bridge.playTtsBuffer(mp3);
      }

      setStoryNote("Story finished.");
      bridge.setTalkingCharacter(bridge.getCharacterByKey(cast[0]?.key) || bridge.getVisibleOnStage()[0] || null);
    } catch (e) {
      if (e.name === "AbortError") setStoryNote("Stopped.");
      else setStoryNote(e.message || String(e));
    } finally {
      bridge.setStoryPlaybackActive?.(false);
      storyStartBtn.disabled = false;
      storyStopBtn.disabled = true;
      abort = null;
    }
  });
})();
