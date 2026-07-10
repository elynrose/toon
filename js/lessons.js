(function () {
  (function hydrateStoryApiBaseFromStorage() {
    const KEY = "toonStoryApiBase";
    const el = document.getElementById("storyApiBase");
    if (!el) return;
    try {
      const s = localStorage.getItem(KEY);
      if (s) el.value = s;
    } catch (_) {}
  })();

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

  const CHARACTER_DISPLAY_NAMES = {
    milo: "Milo",
    girl: "Lily",
    luna: "Luna",
    pixel: "Pixel",
    dog: "Dog",
    nori: "Nori",
    oldman: "Charles",
    cherry: "Cherry"
  };

  const PROGRESS_LOCAL_KEY = "toon.lessonsProgress.v1";

  /** Same default path as the main stage when no library image is available. */
  const DEFAULT_STAGE_BACKGROUND = "backgrounds/ChatGPT Image Apr 27, 2026, 04_04_54 PM.png";
  const LESSON_BG_FALLBACK =
    "linear-gradient(165deg, #1e3a5f 0%, #312e81 42%, #4c1d95 88%, #0f172a 100%)";

  const LESSON_SCREEN_PREFS_KEY = "toon.lessonScreenPrefs.v1";

  function clampPctLesson(v, lo, hi, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  }

  function clampPuppetScaleFromStorage(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 1;
    return Math.max(0.5, Math.min(1.8, n));
  }

  function readLessonScreenPrefs() {
    try {
      const raw = localStorage.getItem(LESSON_SCREEN_PREFS_KEY);
      const o = raw ? JSON.parse(raw) : {};
      const mode = ["auto", "default", "custom"].includes(o.backgroundMode) ? o.backgroundMode : "auto";
      const ck = o.characterKey && CHARACTER_DISPLAY_NAMES[o.characterKey] ? o.characterKey : null;
      return {
        characterKey: ck,
        backgroundMode: mode,
        backgroundUrl: typeof o.backgroundUrl === "string" ? o.backgroundUrl : "",
        puppetLeftPct: clampPctLesson(o.puppetLeftPct, 5, 95, 50),
        puppetTopPct: clampPctLesson(o.puppetTopPct, 8, 92, 70),
        puppetScale: clampPuppetScaleFromStorage(o.puppetScale)
      };
    } catch {
      return {
        characterKey: null,
        backgroundMode: "auto",
        backgroundUrl: "",
        puppetLeftPct: 50,
        puppetTopPct: 70,
        puppetScale: 1
      };
    }
  }

  function persistLessonScreenPrefs() {
    try {
      localStorage.setItem(
        LESSON_SCREEN_PREFS_KEY,
        JSON.stringify({
          characterKey: lessonScreenPrefs.characterKey || null,
          backgroundMode: lessonScreenPrefs.backgroundMode,
          backgroundUrl: lessonScreenPrefs.backgroundUrl || "",
          puppetLeftPct: lessonScreenPrefs.puppetLeftPct,
          puppetTopPct: lessonScreenPrefs.puppetTopPct,
          puppetScale: lessonScreenPrefs.puppetScale
        })
      );
    } catch (_) {
      /* ignore */
    }
  }

  let lessonScreenPrefs = readLessonScreenPrefs();
  let lessonBackgroundLibraryCache = null;

  const storyApiBase = document.getElementById("storyApiBase");
  const buyAccessBtn = document.getElementById("buyAccessBtn");

  const catalogView = document.getElementById("lessonsCatalogView");
  const runnerView = document.getElementById("lessonsRunnerView");
  const completeView = document.getElementById("lessonsCompleteView");
  const catalogGrid = document.getElementById("lessonsCatalogGrid");
  const catalogEmpty = document.getElementById("lessonsEmpty");
  const catalogLoadNote = document.getElementById("lessonsLoadNote");
  const characterFilter = document.getElementById("lessonsCharacterFilter");
  const levelFilter = document.getElementById("lessonsLevelFilter");

  const lessonRunnerTitle = document.getElementById("lessonRunnerTitle");
  const lessonRunnerCharacter = document.getElementById("lessonRunnerCharacter");
  const lessonPuppetCharacter = document.getElementById("lessonPuppetCharacter");
  const lessonBackgroundImageLayer = document.getElementById("lessonBackgroundImageLayer");
  const lessonRecordingStub = document.getElementById("lessonRecordingStub");
  const lessonRunnerBubble = document.getElementById("lessonRunnerBubble");
  const lessonRunnerStage = document.getElementById("lessonRunnerStage");
  const lessonSettingsCharacter = document.getElementById("lessonSettingsCharacter");
  const lessonSettingsBgMode = document.getElementById("lessonSettingsBgMode");
  const lessonSettingsBgPick = document.getElementById("lessonSettingsBgPick");
  const lessonSettingsPuppetScale = document.getElementById("lessonSettingsPuppetScale");
  const lessonPuppetLayoutReset = document.getElementById("lessonPuppetLayoutReset");

  if (window.LessonPuppetStage && lessonPuppetCharacter) {
    window.LessonPuppetStage.bindCharacter(lessonPuppetCharacter);
  }
  const lessonProgressBar = document.getElementById("lessonProgressBar");
  const lessonProgressLabel = document.getElementById("lessonProgressLabel");
  const lessonChatLog = document.getElementById("lessonChatLog");
  const lessonReplyInput = document.getElementById("lessonReplyInput");
  const lessonReplyBtn = document.getElementById("lessonReplyBtn");
  const lessonNextBtn = document.getElementById("lessonNextBtn");
  const lessonReplayBtn = document.getElementById("lessonReplayBtn");
  const lessonStatus = document.getElementById("lessonStatus");
  const lessonBackBtn = document.getElementById("lessonBackBtn");
  const lessonQuizPanel = document.getElementById("lessonQuizPanel");
  const lessonQuizQuestion = document.getElementById("lessonQuizQuestion");
  const lessonQuizChoices = document.getElementById("lessonQuizChoices");
  const lessonQuizFeedback = document.getElementById("lessonQuizFeedback");
  const lessonCompleteTitle = document.getElementById("lessonCompleteTitle");
  const lessonCompleteSummary = document.getElementById("lessonCompleteSummary");
  const lessonCompleteScore = document.getElementById("lessonCompleteScore");
  const lessonCompleteBackBtn = document.getElementById("lessonCompleteBackBtn");

  let proAccessActive = false;
  let catalogItems = [];
  let progressByLessonId = new Map();

  let activeLesson = null;
  let activeBeatIndex = 0;
  let activeQuizQuestionIndex = 0;
  let activeQuizScore = 0;
  let activeQuizTotal = 0;
  let lessonHistory = [];
  let lastReplyText = "";
  let lastReplyVoice = "nova";
  let runnerBusy = false;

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

  /** Call from pointerdown (capture) so async TTS can play after fetches. */
  function resumeLessonAudioFromGesture() {
    try {
      if (window.LessonPuppetStage) LessonPuppetStage.resumeAudio();
    } catch (_) {
      /* ignore */
    }
  }

  function stopLessonTts() {
    if (window.LessonPuppetStage) LessonPuppetStage.stopTts();
  }

  function cssUrlValue(raw) {
    return String(raw || "")
      .replace(/\\/g, "/")
      .replace(/"/g, "%22");
  }

  async function fetchAutoBackgroundUrlForLesson(lesson) {
    const prompt = String(lesson?.backgroundPrompt || "").toLowerCase();
    const words = prompt
      .split(/[^a-z0-9]+/g)
      .map(w => w.trim())
      .filter(w => w.length > 3);

    let chosen = "";
    try {
      const r = await fetch(apiUrl("/api/backgrounds"));
      if (r.ok) {
        const data = await r.json();
        const items = Array.isArray(data?.items) ? data.items : [];
        let best = null;
        let bestScore = -1;
        for (const it of items) {
          const hay = `${String(it.name || "").toLowerCase()} ${String(it.url || "").toLowerCase()}`;
          let score = 0;
          for (const w of words) {
            if (w && hay.includes(w)) score += 1;
          }
          if (score > bestScore) {
            bestScore = score;
            best = it;
          }
        }
        const pick = best && best.url ? best : items[0];
        if (pick?.url) chosen = String(pick.url);
      }
    } catch (_) {
      /* ignore */
    }

    if (!chosen) chosen = DEFAULT_STAGE_BACKGROUND;
    return chosen;
  }

  function applyBackgroundUrlToLayer(chosen) {
    if (!lessonBackgroundImageLayer) return;
    if (!chosen) {
      if (lessonRecordingStub) lessonRecordingStub.style.background = "";
      lessonBackgroundImageLayer.style.backgroundImage = "";
      lessonBackgroundImageLayer.classList.add("empty");
      return;
    }

    if (lessonRecordingStub) lessonRecordingStub.style.background = "";
    lessonBackgroundImageLayer.classList.remove("empty");
    const pageRel =
      chosen.startsWith("http://") || chosen.startsWith("https://")
        ? chosen
        : new URL(String(chosen).replace(/^\/+/, ""), window.location.href).href;
    lessonBackgroundImageLayer.style.backgroundImage = `url("${cssUrlValue(pageRel)}")`;
    lessonBackgroundImageLayer.style.backgroundPosition = "center bottom";

    const probe = new Image();
    probe.onload = () => {};
    probe.onerror = () => {
      lessonBackgroundImageLayer.style.backgroundImage = "";
      lessonBackgroundImageLayer.classList.add("empty");
      if (lessonRecordingStub) lessonRecordingStub.style.background = LESSON_BG_FALLBACK;
    };
    probe.src = pageRel;
  }

  async function applyLessonRunnerBackground() {
    let chosen = "";
    if (lessonScreenPrefs.backgroundMode === "default") {
      chosen = DEFAULT_STAGE_BACKGROUND;
    } else if (lessonScreenPrefs.backgroundMode === "custom" && lessonScreenPrefs.backgroundUrl) {
      chosen = lessonScreenPrefs.backgroundUrl;
    } else if (activeLesson) {
      chosen = await fetchAutoBackgroundUrlForLesson(activeLesson);
    } else {
      chosen = DEFAULT_STAGE_BACKGROUND;
    }
    applyBackgroundUrlToLayer(chosen);
  }

  async function ensureLessonBackgroundLibrary() {
    if (lessonBackgroundLibraryCache) return lessonBackgroundLibraryCache;
    try {
      const r = await fetch(apiUrl("/api/backgrounds"));
      if (r.ok) {
        const data = await r.json();
        lessonBackgroundLibraryCache = Array.isArray(data?.items) ? data.items : [];
      } else {
        lessonBackgroundLibraryCache = [];
      }
    } catch {
      lessonBackgroundLibraryCache = [];
    }
    return lessonBackgroundLibraryCache;
  }

  function renderLessonBgPickOptions() {
    if (!lessonSettingsBgPick) return;
    const items = lessonBackgroundLibraryCache || [];
    const prev = lessonSettingsBgPick.value;
    lessonSettingsBgPick.innerHTML = "";
    items.forEach((it, i) => {
      const u = String(it.url || "").trim();
      if (!u) return;
      const opt = document.createElement("option");
      opt.value = u;
      opt.textContent = String(it.name || "").trim() || `Background ${i + 1}`;
      lessonSettingsBgPick.appendChild(opt);
    });
    const want = lessonScreenPrefs.backgroundUrl;
    const pick =
      (prev && [...lessonSettingsBgPick.options].some(o => o.value === prev) ? prev : null) ||
      (want && [...lessonSettingsBgPick.options].some(o => o.value === want) ? want : null);
    if (pick) lessonSettingsBgPick.value = pick;
    else if (lessonSettingsBgPick.options.length) {
      lessonSettingsBgPick.selectedIndex = 0;
      lessonScreenPrefs.backgroundUrl = lessonSettingsBgPick.value;
      persistLessonScreenPrefs();
    }
  }

  function populateLessonCharacterSettingsSelect() {
    if (!lessonSettingsCharacter) return;
    const prev = lessonSettingsCharacter.value;
    lessonSettingsCharacter.innerHTML = "";
    const o0 = document.createElement("option");
    o0.value = "";
    o0.textContent = "Course teacher";
    lessonSettingsCharacter.appendChild(o0);
    Object.keys(CHARACTER_DISPLAY_NAMES).forEach(key => {
      const o = document.createElement("option");
      o.value = key;
      o.textContent = CHARACTER_DISPLAY_NAMES[key];
      lessonSettingsCharacter.appendChild(o);
    });
    const v =
      (prev && [...lessonSettingsCharacter.options].some(op => op.value === prev) ? prev : null) ||
      (lessonScreenPrefs.characterKey &&
      [...lessonSettingsCharacter.options].some(op => op.value === lessonScreenPrefs.characterKey)
        ? lessonScreenPrefs.characterKey
        : "");
    lessonSettingsCharacter.value = v;
  }

  function updateCourseTeacherOptionLabel() {
    const sel = lessonSettingsCharacter;
    if (!sel || !sel.options[0]) return;
    const key = activeLesson?.characterKey;
    sel.options[0].textContent = key ? `Course teacher (${lessonCharacterName(key)})` : "Course teacher";
  }

  function syncLessonBgPickVisibility() {
    if (!lessonSettingsBgPick || !lessonSettingsBgMode) return;
    lessonSettingsBgPick.hidden = lessonSettingsBgMode.value !== "custom";
  }

  function syncLessonSettingsControlsFromPrefs() {
    populateLessonCharacterSettingsSelect();
    if (lessonSettingsCharacter) {
      updateCourseTeacherOptionLabel();
      if (lessonScreenPrefs.characterKey && CHARACTER_DISPLAY_NAMES[lessonScreenPrefs.characterKey]) {
        lessonSettingsCharacter.value = lessonScreenPrefs.characterKey;
      } else {
        lessonSettingsCharacter.value = "";
      }
    }
    if (lessonSettingsBgMode) lessonSettingsBgMode.value = lessonScreenPrefs.backgroundMode;
    renderLessonBgPickOptions();
    syncLessonBgPickVisibility();
    if (lessonSettingsBgPick && lessonSettingsBgMode?.value === "custom") {
      if (
        lessonScreenPrefs.backgroundUrl &&
        [...lessonSettingsBgPick.options].some(o => o.value === lessonScreenPrefs.backgroundUrl)
      ) {
        lessonSettingsBgPick.value = lessonScreenPrefs.backgroundUrl;
      } else if (lessonSettingsBgPick.options.length) {
        lessonScreenPrefs.backgroundUrl = lessonSettingsBgPick.options[0].value;
        lessonSettingsBgPick.value = lessonScreenPrefs.backgroundUrl;
        persistLessonScreenPrefs();
      }
    }
    syncPuppetScaleSliderFromPrefs();
  }

  function applyLessonPuppetLayoutFromPrefs() {
    if (!lessonPuppetCharacter) return;
    const p = lessonScreenPrefs;
    lessonPuppetCharacter.style.left = `${clampPctLesson(p.puppetLeftPct, 5, 95, 50)}%`;
    lessonPuppetCharacter.style.top = `${clampPctLesson(p.puppetTopPct, 8, 92, 70)}%`;
    lessonPuppetCharacter.style.setProperty("--character-scale", String(clampPuppetScaleFromStorage(p.puppetScale)));
  }

  function syncPuppetScaleSliderFromPrefs() {
    if (!lessonSettingsPuppetScale) return;
    const pct = Math.round(lessonScreenPrefs.puppetScale * 100);
    const stepped = Math.round(pct / 5) * 5;
    lessonSettingsPuppetScale.value = String(Math.max(50, Math.min(180, stepped)));
  }

  function bindLessonPuppetDrag() {
    const stage = lessonRunnerStage;
    const char = lessonPuppetCharacter;
    if (!stage || !char) return;

    let dragPointerId = null;
    let startClientX = 0;
    let startClientY = 0;
    let startLeftPct = 50;
    let startTopPct = 70;

    char.addEventListener("pointerdown", e => {
      if (runnerView?.hidden) return;
      if (typeof e.button === "number" && e.button !== 0) return;
      dragPointerId = e.pointerId;
      try {
        char.setPointerCapture(dragPointerId);
      } catch (_) {
        dragPointerId = null;
        return;
      }
      char.classList.add("lesson-puppet-dragging");
      startClientX = e.clientX;
      startClientY = e.clientY;
      startLeftPct = lessonScreenPrefs.puppetLeftPct;
      startTopPct = lessonScreenPrefs.puppetTopPct;
    });

    char.addEventListener("pointermove", e => {
      if (dragPointerId == null || e.pointerId !== dragPointerId) return;
      const sr = stage.getBoundingClientRect();
      const dx = e.clientX - startClientX;
      const dy = e.clientY - startClientY;
      const nx = sr.width > 4 ? (dx / sr.width) * 100 + startLeftPct : startLeftPct;
      const ny = sr.height > 4 ? (dy / sr.height) * 100 + startTopPct : startTopPct;
      lessonScreenPrefs.puppetLeftPct = clampPctLesson(nx, 5, 95, startLeftPct);
      lessonScreenPrefs.puppetTopPct = clampPctLesson(ny, 8, 92, startTopPct);
      applyLessonPuppetLayoutFromPrefs();
    });

    function endDrag(e) {
      if (dragPointerId == null || e.pointerId !== dragPointerId) return;
      try {
        char.releasePointerCapture(dragPointerId);
      } catch (_) {
        /* ignore */
      }
      char.classList.remove("lesson-puppet-dragging");
      dragPointerId = null;
      persistLessonScreenPrefs();
      if (window.LessonPuppetStage?.syncFacingFromLastPointer) LessonPuppetStage.syncFacingFromLastPointer();
    }

    char.addEventListener("pointerup", endDrag);
    char.addEventListener("pointercancel", endDrag);
  }

  function getEffectiveCharacterKey() {
    if (!activeLesson) return null;
    const o = lessonScreenPrefs.characterKey;
    if (o && CHARACTER_DISPLAY_NAMES[o]) return o;
    return activeLesson.characterKey;
  }

  function updateLessonRunnerSubtitle() {
    if (!lessonRunnerCharacter || !activeLesson) return;
    const courseKey = activeLesson.characterKey;
    const eff = getEffectiveCharacterKey();
    if (eff && eff !== courseKey) {
      lessonRunnerCharacter.textContent = `Course: ${lessonCharacterName(courseKey)} · On screen: ${lessonCharacterName(eff)}`;
    } else {
      lessonRunnerCharacter.textContent = `Taught by ${lessonCharacterName(courseKey)}`;
    }
  }

  async function refreshLessonRunnerAppearance() {
    if (!activeLesson) return;
    updateCourseTeacherOptionLabel();
    updateLessonRunnerSubtitle();
    applyLessonPuppetLayoutFromPrefs();
    if (window.LessonPuppetStage) {
      const k = getEffectiveCharacterKey();
      LessonPuppetStage.setCharacterKey(k, lessonCharacterName(k));
    }
    await applyLessonRunnerBackground();
  }

  async function playTtsWebAudio(text, voiceKey) {
    const t = String(text || "").trim();
    if (!t) return;
    stopLessonTts();
    resumeLessonAudioFromGesture();

    let r;
    try {
      r = await fetchWithAuth(apiUrl("/api/tts"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: t, voice: String(voiceKey || "nova").toLowerCase() })
      });
    } catch (e) {
      if (lessonStatus) {
        lessonStatus.textContent = `Voice: could not reach the story server (${e?.message || "network"}).`;
      }
      return;
    }

    if (!r.ok) {
      const errText = await r.text().catch(() => "");
      if (lessonStatus) {
        lessonStatus.textContent = `Voice unavailable (${r.status}). ${errText.slice(0, 140) || "Check TTS in Settings."}`;
      }
      return;
    }

    if (lessonStatus) lessonStatus.textContent = "";

    const arrayBuffer = await r.arrayBuffer();
    if (!window.LessonPuppetStage) {
      if (lessonStatus) lessonStatus.textContent = "Voice UI is not available on this page.";
      return;
    }
    try {
      await LessonPuppetStage.playTtsArrayBuffer(arrayBuffer);
    } catch {
      if (lessonStatus) lessonStatus.textContent = "Could not play voice audio for this line.";
    }
  }

  function onGlobalPointerResumeLessonAudio() {
    if (runnerView && !runnerView.hidden) resumeLessonAudioFromGesture();
  }

  async function getAuthToken() {
    try {
      if (typeof window.getFirebaseIdToken === "function") {
        return String((await window.getFirebaseIdToken()) || "");
      }
    } catch (_) {
      /* ignore */
    }
    return "";
  }

  async function fetchWithAuth(url, options = {}) {
    const token = await getAuthToken();
    const headers = new Headers(options.headers || {});
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(url, { ...options, headers });
  }

  function readLocalProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_LOCAL_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeLocalProgress(map) {
    try {
      localStorage.setItem(PROGRESS_LOCAL_KEY, JSON.stringify(map || {}));
    } catch (_) {
      /* ignore */
    }
  }

  function mergeLocalIntoProgressMap() {
    const local = readLocalProgress();
    Object.entries(local).forEach(([id, row]) => {
      if (!progressByLessonId.has(id)) {
        progressByLessonId.set(id, {
          lessonId: id,
          lastBeat: Number(row.lastBeat) || 0,
          completedAt: row.completedAt || null,
          quizScore: Number.isFinite(row.quizScore) ? Number(row.quizScore) : null,
          quizTotal: Number.isFinite(row.quizTotal) ? Number(row.quizTotal) : null,
          local: true
        });
      }
    });
  }

  async function refreshEntitlement() {
    try {
      const r = await fetchWithAuth(apiUrl("/api/entitlements/me"));
      if (!r.ok) {
        proAccessActive = false;
      } else {
        const data = await r.json();
        proAccessActive = Boolean(data?.active);
      }
    } catch {
      proAccessActive = false;
    }
    if (buyAccessBtn) {
      buyAccessBtn.hidden = proAccessActive;
      buyAccessBtn.style.display = proAccessActive ? "none" : "";
    }
  }

  async function loadCatalog() {
    catalogLoadNote.hidden = false;
    catalogEmpty.hidden = true;
    catalogGrid.innerHTML = "";
    progressByLessonId = new Map();

    try {
      const r = await fetch(apiUrl("/api/lessons"));
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      catalogItems = Array.isArray(data?.items) ? data.items : [];
    } catch (e) {
      catalogLoadNote.hidden = true;
      catalogEmpty.hidden = false;
      catalogEmpty.textContent = "Could not load lessons. Make sure the story server is running.";
      return;
    }

    try {
      const token = await getAuthToken();
      if (token) {
        const r = await fetchWithAuth(apiUrl("/api/lessons/progress"));
        if (r.ok) {
          const data = await r.json();
          (Array.isArray(data?.items) ? data.items : []).forEach(row => {
            progressByLessonId.set(row.lessonId, row);
          });
        }
      }
    } catch {
      /* offline / signed-out: rely on localStorage */
    }
    mergeLocalIntoProgressMap();

    catalogLoadNote.hidden = true;
    renderCatalog();
  }

  function lessonCharacterName(key) {
    return CHARACTER_DISPLAY_NAMES[key] || key;
  }

  function progressBadge(lesson) {
    const row = progressByLessonId.get(lesson.id);
    if (!row) return null;
    if (row.completedAt) {
      const score =
        Number.isFinite(row.quizScore) && Number.isFinite(row.quizTotal) && row.quizTotal > 0
          ? ` · ${row.quizScore}/${row.quizTotal}`
          : "";
      return { label: `Completed${score}`, cls: "course-card-badge--done" };
    }
    if (Number(row.lastBeat) > 0) {
      return { label: `In progress (beat ${Number(row.lastBeat) + 1})`, cls: "course-card-badge--progress" };
    }
    return null;
  }

  function lessonIsLocked(lesson) {
    return !lesson.freePreview && !proAccessActive;
  }

  function renderCatalog() {
    catalogGrid.innerHTML = "";
    const charFilter = characterFilter?.value || "";
    const lvlFilter = levelFilter?.value || "";

    const filtered = catalogItems.filter(lesson => {
      if (charFilter && lesson.characterKey !== charFilter) return false;
      if (lvlFilter && (lesson.level || "core") !== lvlFilter) return false;
      return true;
    });

    if (!filtered.length) {
      catalogEmpty.hidden = false;
      catalogEmpty.textContent = "No lessons match those filters.";
      return;
    }
    catalogEmpty.hidden = true;

    filtered.forEach(lesson => {
      const card = document.createElement("article");
      card.className = "course-card";
      const locked = lessonIsLocked(lesson);
      if (locked) card.classList.add("is-locked");

      const head = document.createElement("header");
      head.className = "course-card-head";

      const teacherChip = document.createElement("span");
      teacherChip.className = "course-card-teacher";
      teacherChip.textContent = lessonCharacterName(lesson.characterKey);
      head.appendChild(teacherChip);

      const levelChip = document.createElement("span");
      levelChip.className = "course-card-level";
      levelChip.textContent = (lesson.level || "core").toUpperCase();
      head.appendChild(levelChip);

      if (lesson.freePreview) {
        const freeChip = document.createElement("span");
        freeChip.className = "course-card-free";
        freeChip.textContent = "Free preview";
        head.appendChild(freeChip);
      } else if (locked) {
        const lockChip = document.createElement("span");
        lockChip.className = "course-card-lock";
        lockChip.textContent = "Pro";
        head.appendChild(lockChip);
      }

      const title = document.createElement("h3");
      title.className = "course-card-title";
      title.textContent = lesson.title;

      const summary = document.createElement("p");
      summary.className = "course-card-summary";
      summary.textContent = lesson.summary || "";

      const meta = document.createElement("div");
      meta.className = "course-card-meta";
      meta.innerHTML = `<span>About ${lesson.estMinutes || 17} min</span><span>${lesson.beatCount || 0} steps</span>`;

      const badge = progressBadge(lesson);
      if (badge) {
        const b = document.createElement("div");
        b.className = `course-card-badge ${badge.cls}`;
        b.textContent = badge.label;
        meta.appendChild(b);
      }

      const actions = document.createElement("div");
      actions.className = "course-card-actions";
      const startBtn = document.createElement("button");
      startBtn.type = "button";
      if (locked) {
        startBtn.className = "secondary";
        startBtn.textContent = "Pro required";
        startBtn.title = "Buy Pro to unlock this course.";
        startBtn.addEventListener("click", () => {
          if (buyAccessBtn) {
            buyAccessBtn.scrollIntoView({ behavior: "smooth", block: "center" });
            buyAccessBtn.focus();
            buyAccessBtn.classList.add("buy-access-btn--pulse");
            setTimeout(() => buyAccessBtn.classList.remove("buy-access-btn--pulse"), 1800);
          }
        });
      } else {
        startBtn.textContent = badge ? "Continue" : "Start lesson";
        startBtn.addEventListener("pointerdown", resumeLessonAudioFromGesture);
        startBtn.addEventListener("click", () => void openLesson(lesson.id));
      }
      actions.appendChild(startBtn);

      card.append(head, title, summary, meta, actions);
      catalogGrid.appendChild(card);
    });
  }

  function showView(name) {
    catalogView.hidden = name !== "catalog";
    runnerView.hidden = name !== "runner";
    completeView.hidden = name !== "complete";
  }

  function setRunnerBusy(busy) {
    runnerBusy = Boolean(busy);
    [lessonReplyBtn, lessonNextBtn, lessonReplayBtn].forEach(btn => {
      if (btn) btn.disabled = runnerBusy;
    });
  }

  function appendChat(role, text) {
    if (!lessonChatLog || !text) return;
    const wrap = document.createElement("div");
    wrap.className = `chat-msg chat-msg--${role}`;
    const who = document.createElement("div");
    who.className = "chat-msg__who";
    who.textContent =
      role === "user"
        ? "You"
        : lessonCharacterName(getEffectiveCharacterKey() || activeLesson?.characterKey || "");
    const body = document.createElement("div");
    body.className = "chat-msg__text";
    body.textContent = text;
    wrap.appendChild(who);
    wrap.appendChild(body);
    lessonChatLog.appendChild(wrap);
    lessonChatLog.scrollTop = lessonChatLog.scrollHeight;
  }

  function setBubble(text) {
    if (!lessonRunnerBubble) return;
    if (!text) {
      lessonRunnerBubble.textContent = "";
      lessonRunnerBubble.classList.remove("is-visible");
      return;
    }
    lessonRunnerBubble.textContent = text;
    lessonRunnerBubble.classList.add("is-visible");
  }

  function updateProgressUi() {
    const total = activeLesson?.beats?.length || 0;
    const pct = total > 0 ? Math.min(100, Math.round((activeBeatIndex / total) * 100)) : 0;
    if (lessonProgressBar) lessonProgressBar.style.width = `${pct}%`;
    if (lessonProgressLabel)
      lessonProgressLabel.textContent = total
        ? `Beat ${Math.min(activeBeatIndex + 1, total)} of ${total}`
        : "";
  }

  async function saveProgress({ completed, finalQuizScore, finalQuizTotal } = {}) {
    if (!activeLesson) return;
    const payload = {
      lessonId: activeLesson.id,
      lastBeat: Number(activeBeatIndex) || 0,
      completedAt: completed ? new Date().toISOString() : null,
      quizScore: Number.isFinite(finalQuizScore) ? finalQuizScore : null,
      quizTotal: Number.isFinite(finalQuizTotal) ? finalQuizTotal : null
    };

    const local = readLocalProgress();
    local[payload.lessonId] = {
      lastBeat: payload.lastBeat,
      completedAt: payload.completedAt || local[payload.lessonId]?.completedAt || null,
      quizScore: payload.quizScore != null ? payload.quizScore : local[payload.lessonId]?.quizScore ?? null,
      quizTotal: payload.quizTotal != null ? payload.quizTotal : local[payload.lessonId]?.quizTotal ?? null
    };
    writeLocalProgress(local);

    try {
      const token = await getAuthToken();
      if (!token) return;
      const r = await fetchWithAuth(apiUrl("/api/lessons/progress"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (r.ok) {
        const data = await r.json();
        if (data?.progress) progressByLessonId.set(payload.lessonId, data.progress);
      }
    } catch {
      /* offline / no auth: localStorage already saved */
    }
  }

  async function openLesson(id) {
    setRunnerBusy(true);
    lessonStatus.textContent = "";
    appendChatReset();
    setBubble("");

    try {
      const r = await fetchWithAuth(apiUrl(`/api/lessons/${encodeURIComponent(id)}`));
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (data?.locked) {
          alert("This lesson needs Pro. Tap Buy Pro in the top bar to unlock.");
          if (buyAccessBtn) buyAccessBtn.focus();
          return;
        }
        throw new Error(data?.error || `HTTP ${r.status}`);
      }
      activeLesson = data.lesson;
      activeBeatIndex = 0;
      activeQuizQuestionIndex = 0;
      activeQuizScore = 0;
      activeQuizTotal = (activeLesson.beats || []).find(b => b.id === "quiz")?.questions?.length || 0;
      lessonHistory = [];

      const existing = progressByLessonId.get(activeLesson.id);
      if (existing && Number(existing.lastBeat) > 0 && !existing.completedAt) {
        activeBeatIndex = Math.min(
          Number(existing.lastBeat) || 0,
          (activeLesson.beats || []).length - 1
        );
      }

      lessonRunnerTitle.textContent = activeLesson.title;
      syncLessonSettingsControlsFromPrefs();
      applyLessonPuppetLayoutFromPrefs();
      updateLessonRunnerSubtitle();
      if (window.LessonPuppetStage) {
        const k = getEffectiveCharacterKey();
        LessonPuppetStage.setCharacterKey(k, lessonCharacterName(k));
      }

      lessonReplyInput.value = "";
      hideQuiz();
      updateProgressUi();
      showView("runner");
      if (window.LessonPuppetStage) LessonPuppetStage.startPointerTracking();

      await applyLessonRunnerBackground();
      await runBeat({ lastUserReply: "" });
      if (isQuizBeat()) showQuizQuestion();
    } catch (e) {
      alert(e?.message || String(e));
      showView("catalog");
      if (window.LessonPuppetStage) LessonPuppetStage.stopPointerTracking();
    } finally {
      setRunnerBusy(false);
    }
  }

  function appendChatReset() {
    if (lessonChatLog) lessonChatLog.innerHTML = "";
  }

  function setLessonQuizFeedback(text) {
    if (!lessonQuizFeedback) return;
    const t = String(text || "").trim();
    lessonQuizFeedback.textContent = t;
    lessonQuizFeedback.classList.toggle("is-visible", Boolean(t));
    lessonQuizFeedback.setAttribute("aria-hidden", t ? "false" : "true");
  }

  function hideQuiz() {
    if (lessonQuizPanel) lessonQuizPanel.hidden = true;
    if (lessonQuizQuestion) lessonQuizQuestion.textContent = "";
    if (lessonQuizChoices) lessonQuizChoices.innerHTML = "";
    setLessonQuizFeedback("");
  }

  function currentBeat() {
    if (!activeLesson) return null;
    return (activeLesson.beats || [])[activeBeatIndex] || null;
  }

  function isQuizBeat() {
    return currentBeat()?.id === "quiz";
  }

  /**
   * Accepts curriculum `choices` arrays, alternate `options`, object maps, or plain strings.
   */
  function normalizeLessonQuizChoices(q) {
    const raw = q?.choices ?? q?.options ?? q?.answerChoices;
    if (Array.isArray(raw)) {
      return raw.map(x => String(x ?? "").trim()).filter(Boolean);
    }
    if (raw && typeof raw === "object") {
      const numericKeys = Object.keys(raw).filter(k => /^\d+$/.test(k));
      const ordered =
        numericKeys.length > 0
          ? numericKeys.sort((a, b) => Number(a) - Number(b)).map(k => raw[k])
          : Object.values(raw);
      return ordered.map(x => String(x ?? "").trim()).filter(Boolean);
    }
    if (typeof raw === "string") {
      const t = raw.trim();
      if (!t) return [];
      if (t.includes("\n")) return t.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const parts = t.split(",").map(s => s.trim().replace(/^["']|["']$/g, ""));
      if (parts.filter(Boolean).length >= 2) return parts.filter(Boolean);
    }
    return [];
  }

  function showQuizQuestion() {
    if (!isQuizBeat()) return;
    const beat = currentBeat();
    const questions = beat?.questions || [];
    if (activeQuizQuestionIndex >= questions.length) {
      hideQuiz();
      return;
    }
    const q = questions[activeQuizQuestionIndex];
    if (!q) {
      hideQuiz();
      return;
    }

    const panelEl = document.getElementById("lessonQuizPanel");
    const questionEl = document.getElementById("lessonQuizQuestion");
    const choicesEl = document.getElementById("lessonQuizChoices");
    if (!panelEl || !questionEl || !choicesEl) return;

    const choices = normalizeLessonQuizChoices(q);
    panelEl.hidden = false;
    questionEl.textContent = `Q${activeQuizQuestionIndex + 1} of ${questions.length}: ${String(q.q || "").trim() || "?"}`;
    choicesEl.innerHTML = "";
    setLessonQuizFeedback("");

    choices.forEach((choice, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lesson-quiz-choice";
      btn.textContent = choice;
      btn.addEventListener("click", () => void answerQuiz(idx));
      choicesEl.appendChild(btn);
    });

    if (!choices.length && lessonStatus) {
      lessonStatus.textContent =
        "This quiz step has no multiple-choice options in the lesson data (expected a choices array).";
    } else if (lessonStatus) {
      lessonStatus.textContent = "";
    }

    requestAnimationFrame(() => {
      try {
        panelEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      } catch (_) {
        /* ignore */
      }
    });
  }

  async function answerQuiz(choiceIndex) {
    if (runnerBusy) return;
    const beat = currentBeat();
    const questions = beat?.questions || [];
    const q = questions[activeQuizQuestionIndex];
    if (!q) return;
    setRunnerBusy(true);

    const choiceLabels = normalizeLessonQuizChoices(q);
    if (choiceIndex < 0 || choiceIndex >= choiceLabels.length) {
      setRunnerBusy(false);
      return;
    }
    const correct = Number(q.answer) === Number(choiceIndex);
    if (correct) activeQuizScore += 1;
    const userText = `My answer: ${choiceLabels[choiceIndex] || `option ${choiceIndex + 1}`}`;
    appendChat("user", userText);
    lessonHistory.push({ role: "user", text: userText });

    try {
      const data = await postLessonTurn({ lastUserReply: userText, beatId: beat.id });
      await handleTurnPayload(data, { quizAnswered: true, quizCorrect: correct });
      activeQuizQuestionIndex += 1;
      if (activeQuizQuestionIndex >= questions.length) {
        hideQuiz();
        await advanceToNextBeat();
      } else {
        showQuizQuestion();
      }
    } catch (e) {
      lessonStatus.textContent = e?.message || String(e);
    } finally {
      setRunnerBusy(false);
    }
  }

  async function postLessonTurn({ lastUserReply, beatId }) {
    const r = await fetchWithAuth(apiUrl("/api/lesson-turn"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lessonId: activeLesson.id,
        beatId: beatId || currentBeat()?.id || "intro",
        lastUserReply: lastUserReply || "",
        history: lessonHistory.slice(-12)
      })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (data?.locked) {
        throw new Error("This lesson needs Pro. Use Buy Pro in the top bar.");
      }
      throw new Error(data?.error || `HTTP ${r.status}`);
    }
    return data;
  }

  async function handleTurnPayload(data, opts = {}) {
    const reply = String(data?.reply || "").trim();
    const ask = String(data?.ask || "").trim();
    const fullText = ask ? `${reply} ${ask}` : reply;
    appendChat("assistant", fullText);
    lessonHistory.push({ role: "assistant", text: fullText });
    setBubble(fullText);
    lastReplyText = fullText;
    lastReplyVoice = VOICE_BY_KEY[getEffectiveCharacterKey()] || "nova";

    if (opts?.quizAnswered) {
      setLessonQuizFeedback(
        opts.quizCorrect
          ? "Nice! That's right."
          : `Not quite — ${data?.quizFeedback || "we'll keep going."}`
      );
      if (lessonQuizFeedback) void lessonQuizFeedback.offsetHeight;
    }

    await playTtsWebAudio(fullText, lastReplyVoice);
  }

  async function advanceToNextBeat() {
    const total = (activeLesson?.beats || []).length;
    if (activeBeatIndex >= total - 1) {
      await finishLesson();
      return;
    }
    activeBeatIndex += 1;
    activeQuizQuestionIndex = 0;
    updateProgressUi();
    void saveProgress({});

    if (isQuizBeat()) {
      await runBeat({ lastUserReply: "" });
      showQuizQuestion();
      return;
    }
    await runBeat({ lastUserReply: "" });
  }

  async function runBeat({ lastUserReply }) {
    setRunnerBusy(true);
    try {
      const data = await postLessonTurn({ lastUserReply, beatId: currentBeat()?.id });
      await handleTurnPayload(data);
      if (data?.complete) {
        await finishLesson();
        return;
      }
    } catch (e) {
      lessonStatus.textContent = e?.message || String(e);
    } finally {
      setRunnerBusy(false);
    }
  }

  async function finishLesson() {
    if (!activeLesson) return;
    stopLessonTts();
    if (window.LessonPuppetStage) LessonPuppetStage.stopPointerTracking();
    const finalQuizTotal = activeQuizTotal || null;
    const finalQuizScore = activeQuizTotal ? activeQuizScore : null;
    await saveProgress({
      completed: true,
      finalQuizScore,
      finalQuizTotal
    });
    progressByLessonId.set(activeLesson.id, {
      lessonId: activeLesson.id,
      lastBeat: (activeLesson.beats || []).length,
      completedAt: new Date().toISOString(),
      quizScore: finalQuizScore,
      quizTotal: finalQuizTotal
    });
    lessonCompleteTitle.textContent = `${activeLesson.title} — complete!`;
    lessonCompleteSummary.textContent = activeLesson.summary || "";
    lessonCompleteScore.textContent =
      activeQuizTotal > 0 ? `Quiz score: ${activeQuizScore} of ${activeQuizTotal}` : "";
    showView("complete");
    renderCatalog();
  }

  async function onSendReply() {
    if (runnerBusy || !activeLesson) return;
    const text = String(lessonReplyInput.value || "").trim();
    if (!text) {
      lessonStatus.textContent = "Type a quick reply, or press Next.";
      return;
    }
    lessonReplyInput.value = "";
    appendChat("user", text);
    lessonHistory.push({ role: "user", text });

    setRunnerBusy(true);
    try {
      const data = await postLessonTurn({ lastUserReply: text, beatId: currentBeat()?.id });
      await handleTurnPayload(data);
      if (data?.advance) {
        await advanceToNextBeat();
      } else if (data?.complete) {
        await finishLesson();
      }
    } catch (e) {
      lessonStatus.textContent = e?.message || String(e);
    } finally {
      setRunnerBusy(false);
    }
  }

  async function onNext() {
    if (runnerBusy || !activeLesson) return;
    if (isQuizBeat()) {
      lessonStatus.textContent = "Tap one of the quiz choices to continue.";
      return;
    }
    await advanceToNextBeat();
  }

  async function onReplay() {
    if (!lastReplyText) return;
    resumeLessonAudioFromGesture();
    await playTtsWebAudio(lastReplyText, lastReplyVoice);
  }

  function resetLessonStageVisuals() {
    stopLessonTts();
    if (window.LessonPuppetStage) LessonPuppetStage.stopPointerTracking();
    if (lessonBackgroundImageLayer) {
      lessonBackgroundImageLayer.style.backgroundImage = "";
      lessonBackgroundImageLayer.classList.add("empty");
    }
    if (lessonRecordingStub) lessonRecordingStub.style.background = LESSON_BG_FALLBACK;
  }

  function onBack() {
    resetLessonStageVisuals();
    activeLesson = null;
    showView("catalog");
    renderCatalog();
  }

  lessonSettingsCharacter?.addEventListener("change", () => {
    lessonScreenPrefs.characterKey = lessonSettingsCharacter.value || null;
    persistLessonScreenPrefs();
    void refreshLessonRunnerAppearance();
  });
  lessonSettingsBgMode?.addEventListener("change", () => {
    lessonScreenPrefs.backgroundMode = lessonSettingsBgMode.value;
    if (lessonScreenPrefs.backgroundMode === "custom" && lessonSettingsBgPick?.options.length) {
      if (
        !lessonScreenPrefs.backgroundUrl ||
        ![...lessonSettingsBgPick.options].some(o => o.value === lessonScreenPrefs.backgroundUrl)
      ) {
        lessonScreenPrefs.backgroundUrl = lessonSettingsBgPick.options[0].value;
      }
    }
    persistLessonScreenPrefs();
    syncLessonBgPickVisibility();
    void refreshLessonRunnerAppearance();
  });
  lessonSettingsBgPick?.addEventListener("change", () => {
    lessonScreenPrefs.backgroundUrl = lessonSettingsBgPick.value;
    persistLessonScreenPrefs();
    void refreshLessonRunnerAppearance();
  });

  lessonSettingsPuppetScale?.addEventListener("input", () => {
    const raw = Number(lessonSettingsPuppetScale.value) / 100;
    lessonScreenPrefs.puppetScale = clampPuppetScaleFromStorage(raw);
    applyLessonPuppetLayoutFromPrefs();
    persistLessonScreenPrefs();
  });

  lessonPuppetLayoutReset?.addEventListener("click", () => {
    lessonScreenPrefs.puppetLeftPct = 50;
    lessonScreenPrefs.puppetTopPct = 70;
    lessonScreenPrefs.puppetScale = 1;
    applyLessonPuppetLayoutFromPrefs();
    syncPuppetScaleSliderFromPrefs();
    persistLessonScreenPrefs();
  });

  characterFilter?.addEventListener("change", renderCatalog);
  levelFilter?.addEventListener("change", renderCatalog);
  lessonReplyBtn?.addEventListener("pointerdown", resumeLessonAudioFromGesture);
  lessonNextBtn?.addEventListener("pointerdown", resumeLessonAudioFromGesture);
  lessonReplayBtn?.addEventListener("pointerdown", resumeLessonAudioFromGesture);
  lessonReplyBtn?.addEventListener("click", () => void onSendReply());
  lessonNextBtn?.addEventListener("click", () => void onNext());
  lessonReplayBtn?.addEventListener("click", () => void onReplay());
  lessonBackBtn?.addEventListener("click", onBack);
  lessonCompleteBackBtn?.addEventListener("click", onBack);
  lessonReplyInput?.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void onSendReply();
    }
  });

  buyAccessBtn?.addEventListener("click", async () => {
    buyAccessBtn.disabled = true;
    const original = buyAccessBtn.textContent;
    buyAccessBtn.textContent = "Opening checkout...";
    try {
      const r = await fetchWithAuth(apiUrl("/api/billing/create-checkout-session"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uiBase: window.location.origin })
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data?.error || `HTTP ${r.status}`);
      if (data?.url) window.location.href = data.url;
    } catch (e) {
      alert(e?.message || String(e));
    } finally {
      buyAccessBtn.disabled = false;
      buyAccessBtn.textContent = original;
    }
  });

  async function init() {
    window.addEventListener("pointerdown", onGlobalPointerResumeLessonAudio, { capture: true });
    showView("catalog");
    populateLessonCharacterSettingsSelect();
    try {
      await ensureLessonBackgroundLibrary();
      renderLessonBgPickOptions();
    } catch (_) {
      /* ignore */
    }
    syncLessonSettingsControlsFromPrefs();
    applyLessonPuppetLayoutFromPrefs();
    bindLessonPuppetDrag();
    await refreshEntitlement();
    await loadCatalog();
  }

  window.refreshToonEntitlements = async function refreshToonEntitlements() {
    await refreshEntitlement();
    renderCatalog();
  };

  void init();
})();
