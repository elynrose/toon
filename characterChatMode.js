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

  const SILENCE_MS = 10000;
  const POST_PROACTIVE_QUIET_MS = 10000;
  const BUSY_RETRY_MS = 4000;

  const storyApiBase = document.getElementById("storyApiBase");
  const chatLog = document.getElementById("chatLog");
  const chatInput = document.getElementById("chatInput");
  const chatSendBtn = document.getElementById("chatSendBtn");
  const chatClearHistoryBtn = document.getElementById("chatClearHistoryBtn");
  const chatFeelingLuckyBtn = document.getElementById("chatFeelingLuckyBtn");
  const chatPromptOffer = document.getElementById("chatPromptOffer");
  const chatPromptOfferSummary = document.getElementById("chatPromptOfferSummary");
  const chatPromptOfferYes = document.getElementById("chatPromptOfferYes");
  const chatPromptOfferNo = document.getElementById("chatPromptOfferNo");
  const bridge = window.ToonStoryBridge;
  if (!bridge || !chatInput || !chatSendBtn) return;

  const CHAT_LOG_MAX = 200;
  const CHAT_LLM_MAX = 20;

  let busy = false;
  let history = [];

  function historyForLlm() {
    return history.slice(-CHAT_LLM_MAX);
  }

  function speakerLabel(key) {
    if (key === "user") return "You";
    const k = String(key || "").toLowerCase();
    const el = bridge.getCharacterByKey(k);
    if (el && el.dataset && el.dataset.name) return el.dataset.name;
    if (k) return k.charAt(0).toUpperCase() + k.slice(1);
    return "Character";
  }

  function syncChatLogFromHistory() {
    if (!chatLog) return;
    chatLog.innerHTML = "";
    history.forEach(entry => {
      const wrap = document.createElement("div");
      const isUser = entry.role === "user";
      wrap.className = "chat-msg chat-msg--" + (isUser ? "user" : "assistant");
      const who = document.createElement("div");
      who.className = "chat-msg__who";
      who.textContent = speakerLabel(entry.speakerKey);
      const body = document.createElement("div");
      body.className = "chat-msg__text";
      body.textContent = entry.text || "";
      wrap.appendChild(who);
      wrap.appendChild(body);
      chatLog.appendChild(wrap);
    });
    chatLog.scrollTop = chatLog.scrollHeight;
  }
  let pendingSuggestedPrompt = "";

  let silenceTimer = null;
  let postProactiveStopTimer = null;
  let proactiveMuted = false;
  let proactiveInFlight = false;

  function clearProactiveTimers() {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    if (postProactiveStopTimer) {
      clearTimeout(postProactiveStopTimer);
      postProactiveStopTimer = null;
    }
  }

  function armPostProactiveQuietWindow() {
    if (postProactiveStopTimer) clearTimeout(postProactiveStopTimer);
    postProactiveStopTimer = setTimeout(() => {
      postProactiveStopTimer = null;
      proactiveMuted = true;
    }, POST_PROACTIVE_QUIET_MS);
  }

  function scheduleSilenceWatch() {
    if (proactiveMuted || busy || proactiveInFlight) return;
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    silenceTimer = setTimeout(() => {
      silenceTimer = null;
      void maybeProactiveNudge();
    }, SILENCE_MS);
  }

  function resetProactiveForUserActivity() {
    proactiveMuted = false;
    clearProactiveTimers();
    hideChatPromptOffer();
  }

  function hideChatPromptOffer() {
    pendingSuggestedPrompt = "";
    if (chatPromptOffer) chatPromptOffer.hidden = true;
  }

  function showChatPromptOffer(text) {
    const t = String(text || "").trim();
    if (!t || !chatPromptOffer || !chatPromptOfferSummary) return;
    pendingSuggestedPrompt = t;
    const preview = t.length > 140 ? `${t.slice(0, 137)}…` : t;
    chatPromptOfferSummary.textContent = `Suggested message to try: “${preview}”`;
    chatPromptOffer.hidden = false;
  }

  function applySuggestedPromptToChat() {
    if (!pendingSuggestedPrompt) return;
    chatInput.value = pendingSuggestedPrompt;
    hideChatPromptOffer();
    bridge.setStageSubtitle("Added to the chat box—you can edit it, then press Send.", 3200);
    try {
      const len = chatInput.value.length;
      chatInput.focus();
      chatInput.setSelectionRange(len, len);
    } catch (_) {}
  }

  function isAffirmativeOnly(raw) {
    const s = String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/[!.,?]+$/g, "")
      .trim();
    if (!s) return false;
    const affirm = new Set([
      "yes",
      "yeah",
      "yep",
      "yup",
      "sure",
      "ok",
      "okay",
      "kk",
      "please",
      "y",
      "do it",
      "go ahead",
      "sounds good",
      "yes please",
      "sure thing",
      "ok sure",
      "yess",
      "ya"
    ]);
    if (affirm.has(s)) return true;
    if (/^yes[\s,]+please$/.test(s)) return true;
    return false;
  }

  /** True when the user's message plausibly asks to change the stage backdrop or add a prop (not plain Q&A). */
  function userMessageSuggestsStageVisuals(raw) {
    const t = String(raw || "").trim().toLowerCase();
    if (!t) return false;
    if (/\b(background|backdrop|scenery)\b/.test(t)) {
      if (
        /\b(change|new|another|different|set|switch|replace|generate|draw|make|create|update|show|add)\b/.test(
          t
        )
      ) {
        return true;
      }
      if (/\b(want|need|like|can we|could we)\b/.test(t)) return true;
    }
    if (
      /\b(generate|draw|create|make|paint)\b/.test(t) &&
      /\b(background|backdrop|scene|picture|image|stage)\b/.test(t)
    ) {
      return true;
    }
    if (/\b(new|add|change|different)\s+(the\s+)?(background|backdrop|scene)\b/.test(t)) return true;
    if (/\b(scene|backdrop)\b/.test(t) && /\b(change|switch|set|replace)\b/.test(t)) return true;
    if (/\bprop\b/.test(t) && /\b(add|new|put|place|bring|generate|draw|create)\b/.test(t)) return true;
    if (/\badd\s+.+\s+(on\s+)?(the\s+)?stage\b/.test(t)) return true;
    if (/\bput\s+.+\s+on\s+(the\s+)?stage\b/.test(t)) return true;
    if (/\b(can you|could you|please)\s+(draw|generate|create|add|show)\b/.test(t)) return true;
    return false;
  }

  async function runChatSceneGenerations({ backgroundPrompt, propPrompt }) {
    const bg = String(backgroundPrompt || "").trim();
    const pr = String(propPrompt || "").trim();
    if (!bg && !pr) return;

    const jobs = [];
    if (bg && typeof bridge.generateBackgroundFromChat === "function") {
      jobs.push(Promise.resolve(bridge.generateBackgroundFromChat(bg)));
    }
    if (pr && typeof bridge.generatePropFromChat === "function") {
      jobs.push(Promise.resolve(bridge.generatePropFromChat(pr)));
    }
    if (!jobs.length) return;

    const results = await Promise.all(
      jobs.map(p =>
        p.catch(err => ({ ok: false, error: String(err && err.message ? err.message : err) }))
      )
    );
    const bad = results.filter(r => r && r.ok === false);
    if (bad.length) {
      bridge.setStageSubtitle(bad.map(r => r.error).join(" · "), 4200);
    }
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

  function buildCast() {
    return bridge.getVisibleOnStage().map(el => ({
      key: el.dataset.key,
      name: el.dataset.name || el.dataset.key,
      expertise: el.dataset.expertise || "AI literacy basics"
    }));
  }

  function apiFetch(url, options = {}) {
    const fetcher = bridge.fetchWithAuth || fetch;
    return fetcher(url, options);
  }

  async function postJson(path, body) {
    const r = await apiFetch(apiUrl(path), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const text = await r.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Bad JSON (${r.status})`);
    }
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    return data;
  }

  async function getJson(path) {
    const r = await apiFetch(apiUrl(path));
    const text = await r.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Bad JSON (${r.status})`);
    }
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    return data;
  }

  async function deleteJson(path) {
    const r = await apiFetch(apiUrl(path), { method: "DELETE" });
    const text = await r.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Bad JSON (${r.status})`);
    }
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    return data;
  }

  async function persistChatEntry(entry) {
    try {
      await postJson("/api/character-chat-history", {
        role: entry.role,
        speakerKey: entry.speakerKey,
        text: entry.text
      });
    } catch (_) {
      /* offline / CORS — chat still works in-memory */
    }
  }

  async function loadChatHistoryFromServer() {
    try {
      const data = await getJson(`/api/character-chat-history?limit=${CHAT_LOG_MAX}`);
      const rows = Array.isArray(data.history) ? data.history : [];
      history = rows.map(row => {
        const role = row.role === "assistant" ? "assistant" : "user";
        const sk = row.speakerKey || row.speaker_key;
        const speakerKey =
          role === "user" ? "user" : String(sk || "unknown")
            .toLowerCase();
        return { role, speakerKey, text: String(row.text || "") };
      });
      syncChatLogFromHistory();
    } catch (_) {
      /* story server not running or file:// */
    }
  }

  async function clearChatHistory() {
    if (busy) return;
    if (!window.confirm("Clear all character chat messages from the story server? This cannot be undone.")) return;
    busy = true;
    if (chatClearHistoryBtn) chatClearHistoryBtn.disabled = true;
    try {
      await deleteJson("/api/character-chat-history");
      history = [];
      syncChatLogFromHistory();
      bridge.setStageSubtitle("Chat history cleared.", 2200);
    } catch (error) {
      bridge.setStageSubtitle(error.message || String(error), 2600);
    } finally {
      busy = false;
      if (chatClearHistoryBtn) chatClearHistoryBtn.disabled = false;
    }
  }

  async function fetchTts(text, voice) {
    const r = await apiFetch(apiUrl("/api/tts"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice })
    });
    if (!r.ok) throw new Error(`TTS ${r.status}`);
    return r.arrayBuffer();
  }

  async function processAssistantChatResponse(data, options = {}) {
    const allowChatScene = options.allowChatSceneGeneration !== false;
    const lastUserMessage = String(options.lastUserMessage || "").trim();
    const creationModeOn =
      typeof document !== "undefined" && document.body.classList.contains("creation-mode");
    const userAskedVisuals =
      allowChatScene &&
      (creationModeOn || userMessageSuggestsStageVisuals(lastUserMessage));
    const speakerKey = String(data.speakerKey || "").toLowerCase();
    const speakerEl = bridge.getCharacterByKey(speakerKey);
    const reply = String(data.reply || "").trim();
    const suggested = String(data.suggestedCharacterKey || "").toLowerCase().trim();
    const backgroundPrompt = String(data.backgroundPrompt || "").trim();
    const propPrompt = String(data.propPrompt || "").trim();
    const sceneActionNote = String(data.sceneActionNote || "").trim();
    const willRunSceneGen = userAskedVisuals && Boolean(backgroundPrompt || propPrompt);

    if (suggested) {
      const suggestedEl = bridge.getCharacterByKey(suggested);
      if (suggestedEl && !suggestedEl.classList.contains("on-stage")) {
        bridge.setCharacterOnStage(suggestedEl, true);
      }
    }

    if (speakerEl) {
      bridge.setActiveCharacter(speakerEl);
      bridge.setTalkingCharacter(speakerEl);
      bridge.setFacing(speakerEl, bridge.DIRECTION.CENTER);
      bridge.setStatus(`${speakerEl.dataset.name || speakerKey}`, reply.slice(0, 180));
    }

    const speakerLabel = speakerEl?.dataset?.name || speakerKey || "Character";
    let subtitleText = `${speakerLabel}: ${reply}`;
    if (sceneActionNote && willRunSceneGen) {
      subtitleText = `${sceneActionNote} — ${subtitleText}`;
    }
    history.push({ role: "assistant", speakerKey: speakerKey || "unknown", text: reply });
    history = history.slice(-CHAT_LOG_MAX);
    void persistChatEntry({ role: "assistant", speakerKey: speakerKey || "unknown", text: reply });
    syncChatLogFromHistory();

    const sceneGen = willRunSceneGen
      ? runChatSceneGenerations({ backgroundPrompt, propPrompt })
      : Promise.resolve();

    if (speakerEl && reply) {
      if (typeof bridge.setChatExclusiveSpeaker === "function") {
        bridge.setChatExclusiveSpeaker(speakerEl);
      }
      try {
        bridge.ensureAnalyserOnly();
        bridge.startLipSyncLoop();
        await bridge.resumeAudioContext();
        const voice = VOICE_BY_KEY[speakerKey] || "nova";
        const estimatedMs = Math.max(1800, Math.min(9000, Math.round(reply.split(/\s+/).length * 360)));
        bridge.setStageSubtitle(subtitleText, estimatedMs + 350);
        const mp3Promise = fetchTts(reply, voice).then(buf => bridge.playTtsBuffer(buf));
        await Promise.all([mp3Promise, sceneGen]);
      } finally {
        if (typeof bridge.setChatExclusiveSpeaker === "function") {
          bridge.setChatExclusiveSpeaker(null);
        }
      }
    } else if (subtitleText) {
      bridge.setStageSubtitle(subtitleText, 2600);
      await sceneGen;
    } else {
      await sceneGen;
    }

    const tryPrompt = String(data.suggestedChatPrompt || "").trim();
    if (tryPrompt) showChatPromptOffer(tryPrompt);
    else hideChatPromptOffer();
  }

  async function maybeProactiveNudge() {
    if (proactiveMuted) return;
    if (busy) {
      silenceTimer = setTimeout(() => void maybeProactiveNudge(), BUSY_RETRY_MS);
      return;
    }
    if (proactiveInFlight) return;
    if (history.length === 0) return;

    const cast = buildCast();
    if (!cast.length) return;

    const prefEl =
      typeof bridge.getActiveCharacterForChat === "function"
        ? bridge.getActiveCharacterForChat()
        : null;
    const preferredSpeakerKey = prefEl
      ? String(prefEl.dataset.key || "").toLowerCase().trim()
      : String(cast[0]?.key || "").toLowerCase();

    proactiveInFlight = true;
    let delivered = false;
    try {
      const data = await postJson("/api/chat-proactive-nudge", {
        cast,
        history: historyForLlm(),
        preferredSpeakerKey
      });
      await processAssistantChatResponse(data, { allowChatSceneGeneration: false });
      delivered = true;
    } catch (error) {
      bridge.setStageSubtitle(error.message || String(error), 2200);
      if (!proactiveMuted) scheduleSilenceWatch();
    } finally {
      proactiveInFlight = false;
      if (delivered) armPostProactiveQuietWindow();
    }
  }

  async function sendChat() {
    if (busy) return;
    const message = String(chatInput.value || "").trim();
    if (!message) return;

    if (pendingSuggestedPrompt && isAffirmativeOnly(message)) {
      applySuggestedPromptToChat();
      return;
    }
    if (pendingSuggestedPrompt) hideChatPromptOffer();

    const cast = buildCast();
    if (!cast.length) {
      bridge.setStageSubtitle("Show at least one character on stage first.", 1800);
      return;
    }

    resetProactiveForUserActivity();

    busy = true;
    chatSendBtn.disabled = true;
    if (chatFeelingLuckyBtn) chatFeelingLuckyBtn.disabled = true;
    const userText = message;
    chatInput.value = "";
    history.push({ role: "user", speakerKey: "user", text: userText });
    history = history.slice(-CHAT_LOG_MAX);
    void persistChatEntry({ role: "user", speakerKey: "user", text: userText });
    syncChatLogFromHistory();
    bridge.setStageSubtitle(`You: ${userText}`, 1800);

    try {
      const data = await postJson("/api/character-chat", {
        message: userText,
        cast,
        history: historyForLlm()
      });
      await processAssistantChatResponse(data, { lastUserMessage: userText });
    } catch (error) {
      bridge.setStageSubtitle(error.message || String(error), 2200);
    } finally {
      busy = false;
      chatSendBtn.disabled = false;
      if (chatFeelingLuckyBtn) chatFeelingLuckyBtn.disabled = false;
      scheduleSilenceWatch();
    }
  }

  async function feelingLucky() {
    if (busy) return;
    const cast = buildCast();
    if (!cast.length) {
      bridge.setStageSubtitle("Show at least one character on stage first.", 1800);
      return;
    }

    resetProactiveForUserActivity();

    busy = true;
    chatSendBtn.disabled = true;
    if (chatFeelingLuckyBtn) chatFeelingLuckyBtn.disabled = true;

    try {
      const data = await postJson("/api/feeling-lucky", { cast });
      const lesson = String(data.lesson || "").trim();
      const answerShape = String(data.answerShape || "").trim();
      const promptForUser = String(data.promptForUser || "").trim();
      const practiceHint = String(data.practiceHint || "").trim();
      const backgroundPrompt = String(data.backgroundPrompt || "").trim();
      const propPrompt = String(data.propPrompt || "").trim();

      if (!promptForUser) {
        bridge.setStageSubtitle("No prompt returned—try again.", 2200);
        return;
      }

      chatInput.value = promptForUser;
      chatInput.focus();
      try {
        const len = promptForUser.length;
        chatInput.setSelectionRange(len, len);
      } catch (_) {}

      const hint = answerShape ? ` Aim for: ${answerShape}.` : "";
      const ph = practiceHint ? ` ${practiceHint}` : "";
      const sub =
        (lesson || "Here's something to try—edit the prompt if you want, then press Send.") +
        hint +
        ph;
      const ms = Math.min(16000, Math.max(4200, 3200 + sub.length * 42));
      bridge.setStageSubtitle(sub.length > 380 ? `${sub.slice(0, 377)}…` : sub, ms);

      await runChatSceneGenerations({ backgroundPrompt, propPrompt });
    } catch (error) {
      bridge.setStageSubtitle(error.message || String(error), 2600);
    } finally {
      busy = false;
      chatSendBtn.disabled = false;
      if (chatFeelingLuckyBtn) chatFeelingLuckyBtn.disabled = false;
      scheduleSilenceWatch();
    }
  }

  chatSendBtn.addEventListener("click", sendChat);
  chatClearHistoryBtn?.addEventListener("click", () => void clearChatHistory());
  chatFeelingLuckyBtn?.addEventListener("click", feelingLucky);
  chatPromptOfferYes?.addEventListener("click", () => applySuggestedPromptToChat());
  chatPromptOfferNo?.addEventListener("click", () => hideChatPromptOffer());
  chatInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendChat();
    }
  });

  void loadChatHistoryFromServer();
})();
