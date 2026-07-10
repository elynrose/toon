
    (function hydrateStoryApiBaseFromStorage() {
      const KEY = "toonStoryApiBase";
      const el = document.getElementById("storyApiBase");
      if (!el) return;
      try {
        const s = localStorage.getItem(KEY);
        if (s) el.value = s;
      } catch (_) {}
    })();

    const FRAME = {
      IDLE: "idle",
      TALK_SMALL: "talk_small",
      TALK_MEDIUM: "talk_medium",
      TALK_WIDE: "talk_wide",
      BLINK: "blink"
    };

    const DIRECTION = {
      LEFT: "left",
      CENTER: "center",
      RIGHT: "right"
    };

    // Walking is currently disabled. Keep this empty placeholder for future expansion only.
    const MOTION_LIBRARY = {
      milo: { walkLeft: [], walkRight: [] },
      pixel: { walkLeft: [], walkRight: [] },
      nori: { walkLeft: [], walkRight: [] },
      girl: { walkLeft: [], walkRight: [] },
      dog: { walkLeft: [], walkRight: [] },
      oldman: { walkLeft: [], walkRight: [] }
    };

    const micButton = document.getElementById("micButton");
    const buyAccessBtn = document.getElementById("buyAccessBtn");
    const openSettingsBtn = document.getElementById("openSettingsBtn");
    const statusTitle = document.getElementById("statusTitle");
    const statusText = document.getElementById("statusText");
    const meterFill = document.getElementById("meterFill");
    const characterRosterGrid = document.getElementById("characterRosterGrid");
    const backgroundCardGrid = document.getElementById("backgroundCardGrid");
    const recordingArea = document.getElementById("recordingArea");
    const scenePropsLayer = document.getElementById("scenePropsLayer");
    const generatePropPrompt = document.getElementById("generatePropPrompt");
    const generatePropBtn = document.getElementById("generatePropBtn");
    const propSelectedLabel = document.getElementById("propSelectedLabel");
    const propScaleSlider = document.getElementById("propScaleSlider");
    const propScaleReadout = document.getElementById("propScaleReadout");
    const deletePropBtn = document.getElementById("deletePropBtn");
    const propStatus = document.getElementById("propStatus");
    const propRosterGrid = document.getElementById("propRosterGrid");
    const propPhysicsToggle = document.getElementById("propPhysicsToggle");
    const propPhysicsEffect = document.getElementById("propPhysicsEffect");
    const propPhysicsSpeedSlider = document.getElementById("propPhysicsSpeedSlider");
    const propPhysicsSpeedReadout = document.getElementById("propPhysicsSpeedReadout");
    const propPhysicsStrengthLabel = document.getElementById("propPhysicsStrengthLabel");
    const propPhysicsBounceRow = document.getElementById("propPhysicsBounceRow");
    const propPhysicsGravitySlider = document.getElementById("propPhysicsGravitySlider");
    const propPhysicsGravityReadout = document.getElementById("propPhysicsGravityReadout");
    const propPhysicsBounceSlider = document.getElementById("propPhysicsBounceSlider");
    const propPhysicsBounceReadout = document.getElementById("propPhysicsBounceReadout");
    const backgroundImageLayer = document.getElementById("backgroundImageLayer");
    const backgroundFileInput = document.getElementById("backgroundFileInput");
    const recordPointer = document.getElementById("recordPointer");
    const startRecordBtn = document.getElementById("startRecordBtn");
    const pauseRecordBtn = document.getElementById("pauseRecordBtn");
    const stopRecordBtn = document.getElementById("stopRecordBtn");
    const restartRecordBtn = document.getElementById("restartRecordBtn");
    const downloadRecordingLink = document.getElementById("downloadRecordingLink");
    const recordingStatus = document.getElementById("recordingStatus");
    const recordingModal = document.getElementById("recordingModal");
    const recordingModalVideo = document.getElementById("recordingModalVideo");
    const closeRecordingModalBtn = document.getElementById("closeRecordingModalBtn");
    const modalDownloadRecordingLink = document.getElementById("modalDownloadRecordingLink");
    const characterModal = document.getElementById("characterModal");
    const openCharacterModalBtn = document.getElementById("openCharacterModalBtn");
    const closeCharacterModalBtn = document.getElementById("closeCharacterModalBtn");
    const chatSubtitle = document.getElementById("chatSubtitle");
    const generateBackgroundPrompt = document.getElementById("generateBackgroundPrompt");
    const generateBackgroundBtn = document.getElementById("generateBackgroundBtn");
    const storyApiBaseInput = document.getElementById("storyApiBase");
    window.addEventListener("storage", e => {
      if (e.key === "toonStoryApiBase" && storyApiBaseInput && typeof e.newValue === "string" && e.newValue) {
        storyApiBaseInput.value = e.newValue;
      }
    });
    const backgroundStatus = document.getElementById("backgroundStatus");
    const backgroundOpacitySlider = document.getElementById("backgroundOpacitySlider");
    const backgroundZoomSlider = document.getElementById("backgroundZoomSlider");
    const backgroundKenToggle = document.getElementById("backgroundKenToggle");
    const characterGenerateNameInput = document.getElementById("characterGenerateName");
    const characterGeneratePromptInput = document.getElementById("characterGeneratePrompt");
    const generateCharacterBtn = document.getElementById("generateCharacterBtn");
    const characterGenerateStatus = document.getElementById("characterGenerateStatus");
    const characterGenerateModalStatus = document.getElementById("characterGenerateModalStatus");
    const characterScaleSlider = document.getElementById("characterScaleSlider");
    const scaleDownBtn = document.getElementById("scaleDownBtn");
    const scaleUpBtn = document.getElementById("scaleUpBtn");
    const scaleResetBtn = document.getElementById("scaleResetBtn");
    const scaleReadout = document.getElementById("scaleReadout");
    const scaleTargetLabel = document.getElementById("scaleTargetLabel");
    const characters = [...document.querySelectorAll(".character")];
    const STAGE_STATE_STORAGE_KEY = "toon.stageState.v1";
    const BACKGROUND_STATE_STORAGE_KEY = "toon.backgroundState.v1";
    const DEFAULT_BACKGROUND = {
      name: "Default background",
      url: "backgrounds/ChatGPT Image Apr 27, 2026, 04_04_54 PM.png"
    };
    const BLANK_BACKGROUND = {
      name: "Blank canvas",
      url: "",
      isBlank: true
    };
    let BACKGROUND_LIBRARY = [BLANK_BACKGROUND];

    let activeCharacter = document.querySelector(".character.active");
    let talkingCharacter = activeCharacter;
    /** While set, pointer hover cannot move lip-sync to a different character (chat TTS). */
    let chatExclusiveSpeaker = null;
    let characterRosterButtons = new Map();
    let isRestoringStageState = false;
    let audioContext;
    let analyser;
    let timeData;
    let micStream;
    let micSource = null;
    let micEnabled = false;
    let ttsRecorderDestination = null;
    let tutorTapSource = null;
    let tutorTapDestination = null;
    let lipSyncRunning = false;
    let animationFrame = null;
    let smoothedLevel = 0;
    let blinkTimers = [];
    let activeBlinking = false;
    /** Leftover from removed manual test UI; kept defined so strict engines never throw. */
    let manualTestMode = false;
    let lastPointerX = window.innerWidth / 2;
    let lastPointerY = window.innerHeight / 2;
    let mediaRecorder = null;
    let recordingStream = null;
    let recorderAudioStream = null;
    let recorderAudioContext = null;
    let recorderAudioSources = [];
    let recordedChunks = [];
    let recordingObjectUrl = null;
    let recorderCanvas = null;
    let recorderCanvasContext = null;
    let recorderVideo = null;
    let recorderDrawFrame = null;
    let recorderDrawFn = null;
    let restartRecordingAfterStop = false;
    let videosDirectoryHandle = null;
    let backgroundImages = [];
    let currentBackgroundImage = null;
    let backgroundZoom = 1;
    let backgroundKenBurns = false;
    let isRestoringBackgroundState = false;
    let backgroundCardButtons = new Map();

    const GALLERY_DELETE_ICON =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
    const scenePropById = new Map();
    const propRosterButtons = new Map();
    const propVelocities = new Map();
    const propPhysicsSaveTs = new Map();
    const propEffectTime = new Map();
    const propSpinAngle = new Map();
    let propPhysicsRaf = null;
    let propPhysicsLastStepSec = 0;

    const PROP_PHYS_EFFECT_IDS = new Set([
      "fall",
      "float",
      "fly",
      "orbit",
      "rock",
      "spin",
      "pulse",
      "swell",
      "zoom",
      "shake"
    ]);

    function normalizePropPhysicsEffect(raw) {
      const e = String(raw || "fall").trim().toLowerCase();
      return PROP_PHYS_EFFECT_IDS.has(e) ? e : "fall";
    }
    let selectedPropId = null;
    let activePropDrag = null;
    let subtitleText = "";
    let subtitleHideTimer = null;
    let proAccessActive = false;
    let entitlementsRefreshSeq = 0;
    let isStoryPlaybackActive = false;
    const BASE_LAYOUT_WIDTH = 1400;
    const BASE_LAYOUT_HEIGHT = 900;

    function getCharacterMotionState(character) {
      if (!character._motionState) {
        character._motionState = {
          facing: DIRECTION.CENTER,
          dragDirection: DIRECTION.CENTER,
          isWalking: false,
          walkCycleIndex: 0,
          scale: 1,
          zIndex: 5
        };
      }
      return character._motionState;
    }

    function getDirectionalSpriteSource(key, frame, facing) {
      return SPRITES[key][facing][frame];
    }

    function applyFrame(character, frame) {
      const key = character.dataset.key;
      const img = character.querySelector(".sprite");
      const state = getCharacterMotionState(character);

      character.dataset.currentFrame = frame;
      // Required for recorder canvas capture when frame URLs are served from API origin.
      if (img && img.crossOrigin !== "anonymous") img.crossOrigin = "anonymous";
      img.src = getDirectionalSpriteSource(key, frame, state.facing);
    }

    function saveStageState() {
      if (isRestoringStageState) return;

      const state = {
        activeKey: activeCharacter?.dataset.key || null,
        talkingKey: talkingCharacter?.dataset.key || null,
        characters: characters.map(character => {
          const motionState = getCharacterMotionState(character);
          return {
            key: character.dataset.key,
            onStage: character.classList.contains("on-stage"),
            left: character.offsetLeft,
            top: character.offsetTop,
            scale: motionState.scale,
            facing: motionState.facing
          };
        })
      };

      try {
        localStorage.setItem(STAGE_STATE_STORAGE_KEY, JSON.stringify(state));
      } catch (error) {
        console.warn("Stage state could not be saved.", error);
      }
    }

    function restoreStageState() {
      let savedState;

      try {
        savedState = JSON.parse(localStorage.getItem(STAGE_STATE_STORAGE_KEY) || "null");
      } catch (error) {
        console.warn("Stage state could not be restored.", error);
        return false;
      }

      if (!savedState || !Array.isArray(savedState.characters)) return false;

      isRestoringStageState = true;
      characters.forEach(character => {
        const savedCharacter = savedState.characters.find(item => item.key === character.dataset.key);
        if (!savedCharacter) {
          character.classList.remove("on-stage", "active", "dragging");
          return;
        }

        character.classList.toggle("on-stage", Boolean(savedCharacter.onStage));
        character.classList.remove("active", "dragging");

        if (Number.isFinite(savedCharacter.left)) character.style.left = `${savedCharacter.left}px`;
        if (Number.isFinite(savedCharacter.top)) character.style.top = `${savedCharacter.top}px`;
        if (Number.isFinite(savedCharacter.scale)) setCharacterScale(character, savedCharacter.scale);

        const validFacing = Object.values(DIRECTION).includes(savedCharacter.facing)
          ? savedCharacter.facing
          : DIRECTION.CENTER;
        getCharacterMotionState(character).facing = validFacing;
        applyFrame(character, FRAME.IDLE);
      });

      activeCharacter =
        characters.find(character => character.dataset.key === savedState.activeKey && character.classList.contains("on-stage")) ||
        getVisibleCharacters()[0] ||
        null;
      talkingCharacter =
        characters.find(character => character.dataset.key === savedState.talkingKey && character.classList.contains("on-stage")) ||
        activeCharacter;

      if (activeCharacter) activeCharacter.classList.add("active");
      isRestoringStageState = false;
      updateScaleControls();
      updateCharacterRosterButtons();
      return true;
    }

    /** Toggle with `?debug=facing` in the URL — paints anchor centers and logs every facing flip. */
    const DEBUG_FACING = new URLSearchParams(window.location.search).has("debug");

    function setFacing(character, facing) {
      const state = getCharacterMotionState(character);
      if (state.facing === facing) return;
      const prev = state.facing;
      state.facing = facing;
      applyFrame(character, character.dataset.currentFrame || FRAME.IDLE);
      saveStageState();
      if (DEBUG_FACING) {
        console.log(
          `[facing] ${character.dataset.key}: ${prev} -> ${facing}  src=${character.querySelector(".sprite")?.src || "(no img)"}`
        );
      }
    }

    /**
     * Prefer `.sprite` (painted figure, respects --sprite-w / --sprite-left). Cherry uses defaults so wrap≈img.
     */
    function getCharacterFacingAnchorRect(character) {
      const img = character.querySelector(".sprite");
      if (img) {
        const r = img.getBoundingClientRect();
        if (r.width >= 4 && r.height >= 4) return r;
      }
      const wrap = character.querySelector(".sprite-wrap");
      if (wrap) {
        const r = wrap.getBoundingClientRect();
        if (r.width >= 4 && r.height >= 4) return r;
      }
      return character.getBoundingClientRect();
    }

    /**
     * Pointer X vs anchor center ± symmetric neutral (viewport clientX + getBoundingClientRect).
     */
    function updateFacingFromPointer(character, pointerX) {
      if (!character.classList.contains("on-stage")) return;

      const rect = getCharacterFacingAnchorRect(character);
      if (rect.width < 4) return;

      const centerX = rect.left + rect.width / 2;
      const neutralZone = Math.min(42, rect.width * 0.18);

      let facing = DIRECTION.CENTER;
      if (pointerX < centerX - neutralZone) facing = DIRECTION.LEFT;
      else if (pointerX > centerX + neutralZone) facing = DIRECTION.RIGHT;

      setFacing(character, facing);
      if (DEBUG_FACING) drawFacingDebugOverlay(character, rect, centerX, neutralZone);
    }

    function drawFacingDebugOverlay(character, rect, centerX, neutralZone) {
      let layer = document.getElementById("__facingDebugLayer");
      if (!layer) {
        layer = document.createElement("div");
        layer.id = "__facingDebugLayer";
        Object.assign(layer.style, {
          position: "fixed", inset: "0", pointerEvents: "none", zIndex: "9999"
        });
        document.body.appendChild(layer);
      }
      let pin = layer.querySelector(`[data-pin="${character.dataset.key}"]`);
      if (!pin) {
        pin = document.createElement("div");
        pin.dataset.pin = character.dataset.key;
        pin.style.position = "absolute";
        pin.style.font = "10px/1.1 monospace";
        pin.style.color = "#fff";
        pin.style.textShadow = "0 0 4px #000, 0 0 4px #000";
        layer.appendChild(pin);
      }
      const state = getCharacterMotionState(character);
      pin.style.left = `${centerX}px`;
      pin.style.top = `${rect.top - 14}px`;
      pin.style.transform = "translateX(-50%)";
      pin.style.padding = "1px 4px";
      pin.style.background = "rgba(0,0,0,.55)";
      pin.style.borderRadius = "4px";
      pin.style.outline = `1px solid ${state.facing === DIRECTION.RIGHT ? "#22c55e" : state.facing === DIRECTION.LEFT ? "#ef4444" : "#facc15"}`;
      pin.textContent = `${character.dataset.key} ${state.facing} cx=${Math.round(centerX)} nz=±${Math.round(neutralZone)}`;
    }

    function updateAllFacingFromPointer(pointerX) {
      characters.forEach(character => updateFacingFromPointer(character, pointerX));
    }

    function faceCharacterToward(speakerEl, targetKey) {
      if (!speakerEl || !targetKey) return;
      const target = characters.find(
        c => c.dataset.key === targetKey && c.classList.contains("on-stage")
      );
      if (!target) return;
      const sr = getCharacterFacingAnchorRect(speakerEl);
      const tr = getCharacterFacingAnchorRect(target);
      const sc = sr.left + sr.width / 2;
      const tc = tr.left + tr.width / 2;
      const neutral = Math.max(20, sr.width * 0.14);
      if (tc > sc + neutral) setFacing(speakerEl, DIRECTION.RIGHT);
      else if (tc < sc - neutral) setFacing(speakerEl, DIRECTION.LEFT);
      else setFacing(speakerEl, DIRECTION.CENTER);
    }

    function updateRecordPointerPosition(x, y) {
      const scale = Math.max(0.01, Number(getComputedStyle(document.documentElement).getPropertyValue("--ui-scale")) || 1);
      const layoutX = x / scale;
      const layoutY = y / scale;
      recordPointer.style.transform = `translate(${Math.round(layoutX - 3)}px, ${Math.round(layoutY - 3)}px)`;
    }

    function setStageSubtitle(text, autoHideMs = 0) {
      subtitleText = String(text || "").trim();
      if (chatSubtitle) {
        chatSubtitle.textContent = subtitleText;
        chatSubtitle.classList.toggle("is-visible", Boolean(subtitleText));
      }
      if (subtitleHideTimer) {
        clearTimeout(subtitleHideTimer);
        subtitleHideTimer = null;
      }
      if (subtitleText && autoHideMs > 0) {
        subtitleHideTimer = setTimeout(() => {
          setStageSubtitle("");
        }, autoHideMs);
      }
    }

    let topCharacterZIndex = 20;

    function bringCharacterToFront(character) {
      if (!character) return;
      const state = getCharacterMotionState(character);
      state.zIndex = topCharacterZIndex++;
      character.style.zIndex = String(state.zIndex);
    }

    function moveActiveCharacterBy(dx, dy) {
      if (!activeCharacter) return;

      const stage = document.querySelector(".stage");
      const maxLeft = window.innerWidth - activeCharacter.offsetWidth;
      const maxTop = Math.max(window.innerHeight, stage.offsetHeight) - activeCharacter.offsetHeight;

      const nextLeft = Math.max(0, Math.min(maxLeft, activeCharacter.offsetLeft + dx));
      const nextTop = Math.max(78, Math.min(maxTop, activeCharacter.offsetTop + dy));

      activeCharacter.style.left = `${nextLeft}px`;
      activeCharacter.style.top = `${nextTop}px`;

      const state = getCharacterMotionState(activeCharacter);
      state.dragDirection = DIRECTION.CENTER;
      state.isWalking = false;

      if (dx < 0) setFacing(activeCharacter, DIRECTION.LEFT);
      else if (dx > 0) setFacing(activeCharacter, DIRECTION.RIGHT);
      else updateFacingFromPointer(activeCharacter, lastPointerX);
      saveStageState();
    }

    function clampCharacterScale(value) {
      return Math.max(0.5, Math.min(1.8, value));
    }

    function setCharacterScale(character, scale) {
      const state = getCharacterMotionState(character);
      state.scale = clampCharacterScale(scale);
      character.style.setProperty("--character-scale", state.scale.toFixed(3));
      saveStageState();
      return state.scale;
    }

    function updateScaleControls() {
      const hasActiveCharacter = Boolean(activeCharacter);
      characterScaleSlider.disabled = !hasActiveCharacter;
      scaleDownBtn.disabled = !hasActiveCharacter;
      scaleUpBtn.disabled = !hasActiveCharacter;
      scaleResetBtn.disabled = !hasActiveCharacter;

      if (!activeCharacter) {
        characterScaleSlider.value = "100";
        scaleReadout.textContent = "--";
        scaleTargetLabel.textContent = "Selected character: none";
        updateCharacterRosterButtons();
        return;
      }

      const state = getCharacterMotionState(activeCharacter);
      const percent = Math.round(state.scale * 100);
      characterScaleSlider.value = String(percent);
      scaleReadout.textContent = `${percent}%`;
      scaleTargetLabel.textContent = `Selected character: ${activeCharacter.dataset.name || "Character"}`;
      updateCharacterRosterButtons();
    }

    function nudgeActiveCharacterScale(delta) {
      if (!activeCharacter) return;
      const state = getCharacterMotionState(activeCharacter);
      setCharacterScale(activeCharacter, state.scale + delta);
      updateScaleControls();
    }

    function setActiveCharacter(character) {
      characters.forEach(c => c.classList.remove("active"));
      character.classList.add("active");
      character.classList.add("on-stage");
      activeCharacter = character;
      const name = character.dataset.name || "Character";
      statusTitle.textContent = `${name} is selected`;
      statusText.textContent = micStream
        ? "Hover over any character to make it lip-sync. Click a character to keep it selected for moving and scaling."
        : "Click a character to select it. Hover controls which character will lip-sync after the mic starts.";
      updateScaleControls();
      saveStageState();
    }

    function setTalkingCharacter(character) {
      if (chatExclusiveSpeaker && character && character !== chatExclusiveSpeaker) return;
      talkingCharacter = character;
      const name = character?.dataset?.name || "Narration";
      statusTitle.textContent = micStream ? `${name} is talking` : `${activeCharacter?.dataset.name || "No character"} is selected`;
      statusText.textContent = micStream
        ? "The character under the pointer lip-syncs. Click a character to keep it selected for moving and scaling."
        : "Click a character to select it. Hover controls which character will lip-sync after the mic starts.";
      saveStageState();
    }

    function setChatExclusiveSpeaker(el) {
      chatExclusiveSpeaker = el || null;
    }

    function userPointerSetTalkingCharacter(character) {
      if (chatExclusiveSpeaker && character !== chatExclusiveSpeaker) return;
      setTalkingCharacter(character);
    }

    function getVisibleCharacters() {
      return characters.filter(character => character.classList.contains("on-stage"));
    }

    function getCharacterTriggerKey(character) {
      return (character.dataset.name || "").trim().charAt(0).toLowerCase();
    }

    function selectCharacterByTriggerKey(key) {
      const normalizedKey = key.toLowerCase();
      const matchingCharacter = getVisibleCharacters().find(character => {
        return getCharacterTriggerKey(character) === normalizedKey;
      });

      if (!matchingCharacter) return false;

      setActiveCharacter(matchingCharacter);
      setTalkingCharacter(matchingCharacter);
      return true;
    }

    function centerCharacterInRecordingArea(character) {
      if (!character) return;
      const rect = getRecordingAreaInnerRect();
      const x = rect.left + rect.width / 2 - character.offsetWidth / 2;
      const y = rect.top + rect.height / 2 - character.offsetHeight / 2;

      character.style.left = `${Math.round(x)}px`;
      character.style.top = `${Math.round(y)}px`;
      saveStageState();
    }

    function updateCharacterRosterButtons() {
      characterRosterButtons.forEach((button, character) => {
        button.classList.toggle("is-on-stage", character.classList.contains("on-stage"));
        button.classList.toggle("is-active", character === activeCharacter);
        button.setAttribute(
          "aria-pressed",
          character.classList.contains("on-stage") ? "true" : "false"
        );
      });
    }

    function setCharacterOnStage(character, shouldShow) {
      character.classList.toggle("on-stage", shouldShow);

      if (shouldShow) {
        setActiveCharacter(character);
        setTalkingCharacter(character);
        centerCharacterInRecordingArea(character);
      } else {
        if (chatExclusiveSpeaker === character) {
          chatExclusiveSpeaker = null;
        }
        character.classList.remove("active", "dragging");
        applyFrame(character, FRAME.IDLE);

        if (activeCharacter === character) {
          activeCharacter = getVisibleCharacters()[0] || null;
          if (activeCharacter) setActiveCharacter(activeCharacter);
        }

        if (talkingCharacter === character) {
          talkingCharacter = activeCharacter || getVisibleCharacters()[0] || null;
        }

        if (!activeCharacter) {
          statusTitle.textContent = "No character selected";
          statusText.textContent = "Pick a character from the Characters tab on the right, or tap one on stage.";
          updateScaleControls();
        }
      }

      updateCharacterRosterButtons();
      saveStageState();
    }

    function toggleCharacterOnStage(character) {
      setCharacterOnStage(character, !character.classList.contains("on-stage"));
    }

    function getLipSyncSpeaker() {
      return chatExclusiveSpeaker || talkingCharacter;
    }

    function showIdleForInactiveCharacters() {
      const speaker = getLipSyncSpeaker();
      characters.forEach(character => {
        if (character !== speaker) applyFrame(character, FRAME.IDLE);
      });
    }

    function updateTalkingFrame(level) {
      const speaker = getLipSyncSpeaker();
      if (!speaker) return;
      if (activeBlinking) return;

      let frame = FRAME.IDLE;
      if (level > 0.08 && level <= 0.22) frame = FRAME.TALK_SMALL;
      else if (level > 0.22 && level <= 0.46) frame = FRAME.TALK_MEDIUM;
      else if (level > 0.46) frame = FRAME.TALK_WIDE;

      applyFrame(speaker, frame);
    }

    function scheduleBlink(character) {
      const delay = 1800 + Math.random() * 2800;
      const timer = setTimeout(() => {
        const speaker = getLipSyncSpeaker();
        const isActive = character === speaker;
        if (isActive) activeBlinking = true;
        applyFrame(character, FRAME.BLINK);

        setTimeout(() => {
          if (isActive) activeBlinking = false;
          applyFrame(character, FRAME.IDLE);
          scheduleBlink(character);
        }, 145);
      }, delay);

      blinkTimers.push(timer);
    }

    async function obtainMicStream() {
      if (micStream) return micStream;
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      return micStream;
    }

    async function startMic() {
      try {
        micButton.disabled = true;
        statusTitle.textContent = "Requesting microphone…";
        statusText.textContent = "Allow microphone access in your browser prompt.";

        await obtainMicStream();

        if (!audioContext) {
          audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (!analyser || !timeData) {
          analyser = audioContext.createAnalyser();
          analyser.fftSize = 1024;
          analyser.smoothingTimeConstant = 0.72;
          timeData = new Uint8Array(analyser.fftSize);
        }
        if (micSource) {
          try {
            micSource.disconnect();
          } catch (_) {
            /* ignore */
          }
        }
        micSource = audioContext.createMediaStreamSource(micStream);
        micSource.connect(analyser);

        micEnabled = true;
        micButton.disabled = false;
        micButton.textContent = "Mic on";
        statusTitle.textContent = talkingCharacter
          ? `${talkingCharacter.dataset.name} is talking`
          : "No character selected";
        statusText.textContent = "Move your mouse over a character so their mouth moves with your voice. Click a character to pick them for moving.";

        startLipSyncLoop();
      } catch (error) {
        micEnabled = false;
        micButton.disabled = false;
        micButton.textContent = "Start mic";
        statusTitle.textContent = "Microphone could not start";
        statusText.textContent = error.message || "Check browser permissions and try again.";
      }
    }

    function stopMic() {
      micEnabled = false;
      if (micSource) {
        try {
          micSource.disconnect();
        } catch (_) {
          /* ignore */
        }
      }
      micSource = null;
      if (micStream) {
        micStream.getTracks().forEach(track => track.stop());
      }
      micStream = null;
      micButton.disabled = false;
      micButton.textContent = "Start mic";
      statusTitle.textContent = `${activeCharacter?.dataset.name || "No character"} is selected`;
      statusText.textContent = "Mic is off. Tap Start mic to make characters talk with your voice.";
      meterFill.style.width = "0%";
    }

    async function toggleMic() {
      if (micEnabled) {
        stopMic();
        return;
      }
      await startMic();
    }

    function getVoiceLevel() {
      if (!analyser || !timeData) return 0;
      analyser.getByteTimeDomainData(timeData);

      let sumSquares = 0;
      for (let i = 0; i < timeData.length; i++) {
        const centered = (timeData[i] - 128) / 128;
        sumSquares += centered * centered;
      }

      const rms = Math.sqrt(sumSquares / timeData.length);
      const gated = Math.max(0, rms - 0.018);
      return Math.min(1, gated * 8.5);
    }

    function animateLipSync() {
      if (!lipSyncRunning) return;

      const rawLevel = getVoiceLevel();
      smoothedLevel = smoothedLevel * 0.68 + rawLevel * 0.32;

      showIdleForInactiveCharacters();
      updateTalkingFrame(smoothedLevel);
      meterFill.style.width = `${Math.round(smoothedLevel * 100)}%`;

      animationFrame = requestAnimationFrame(animateLipSync);
    }

    function setStoryPlaybackActive(active) {
      isStoryPlaybackActive = !!active;
      if (isStoryPlaybackActive) {
        characters.forEach(character => {
          character.classList.remove("dragging");
          const state = getCharacterMotionState(character);
          state.isWalking = false;
          state.dragDirection = DIRECTION.CENTER;
        });
      }
      saveStageState();
    }

    function updateUniformUiScale() {
      const widthRatio = Math.max(0.1, (window.innerWidth - 20) / BASE_LAYOUT_WIDTH);
      const heightRatio = Math.max(0.1, (window.innerHeight - 20) / BASE_LAYOUT_HEIGHT);
      const nextScale = Math.max(0.62, Math.min(1, Math.min(widthRatio, heightRatio)));
      document.documentElement.style.setProperty("--ui-scale", nextScale.toFixed(3));
    }

    function ensureAnalyserOnly() {
      if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (!analyser) {
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.72;
        timeData = new Uint8Array(analyser.fftSize);
      }
      if (!ttsRecorderDestination) {
        ttsRecorderDestination = audioContext.createMediaStreamDestination();
      }
    }

    function releaseTutorRecorderTap() {
      try {
        if (tutorTapSource) tutorTapSource.disconnect();
      } catch (_) {
        /* ignore */
      }
      tutorTapSource = null;
      tutorTapDestination = null;
    }

    /**
     * Tutor push-to-talk must NOT use MediaRecorder on the raw mic MediaStream while the
     * canvas area recorder is running — both paths consume the mic and some browsers break one
     * or the other. Record a parallel tap from the same tracks via Web Audio instead.
     */
    function createTutorRecorderStream() {
      if (!micStream) return null;
      releaseTutorRecorderTap();
      ensureAnalyserOnly();
      tutorTapDestination = audioContext.createMediaStreamDestination();
      tutorTapSource = audioContext.createMediaStreamSource(micStream);
      tutorTapSource.connect(tutorTapDestination);
      return {
        stream: tutorTapDestination.stream,
        release: releaseTutorRecorderTap
      };
    }

    function startLipSyncLoop() {
      if (lipSyncRunning) return;
      lipSyncRunning = true;
      animateLipSync();
    }

    function stopLipSyncLoop() {
      lipSyncRunning = false;
      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }
    }

    async function playTtsBuffer(arrayBuffer) {
      ensureAnalyserOnly();
      if (audioContext.state === "suspended") await audioContext.resume();
      if (micSource) {
        try {
          micSource.disconnect();
        } catch (_) {
          /* ignore */
        }
      }

      const copy = arrayBuffer.slice(0);
      const audioBuffer = await audioContext.decodeAudioData(copy);

      return new Promise((resolve, reject) => {
        const src = audioContext.createBufferSource();
        src.buffer = audioBuffer;
        src.connect(analyser);
        src.connect(audioContext.destination);
        if (ttsRecorderDestination) src.connect(ttsRecorderDestination);
        src.onended = () => {
          try {
            src.disconnect();
          } catch (_) {
            /* ignore */
          }
          if (micStream && micSource) {
            try {
              micSource.connect(analyser);
            } catch (_) {
              /* ignore */
            }
          }
          resolve();
        };
        try {
          src.start(0);
        } catch (e) {
          reject(e);
        }
      });
    }

    window.addEventListener("pointermove", event => {
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      updateRecordPointerPosition(lastPointerX, lastPointerY);
      if (isStoryPlaybackActive) return;
      updateAllFacingFromPointer(lastPointerX);
    });

    window.addEventListener("resize", () => {
      updateUniformUiScale();
      updateAllFacingFromPointer(lastPointerX);
    });

    window.addEventListener("keydown", event => {
      const tagName = document.activeElement?.tagName?.toLowerCase();
      const isTyping =
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        document.activeElement?.isContentEditable;

      if (isTyping) return;

      const step = event.shiftKey ? 10 : 3;
      let handled = true;

      if (event.key === "ArrowLeft") moveActiveCharacterBy(-step, 0);
      else if (event.key === "ArrowRight") moveActiveCharacterBy(step, 0);
      else if (event.key === "ArrowUp") moveActiveCharacterBy(0, -step);
      else if (event.key === "ArrowDown") moveActiveCharacterBy(0, step);
      else if (event.key.length === 1) handled = selectCharacterByTriggerKey(event.key);
      else handled = false;

      if (handled) event.preventDefault();
    });

    micButton.addEventListener("click", toggleMic);
    openSettingsBtn?.addEventListener("click", () => {
      window.open("settings.html", "_blank", "noopener");
    });
    buyAccessBtn?.addEventListener("click", async () => {
      buyAccessBtn.disabled = true;
      const original = buyAccessBtn.textContent;
      buyAccessBtn.textContent = "Opening checkout…";
      try {
        const response = await fetchWithAuth(getStoryApiUrl("/api/billing/create-checkout-session"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uiBase: window.location.origin })
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
        if (payload.alreadyActive) {
          if (typeof window.refreshToonEntitlements === "function") {
            await window.refreshToonEntitlements();
          } else {
            const r = await refreshEntitlements();
            if (!r?.skipped) applyCharacterLimitForTier();
          }
          return;
        }
        if (!payload.checkoutUrl) throw new Error("Missing checkout URL.");
        window.location.href = payload.checkoutUrl;
      } catch (error) {
        alert(`Checkout failed: ${error.message || error}`);
      } finally {
        buyAccessBtn.disabled = false;
        buyAccessBtn.textContent = original;
      }
    });

    function updateRecordingAreaCursor(event) {
      const rect = recordingArea.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;

      document.body.classList.toggle("hide-recording-area-pointer", inside);
    }

    window.addEventListener("pointermove", updateRecordingAreaCursor);
    window.addEventListener("pointerleave", () => {
      document.body.classList.remove("hide-recording-area-pointer");
    });

    function readFileAsDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener("load", () => resolve(reader.result));
        reader.addEventListener("error", () => reject(reader.error));
        reader.readAsDataURL(file);
      });
    }

    function getStoryApiRoot() {
      if (window.QanvazStoryApi?.resolveStoryApiRoot) {
        return window.QanvazStoryApi.resolveStoryApiRoot();
      }
      let raw = (storyApiBaseInput?.value || "http://localhost:3847").trim();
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

    function getStoryApiUrl(path) {
      const root = getStoryApiRoot().replace(/\/+$/, "");
      const rel = String(path || "").replace(/^\/+/, "");
      return new URL(rel, `${root}/`).href;
    }

    async function getFirebaseAuthToken() {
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
      const token = await getFirebaseAuthToken();
      const headers = new Headers(options.headers || {});
      if (token) headers.set("Authorization", `Bearer ${token}`);
      return fetch(url, { ...options, headers });
    }

    function entitlementPayloadActive(payload) {
      if (!payload || typeof payload !== "object") return false;
      const a = payload.active;
      return a === true || a === 1 || String(a).toLowerCase() === "true";
    }

    function applyFeatureLockUi(active) {
      proAccessActive = Boolean(active);
      if (buyAccessBtn) {
        buyAccessBtn.hidden = proAccessActive;
        buyAccessBtn.style.display = proAccessActive ? "none" : "";
      }
      const storyStartBtn = document.getElementById("storyStartBtn");
      const storyHelp = document.getElementById("storyHelp");
      if (!proAccessActive) {
        generateBackgroundBtn.disabled = true;
        generatePropBtn.disabled = true;
        if (storyStartBtn) storyStartBtn.disabled = true;
        if (storyHelp) {
          storyHelp.textContent =
            "Pro unlocks AI stories, new backgrounds, and props. Ask a grown-up about Pro!";
        }
        return;
      }
      generateBackgroundBtn.disabled = false;
      generatePropBtn.disabled = false;
      if (storyStartBtn) storyStartBtn.disabled = false;
      if (storyHelp) {
        storyHelp.textContent =
          "Type your story idea below, then tap Play story. Characters take turns talking!";
      }
    }

    function applyCharacterLimitForTier() {
      characters.forEach(character => {
        const btn = characterRosterButtons.get(character);
        if (btn) {
          btn.disabled = false;
          btn.title = `Press ${getCharacterTriggerKey(character).toUpperCase()} to select.`;
        }
      });
    }

    /** Skips until Firebase token exists; ignores stale async responses via entitlementsRefreshSeq. */
    async function refreshEntitlements() {
      const token = await getFirebaseAuthToken();
      if (!token) return { skipped: true };
      const seq = ++entitlementsRefreshSeq;
      try {
        const response = await fetchWithAuth(getStoryApiUrl("/api/entitlements/me"));
        const payload = await response.json();
        if (seq !== entitlementsRefreshSeq) return { skipped: true };
        if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
        applyFeatureLockUi(entitlementPayloadActive(payload));
        return { skipped: false };
      } catch (_) {
        if (seq !== entitlementsRefreshSeq) return { skipped: true };
        applyFeatureLockUi(false);
        return { skipped: false };
      }
    }

    const PROP_BASE_WIDTH_PCT = 28;
    const PROP_PHYS_GRAVITY = 2.45;
    const PROP_FLOOR_Y = 0.986;
    const PROP_WALL_INSET = 0.04;
    const PROP_VY_SLEEP = 0.09;

    const propLayoutSaveTimers = new Map();

    function schedulePersistPropLayout(propId) {
      if (!propId) return;
      const prev = propLayoutSaveTimers.get(propId);
      if (prev) clearTimeout(prev);
      const t = setTimeout(() => {
        propLayoutSaveTimers.delete(propId);
        persistPropLayout(propId);
      }, 220);
      propLayoutSaveTimers.set(propId, t);
    }

    async function persistPropLayout(propId) {
      const el = scenePropById.get(propId);
      if (!el) return;
      const { anchorX, anchorY } = getPersistAnchorForProp(el);
      const scale = Number(el.dataset.propScale || 1);
      const zIndex = Number(el.style.zIndex || 12);
      const physicsEnabled = el.dataset.physicsEnabled === "1";
      const physicsGravity = Number(el.dataset.physicsGravity || 1);
      const physicsBounce = Number(el.dataset.physicsBounce || 0.35);
      const physicsAirDrag = Number(el.dataset.physicsAirDrag || 0.992);
      const physicsEffect = normalizePropPhysicsEffect(el.dataset.physicsEffect);
      const physicsMotionSpeed = Number(el.dataset.physicsMotionSpeed || 1);
      const visible = el.dataset.propVisible !== "0";
      try {
        const response = await fetch(getStoryApiUrl(`/api/props/${encodeURIComponent(propId)}`), {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            anchorX,
            anchorY,
            scale,
            zIndex,
            physicsEnabled,
            physicsGravity,
            physicsBounce,
            physicsAirDrag,
            physicsEffect,
            physicsMotionSpeed,
            visible
          })
        });
        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(err.error || response.status);
        }
      } catch (e) {
        console.warn("Prop layout save failed:", e);
      }
    }

    function getPropAnchorFromElement(el) {
      const inner = getRecordingAreaInnerRect();
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const bottom = r.bottom;
      const anchorX = (cx - inner.left) / inner.width;
      const anchorY = (bottom - inner.top) / inner.height;
      return {
        anchorX: Math.max(0, Math.min(1, anchorX)),
        anchorY: Math.max(0, Math.min(1, anchorY))
      };
    }

    function setPropVisualCenterOnStage(propId) {
      const el = scenePropById.get(propId);
      if (!el) return false;
      const inner = getRecordingAreaInnerRect();
      const r = el.getBoundingClientRect();
      if (!inner.width || !inner.height || !r.width || !r.height) return false;
      const anchorX = 0.5;
      const anchorY = (inner.height / 2 + r.height / 2) / inner.height;
      el.style.left = `${anchorX * 100}%`;
      el.style.top = `${Math.max(0, Math.min(1, anchorY)) * 100}%`;
      snapshotRestAnchorFromLayout(el);
      schedulePersistPropLayout(propId);
      return true;
    }

    async function centerPropVisualOnStageWhenReady(propId) {
      const el = scenePropById.get(propId);
      const img = el?.querySelector("img");
      if (!el || !img) return;
      if (!img.complete) {
        await new Promise(resolve => {
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", resolve, { once: true });
        });
      }
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      setPropVisualCenterOnStage(propId);
    }

    function getPersistAnchorForProp(el) {
      const eff = normalizePropPhysicsEffect(el.dataset.physicsEffect);
      if (
        eff === "rock" ||
        eff === "spin" ||
        eff === "pulse" ||
        eff === "swell" ||
        eff === "zoom" ||
        eff === "shake"
      ) {
        const rx = Number(el.dataset.restAnchorX);
        const ry = Number(el.dataset.restAnchorY);
        if (Number.isFinite(rx) && Number.isFinite(ry)) {
          return { anchorX: rx, anchorY: ry };
        }
      }
      return getPropAnchorFromElement(el);
    }

    function applyPropMotionTransform(el, txPx, tyPx, rotDeg, scaleMul) {
      const s = Math.max(0.22, Math.min(3.6, scaleMul));
      el.style.transform = `translate(-50%, -100%) translate(${txPx}px, ${tyPx}px) rotate(${rotDeg}deg) scale(${s})`;
    }

    function applyPropTransform(el, prop) {
      const scale = Math.max(0.15, Math.min(4, Number(prop.scale) || 1));
      const rawAnchorX = Number(prop.anchorX);
      const rawAnchorY = Number(prop.anchorY);
      const ax = Number.isFinite(rawAnchorX) ? Math.max(0, Math.min(1, rawAnchorX)) : 0.5;
      const ay = Number.isFinite(rawAnchorY) ? Math.max(0, Math.min(1, rawAnchorY)) : 0.5;
      const widthPct = Math.min(92, PROP_BASE_WIDTH_PCT * scale);
      el.style.width = `${widthPct}%`;
      el.style.left = `${ax * 100}%`;
      el.style.top = `${ay * 100}%`;
      el.style.zIndex = String(Number(prop.zIndex) || 12);
      el.dataset.propScale = String(scale);
      applyPropMotionTransform(el, 0, 0, 0, 1);
    }

    function snapshotRestAnchorFromLayout(el) {
      const ax = parseFloat(el.style.left) / 100;
      const ay = parseFloat(el.style.top) / 100;
      el.dataset.restAnchorX = String(Number.isFinite(ax) ? Math.max(0, Math.min(1, ax)) : 0.5);
      el.dataset.restAnchorY = String(Number.isFinite(ay) ? Math.max(0, Math.min(1, ay)) : 0.5);
    }

    function applyPhysicsDataset(el, prop) {
      const enabled = Boolean(prop.physicsEnabled);
      const gravity = Math.max(0.2, Math.min(2.5, Number(prop.physicsGravity ?? 1)));
      const bounce = Math.max(0, Math.min(0.95, Number(prop.physicsBounce ?? 0.35)));
      const airDrag = Math.max(0.9, Math.min(1, Number(prop.physicsAirDrag ?? 0.992)));
      const effect = normalizePropPhysicsEffect(prop.physicsEffect);
      const motionSpeed = Math.max(0.2, Math.min(2.5, Number(prop.physicsMotionSpeed ?? 1)));
      el.dataset.physicsEnabled = enabled ? "1" : "0";
      el.dataset.physicsGravity = String(gravity);
      el.dataset.physicsBounce = String(bounce);
      el.dataset.physicsAirDrag = String(airDrag);
      el.dataset.physicsEffect = effect;
      el.dataset.physicsMotionSpeed = String(motionSpeed);
      el.classList.toggle("has-physics", enabled);
    }

    function applyPropVisibility(el, prop) {
      const vis = prop.visible !== false;
      el.dataset.propVisible = vis ? "1" : "0";
      el.classList.toggle("on-stage", vis);
    }

    function updatePropRosterButtons() {
      propRosterButtons.forEach((btn, id) => {
        const node = scenePropById.get(id);
        if (!node) return;
        const on = node.classList.contains("on-stage");
        btn.classList.toggle("is-on-stage", on);
        btn.classList.toggle("is-active", id === selectedPropId);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }

    function setPropOnStage(propId, shouldShow) {
      const el = scenePropById.get(propId);
      if (!el) return;
      const wasOnStage = el.classList.contains("on-stage");
      const show = Boolean(shouldShow);
      el.dataset.propVisible = show ? "1" : "0";
      el.classList.toggle("on-stage", show);
      if (show && !wasOnStage) setPropVisualCenterOnStage(propId);
      updatePropRosterButtons();
      schedulePersistPropLayout(propId);
      if (show) {
        selectSceneProp(propId);
        el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      } else if (selectedPropId === propId) {
        const next =
          [...scenePropById.entries()].find(
            ([pid, node]) => pid !== propId && node.classList.contains("on-stage")
          )?.[0] || null;
        selectSceneProp(next);
      }
      if (
        ![...scenePropById.values()].some(
          n => n.dataset.physicsEnabled === "1" && n.classList.contains("on-stage")
        )
      ) {
        stopPropPhysicsLoop();
      } else {
        ensurePropPhysicsLoop();
      }
    }

    function togglePropOnStage(propId) {
      const el = scenePropById.get(propId);
      if (!el) return;
      setPropOnStage(propId, !el.classList.contains("on-stage"));
    }

    function syncPropPhysicsControlsFromElement(el) {
      if (!propPhysicsToggle) return;
      const has = Boolean(el);
      if (!has) {
        propPhysicsToggle.disabled = true;
        propPhysicsToggle.checked = false;
        if (propPhysicsEffect) propPhysicsEffect.disabled = true;
        if (propPhysicsSpeedSlider) propPhysicsSpeedSlider.disabled = true;
        propPhysicsGravitySlider.disabled = true;
        propPhysicsBounceSlider.disabled = true;
        return;
      }
      propPhysicsToggle.disabled = false;
      propPhysicsToggle.checked = el.dataset.physicsEnabled === "1";
      const eff = normalizePropPhysicsEffect(el.dataset.physicsEffect);
      if (propPhysicsEffect) propPhysicsEffect.value = eff;
      const sp = Number(el.dataset.physicsMotionSpeed || 1);
      if (propPhysicsSpeedSlider) propPhysicsSpeedSlider.value = String(Math.round(sp * 100));
      if (propPhysicsSpeedReadout) propPhysicsSpeedReadout.textContent = `${Math.round(sp * 100)}%`;
      const g = Number(el.dataset.physicsGravity || 1);
      const b = Number(el.dataset.physicsBounce || 0.35);
      propPhysicsGravitySlider.value = String(Math.round(g * 100));
      propPhysicsBounceSlider.value = String(Math.round(b * 100));
      propPhysicsGravityReadout.textContent = `${Math.round(g * 100)}%`;
      propPhysicsBounceReadout.textContent = `${Math.round(b * 100)}%`;
      const physOn = propPhysicsToggle.checked;
      if (propPhysicsStrengthLabel) {
        propPhysicsStrengthLabel.textContent = eff === "fall" ? "Gravity strength" : "Motion strength";
      }
      if (propPhysicsBounceRow) {
        propPhysicsBounceRow.style.display = physOn && eff === "fall" ? "" : "none";
      }
      if (propPhysicsEffect) propPhysicsEffect.disabled = !physOn;
      if (propPhysicsSpeedSlider) propPhysicsSpeedSlider.disabled = !physOn;
      propPhysicsGravitySlider.disabled = !physOn;
      propPhysicsBounceSlider.disabled = !physOn || eff !== "fall";
    }

    function getOrCreatePropVelocity(propId) {
      if (!propVelocities.has(propId)) {
        propVelocities.set(propId, { vx: 0, vy: 0 });
      }
      return propVelocities.get(propId);
    }

    function stopPropPhysicsLoop() {
      if (propPhysicsRaf) {
        cancelAnimationFrame(propPhysicsRaf);
        propPhysicsRaf = null;
      }
      propPhysicsLastStepSec = 0;
    }

    function ensurePropPhysicsLoop() {
      if (propPhysicsRaf) return;
      propPhysicsLastStepSec = performance.now() / 1000;

      function clampMotionAnchor(ax, ay) {
        const pad = PROP_WALL_INSET;
        return {
          ax: Math.max(pad, Math.min(1 - pad, ax)),
          ay: Math.max(0, Math.min(PROP_FLOOR_Y, ay))
        };
      }

      function step() {
        const now = performance.now() / 1000;
        let dt = now - propPhysicsLastStepSec;
        propPhysicsLastStepSec = now;
        if (dt > 0.05) dt = 0.05;
        if (dt <= 0) dt = 1 / 60;

        let anyPhysics = false;
        scenePropById.forEach((el, id) => {
          if (el.dataset.physicsEnabled !== "1") return;
          if (!el.classList.contains("on-stage")) return;
          anyPhysics = true;
          if (el.dataset.propDragging === "1") return;
          if (isStoryPlaybackActive) return;

          const effect = normalizePropPhysicsEffect(el.dataset.physicsEffect);
          const sp = Math.max(0.2, Math.min(2.5, Number(el.dataset.physicsMotionSpeed || 1)));
          const str = Math.max(0.2, Math.min(2.5, Number(el.dataset.physicsGravity || 1)));

          if (effect === "fall") {
            const vel = getOrCreatePropVelocity(id);
            const bounce = Number(el.dataset.physicsBounce || 0.35);
            const airDrag = Number(el.dataset.physicsAirDrag || 0.992);
            const dragPerFrame = Math.pow(airDrag, dt * 60);

            vel.vy += PROP_PHYS_GRAVITY * str * dt;
            vel.vx *= dragPerFrame;
            vel.vy *= dragPerFrame;

            let ax = parseFloat(el.style.left) / 100 || 0;
            let ay = parseFloat(el.style.top) / 100 || 0;
            ax += vel.vx * dt;
            ay += vel.vy * dt;

            const minX = PROP_WALL_INSET;
            const maxX = 1 - PROP_WALL_INSET;
            if (ax <= minX) {
              ax = minX;
              vel.vx *= -bounce;
            } else if (ax >= maxX) {
              ax = maxX;
              vel.vx *= -bounce;
            }

            const floorY = PROP_FLOOR_Y;
            if (ay >= floorY) {
              ay = floorY;
              if (vel.vy > 0) {
                vel.vy = -vel.vy * bounce;
                if (Math.abs(vel.vy) < PROP_VY_SLEEP) vel.vy = 0;
              }
              vel.vx *= 0.92;
            }

            ay = Math.max(0, Math.min(floorY, ay));
            ax = Math.max(minX, Math.min(maxX, ax));

            el.style.left = `${ax * 100}%`;
            el.style.top = `${ay * 100}%`;
            snapshotRestAnchorFromLayout(el);
            applyPropMotionTransform(el, 0, 0, 0, 1);
          } else {
            let t = (propEffectTime.get(id) || 0) + dt;
            propEffectTime.set(id, t);

            const rx = Number(el.dataset.restAnchorX);
            const ry = Number(el.dataset.restAnchorY);
            const hasRest = Number.isFinite(rx) && Number.isFinite(ry);
            let rax = hasRest ? rx : parseFloat(el.style.left) / 100 || 0.35;
            let ray = hasRest ? ry : parseFloat(el.style.top) / 100 || 0.72;
            if (!hasRest) snapshotRestAnchorFromLayout(el);

            if (effect === "float") {
              const ay = ray + Math.sin(t * 1.35 * sp) * 0.038 * str;
              const c = clampMotionAnchor(rax, ay);
              el.style.left = `${c.ax * 100}%`;
              el.style.top = `${c.ay * 100}%`;
              applyPropMotionTransform(el, 0, 0, 0, 1);
            } else if (effect === "fly") {
              const ax = rax + Math.sin(t * 0.62 * sp) * 0.062 * str;
              const ay = ray + Math.cos(t * 0.48 * sp) * 0.085 * str;
              const c = clampMotionAnchor(ax, ay);
              el.style.left = `${c.ax * 100}%`;
              el.style.top = `${c.ay * 100}%`;
              applyPropMotionTransform(el, 0, 0, 0, 1);
            } else if (effect === "orbit") {
              const k = 0.065 * str;
              const ax = rax + Math.cos(t * 0.95 * sp) * k;
              const ay = ray + Math.sin(t * 0.95 * sp) * k * 0.78;
              const c = clampMotionAnchor(ax, ay);
              el.style.left = `${c.ax * 100}%`;
              el.style.top = `${c.ay * 100}%`;
              applyPropMotionTransform(el, 0, 0, 0, 1);
            } else if (effect === "rock") {
              el.style.left = `${rax * 100}%`;
              el.style.top = `${ray * 100}%`;
              const rot = Math.sin(t * 1.75 * sp) * 20 * str;
              applyPropMotionTransform(el, 0, 0, rot, 1);
            } else if (effect === "spin") {
              el.style.left = `${rax * 100}%`;
              el.style.top = `${ray * 100}%`;
              let ang = propSpinAngle.get(id) || 0;
              ang += dt * sp * 220 * str;
              propSpinAngle.set(id, ang);
              applyPropMotionTransform(el, 0, 0, ang, 1);
            } else if (effect === "pulse") {
              el.style.left = `${rax * 100}%`;
              el.style.top = `${ray * 100}%`;
              const sc = 1 + Math.sin(t * 2.5 * sp) * 0.14 * str;
              applyPropMotionTransform(el, 0, 0, 0, sc);
            } else if (effect === "swell") {
              el.style.left = `${rax * 100}%`;
              el.style.top = `${ray * 100}%`;
              const sc = 1 + Math.sin(t * 0.55 * sp) * 0.12 * str;
              applyPropMotionTransform(el, 0, 0, 0, sc);
            } else if (effect === "zoom") {
              el.style.left = `${rax * 100}%`;
              el.style.top = `${ray * 100}%`;
              const sc = 1 + Math.sin(t * 1.05 * sp) * 0.18 * str;
              applyPropMotionTransform(el, 0, 0, 0, sc);
            } else if (effect === "shake") {
              el.style.left = `${rax * 100}%`;
              el.style.top = `${ray * 100}%`;
              const inner = getRecordingAreaInnerRect();
              const pxScale = Math.min(inner.width, inner.height) * 0.004 * str;
              const tx =
                (Math.sin(t * 38.7 * sp) + Math.sin(t * 22.1 * sp)) * pxScale;
              const ty =
                (Math.cos(t * 31.4 * sp) + Math.sin(t * 17.9 * sp)) * pxScale;
              applyPropMotionTransform(el, tx, ty, 0, 1);
            } else {
              el.style.left = `${rax * 100}%`;
              el.style.top = `${ray * 100}%`;
              applyPropMotionTransform(el, 0, 0, 0, 1);
            }
          }

          const lastSave = propPhysicsSaveTs.get(id) || 0;
          if (performance.now() - lastSave > 420) {
            propPhysicsSaveTs.set(id, performance.now());
            schedulePersistPropLayout(id);
          }
        });

        if (!anyPhysics) {
          stopPropPhysicsLoop();
          return;
        }
        propPhysicsRaf = requestAnimationFrame(step);
      }

      propPhysicsRaf = requestAnimationFrame(step);
    }

    function selectSceneProp(propId) {
      if (propId && scenePropById.has(propId)) {
        const node = scenePropById.get(propId);
        if (!node.classList.contains("on-stage")) propId = null;
      }
      selectedPropId = propId;
      scenePropById.forEach((node, id) => {
        node.classList.toggle("is-selected", id === propId);
      });
      const has = Boolean(propId && scenePropById.has(propId));
      propScaleSlider.disabled = !has;
      deletePropBtn.disabled = !has;
      if (has) {
        const node = scenePropById.get(propId);
        const sc = Number(node.dataset.propScale || 1);
        propScaleSlider.value = String(Math.round(sc * 100));
        propScaleReadout.textContent = `${Math.round(sc * 100)}%`;
        const label = node?.dataset?.propLabel || "";
        propSelectedLabel.textContent = label ? `Selected: ${label}` : `Selected: ${propId.slice(0, 8)}…`;
        syncPropPhysicsControlsFromElement(node);
      } else {
        propSelectedLabel.textContent = "No prop selected";
        syncPropPhysicsControlsFromElement(null);
      }
      updatePropRosterButtons();
    }

    function mountSceneProp(prop) {
      if (!scenePropsLayer || !prop?.id) return;
      let el = scenePropById.get(prop.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "scene-prop";
        el.dataset.propId = prop.id;
        el.dataset.propLabel = prop.label || "";
        const img = document.createElement("img");
        img.alt = prop.label || "Scene prop";
        img.crossOrigin = "anonymous";
        img.draggable = false;
        img.src = getStoryApiUrl(prop.imageUrl);
        el.appendChild(img);

        el.addEventListener("pointerdown", event => {
          if (isStoryPlaybackActive) return;
          event.stopPropagation();
          selectSceneProp(prop.id);
          el.dataset.propDragging = "1";
          const v = getOrCreatePropVelocity(prop.id);
          v.vx = 0;
          v.vy = 0;
          const pointerId = event.pointerId;
          el.setPointerCapture(pointerId);
          const inner = getRecordingAreaInnerRect();
          const startX = event.clientX;
          const startY = event.clientY;
          const r = el.getBoundingClientRect();
          const startAnchorX = (r.left + r.width / 2 - inner.left) / inner.width;
          const startAnchorY = (r.bottom - inner.top) / inner.height;
          activePropDrag = {
            pointerId,
            el,
            startX,
            startY,
            startAnchorX,
            startAnchorY,
            inner
          };
        });

        el.addEventListener("pointermove", event => {
          if (!activePropDrag || event.pointerId !== activePropDrag.pointerId || activePropDrag.el !== el) return;
          const dx = event.clientX - activePropDrag.startX;
          const dy = event.clientY - activePropDrag.startY;
          const nax = activePropDrag.startAnchorX + dx / activePropDrag.inner.width;
          const nay = activePropDrag.startAnchorY + dy / activePropDrag.inner.height;
          el.style.left = `${Math.max(0, Math.min(1, nax)) * 100}%`;
          el.style.top = `${Math.max(0, Math.min(1, nay)) * 100}%`;
        });

        el.addEventListener("pointerup", event => {
          if (!activePropDrag || event.pointerId !== activePropDrag.pointerId || activePropDrag.el !== el) return;
          try {
            el.releasePointerCapture(event.pointerId);
          } catch (_) {
            /* ignore */
          }
          activePropDrag = null;
          el.dataset.propDragging = "0";
          snapshotRestAnchorFromLayout(el);
          const { anchorX, anchorY } = getPropAnchorFromElement(el);
          Object.assign(prop, { anchorX, anchorY });
          schedulePersistPropLayout(prop.id);
        });

        el.addEventListener("pointercancel", () => {
          activePropDrag = null;
          el.dataset.propDragging = "0";
        });

        scenePropsLayer.appendChild(el);
        scenePropById.set(prop.id, el);
      }

      applyPropTransform(el, prop);
      applyPhysicsDataset(el, prop);
      applyPropVisibility(el, prop);
      snapshotRestAnchorFromLayout(el);
      if (prop.physicsEnabled && prop.visible !== false) ensurePropPhysicsLoop();
    }

    async function removeScenePropById(id) {
      if (!id || !scenePropById.has(id)) return;
      try {
        const response = await fetch(getStoryApiUrl(`/api/props/${encodeURIComponent(id)}`), { method: "DELETE" });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || response.status);
        scenePropById.get(id)?.remove();
        scenePropById.delete(id);
        propRosterButtons.delete(id);
        propVelocities.delete(id);
        propPhysicsSaveTs.delete(id);
        propEffectTime.delete(id);
        propSpinAngle.delete(id);
        const persistTimer = propLayoutSaveTimers.get(id);
        if (persistTimer) {
          clearTimeout(persistTimer);
          propLayoutSaveTimers.delete(id);
        }
        if (
          ![...scenePropById.values()].some(
            n => n.dataset.physicsEnabled === "1" && n.classList.contains("on-stage")
          )
        ) {
          stopPropPhysicsLoop();
        }
        if (selectedPropId === id) selectSceneProp(null);
        rebuildPropGallery();
        if (propStatus) propStatus.textContent = "Prop removed.";
      } catch (e) {
        if (propStatus) propStatus.textContent = e.message || "Could not remove prop.";
      }
    }

    function rebuildPropGallery() {
      if (!propRosterGrid) return;
      propRosterGrid.innerHTML = "";
      propRosterButtons.clear();
      if (scenePropById.size === 0) {
        const empty = document.createElement("div");
        empty.className = "prop-gallery-empty subtle";
        empty.textContent = "No props yet — generate one above, then tap its thumbnail to put it on stage.";
        propRosterGrid.appendChild(empty);
        return;
      }
      scenePropById.forEach((el, id) => {
        const wrap = document.createElement("div");
        wrap.className = "prop-gallery-item";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "character-toggle prop-toggle";
        btn.dataset.propId = id;
        const labelText = (el.dataset.propLabel || "").trim() || id.slice(0, 8) + "…";
        btn.setAttribute("aria-label", `Toggle ${labelText} on stage`);
        btn.title = "Show or hide on stage";
        btn.setAttribute("aria-pressed", el.classList.contains("on-stage") ? "true" : "false");
        const thumb = document.createElement("img");
        thumb.alt = "";
        thumb.draggable = false;
        const imgEl = el.querySelector("img");
        thumb.src = imgEl?.src || getStoryApiUrl(`/api/props/image/${encodeURIComponent(id)}`);
        const span = document.createElement("span");
        span.textContent = labelText.length > 26 ? `${labelText.slice(0, 24)}…` : labelText;
        btn.append(thumb, span);
        btn.addEventListener("click", () => togglePropOnStage(id));

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "prop-gallery-delete";
        delBtn.setAttribute("aria-label", `Delete ${labelText}`);
        delBtn.title = "Delete prop permanently";
        delBtn.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
        delBtn.addEventListener("click", ev => {
          ev.preventDefault();
          ev.stopPropagation();
          removeScenePropById(id);
        });

        wrap.append(btn, delBtn);
        propRosterButtons.set(id, btn);
        propRosterGrid.appendChild(wrap);
      });
      updatePropRosterButtons();
    }

    async function fetchScenePropsAndMount() {
      try {
        const response = await fetch(getStoryApiUrl("/api/props"));
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
        const list = Array.isArray(data.props) ? data.props : [];
        scenePropsLayer.innerHTML = "";
        scenePropById.clear();
        list.forEach(p => mountSceneProp(p));
        rebuildPropGallery();
        if (
          [...scenePropById.values()].some(
            n => n.dataset.physicsEnabled === "1" && n.classList.contains("on-stage")
          )
        ) {
          ensurePropPhysicsLoop();
        }
        selectSceneProp(null);
      } catch (e) {
        if (propStatus) propStatus.textContent = `Could not load props: ${e.message || e}`;
      }
    }

    const propGenProgress = document.getElementById("propGenProgress");
    const backgroundGenProgress = document.getElementById("backgroundGenProgress");

    function setPropGenerateUiBusy(busy) {
      if (propGenProgress) propGenProgress.hidden = !busy;
      if (generatePropBtn) {
        generatePropBtn.disabled = busy;
        generatePropBtn.setAttribute("aria-busy", busy ? "true" : "false");
        generatePropBtn.classList.toggle("is-generating", busy);
      }
    }

    function setBackgroundGenerateUiBusy(busy) {
      if (backgroundGenProgress) backgroundGenProgress.hidden = !busy;
      if (generateBackgroundBtn) {
        generateBackgroundBtn.disabled = busy;
        generateBackgroundBtn.setAttribute("aria-busy", busy ? "true" : "false");
        generateBackgroundBtn.classList.toggle("is-generating", busy);
      }
    }

    async function runPropGenerateWithPrompt(rawPrompt) {
      const prompt = String(rawPrompt || "").trim();
      if (!prompt) {
        propStatus.textContent = "Enter a prop description first.";
        return { ok: false, error: "empty" };
      }
      setPropGenerateUiBusy(true);
      if (generatePropPrompt) generatePropPrompt.value = prompt;
      propStatus.textContent = "Generating prop…";
      try {
        const response = await fetchWithAuth(getStoryApiUrl("/api/props/generate"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt })
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || `Generate failed (${response.status})`);
        mountSceneProp(payload.prop);
        await centerPropVisualOnStageWhenReady(payload.prop.id);
        rebuildPropGallery();
        selectSceneProp(payload.prop.id);
        propStatus.textContent = "Prop added — drag it on the canvas.";
        return { ok: true, id: payload.prop.id };
      } catch (e) {
        propStatus.textContent = e.message || "Could not generate prop.";
        return { ok: false, error: e.message || "failed" };
      } finally {
        setPropGenerateUiBusy(false);
      }
    }

    async function generateScenePropFromPrompt() {
      await runPropGenerateWithPrompt(generatePropPrompt?.value);
    }

    generatePropBtn?.addEventListener("click", generateScenePropFromPrompt);

    propPhysicsToggle?.addEventListener("change", () => {
      if (!selectedPropId || !scenePropById.has(selectedPropId)) return;
      const el = scenePropById.get(selectedPropId);
      el.dataset.physicsEnabled = propPhysicsToggle.checked ? "1" : "0";
      el.classList.toggle("has-physics", propPhysicsToggle.checked);
      if (!propPhysicsToggle.checked) {
        const v = getOrCreatePropVelocity(selectedPropId);
        v.vx = 0;
        v.vy = 0;
        propEffectTime.delete(selectedPropId);
        propSpinAngle.delete(selectedPropId);
        const effOff = normalizePropPhysicsEffect(el.dataset.physicsEffect);
        if (
          effOff === "rock" ||
          effOff === "spin" ||
          effOff === "pulse" ||
          effOff === "swell" ||
          effOff === "zoom" ||
          effOff === "shake"
        ) {
          const rx = Number(el.dataset.restAnchorX);
          const ry = Number(el.dataset.restAnchorY);
          if (Number.isFinite(rx) && Number.isFinite(ry)) {
            el.style.left = `${rx * 100}%`;
            el.style.top = `${ry * 100}%`;
          }
        }
        applyPropMotionTransform(el, 0, 0, 0, 1);
        snapshotRestAnchorFromLayout(el);
      } else {
        snapshotRestAnchorFromLayout(el);
        propEffectTime.delete(selectedPropId);
        propSpinAngle.delete(selectedPropId);
      }
      syncPropPhysicsControlsFromElement(el);
      schedulePersistPropLayout(selectedPropId);
      if (propPhysicsToggle.checked && el.classList.contains("on-stage")) {
        ensurePropPhysicsLoop();
      } else if (
        ![...scenePropById.values()].some(
          n => n.dataset.physicsEnabled === "1" && n.classList.contains("on-stage")
        )
      ) {
        stopPropPhysicsLoop();
      }
    });

    propPhysicsEffect?.addEventListener("change", () => {
      if (!selectedPropId || !scenePropById.has(selectedPropId)) return;
      const el = scenePropById.get(selectedPropId);
      el.dataset.physicsEffect = normalizePropPhysicsEffect(propPhysicsEffect.value);
      propEffectTime.delete(selectedPropId);
      propSpinAngle.delete(selectedPropId);
      snapshotRestAnchorFromLayout(el);
      applyPropMotionTransform(el, 0, 0, 0, 1);
      syncPropPhysicsControlsFromElement(el);
      schedulePersistPropLayout(selectedPropId);
      if (el.dataset.physicsEnabled === "1" && el.classList.contains("on-stage")) ensurePropPhysicsLoop();
    });

    propPhysicsSpeedSlider?.addEventListener("input", () => {
      if (!selectedPropId || !scenePropById.has(selectedPropId)) return;
      const el = scenePropById.get(selectedPropId);
      const sp = Number(propPhysicsSpeedSlider.value) / 100;
      el.dataset.physicsMotionSpeed = String(Math.max(0.2, Math.min(2.5, sp)));
      if (propPhysicsSpeedReadout) propPhysicsSpeedReadout.textContent = `${Math.round(sp * 100)}%`;
      schedulePersistPropLayout(selectedPropId);
    });

    propPhysicsGravitySlider?.addEventListener("input", () => {
      if (!selectedPropId || !scenePropById.has(selectedPropId)) return;
      const el = scenePropById.get(selectedPropId);
      const g = Number(propPhysicsGravitySlider.value) / 100;
      el.dataset.physicsGravity = String(Math.max(0.2, Math.min(2.5, g)));
      propPhysicsGravityReadout.textContent = `${Math.round(g * 100)}%`;
      schedulePersistPropLayout(selectedPropId);
    });

    propPhysicsBounceSlider?.addEventListener("input", () => {
      if (!selectedPropId || !scenePropById.has(selectedPropId)) return;
      const el = scenePropById.get(selectedPropId);
      const b = Number(propPhysicsBounceSlider.value) / 100;
      el.dataset.physicsBounce = String(Math.max(0, Math.min(0.95, b)));
      propPhysicsBounceReadout.textContent = `${Math.round(b * 100)}%`;
      schedulePersistPropLayout(selectedPropId);
    });

    function applySelectedPropScaleFromSlider() {
      if (!selectedPropId || !scenePropById.has(selectedPropId)) return;
      const el = scenePropById.get(selectedPropId);
      const pct = Number(propScaleSlider.value) / 100;
      el.dataset.propScale = String(pct);
      const ax = Number(el.style.left.replace("%", "")) / 100 || 0.35;
      const ay = Number(el.style.top.replace("%", "")) / 100 || 0.72;
      applyPropTransform(el, {
        anchorX: ax,
        anchorY: ay,
        scale: pct,
        zIndex: Number(el.style.zIndex || 12)
      });
      propScaleReadout.textContent = `${Math.round(pct * 100)}%`;
    }

    propScaleSlider?.addEventListener("input", () => {
      applySelectedPropScaleFromSlider();
      schedulePersistPropLayout(selectedPropId);
    });

    propScaleSlider?.addEventListener("change", () => {
      applySelectedPropScaleFromSlider();
      if (selectedPropId && scenePropById.has(selectedPropId)) {
        const t = propLayoutSaveTimers.get(selectedPropId);
        if (t) {
          clearTimeout(t);
          propLayoutSaveTimers.delete(selectedPropId);
        }
        persistPropLayout(selectedPropId);
      }
    });

    deletePropBtn?.addEventListener("click", async () => {
      if (!selectedPropId) return;
      await removeScenePropById(selectedPropId);
    });

    function applyBackgroundVisualState() {
      recordingArea.style.setProperty("--background-zoom", backgroundZoom.toFixed(3));
      recordingArea.classList.toggle("ken-burns", backgroundKenBurns);
      backgroundKenToggle.classList.toggle("is-on", backgroundKenBurns);
      backgroundKenToggle.setAttribute("aria-pressed", backgroundKenBurns ? "true" : "false");
      backgroundKenToggle.textContent = backgroundKenBurns ? "Ken: On" : "Ken: Off";
      backgroundZoomSlider.value = String(Math.round(backgroundZoom * 100));
    }

    function getBackgroundDrawMotion() {
      let zoom = Math.max(0.8, Math.min(1.5, backgroundZoom));
      let panX = 0;
      let panY = 0;
      if (backgroundKenBurns) {
        const t = performance.now() * 0.001;
        panX = Math.sin(t * 0.17);
        panY = Math.cos(t * 0.13) * 0.72;
        zoom *= 1.06 + 0.04 * Math.sin(t * 0.09);
      }
      return { zoom, panX, panY };
    }

    function backgroundFileNameFromUrl(url) {
      const raw = String(url || "").trim();
      if (!raw) return "";
      try {
        const pathname = new URL(raw, window.location.href).pathname;
        const base = pathname.split("/").pop() || "";
        return decodeURIComponent(base);
      } catch {
        const parts = raw.split("/");
        return decodeURIComponent(parts[parts.length - 1] || "");
      }
    }

    function normalizeBackgroundLibraryItem(item) {
      if (!item || typeof item !== "object") return null;
      const urlRaw = String(item.url || "");
      const fileName = String(item.fileName || backgroundFileNameFromUrl(urlRaw) || "").trim();
      let url = urlRaw;
      if (urlRaw.startsWith("/api/backgrounds/image/")) {
        url = getStoryApiUrl(urlRaw);
      } else if (urlRaw.startsWith("backgrounds/") && fileName) {
        url = getStoryApiUrl(`/api/backgrounds/image/${encodeURIComponent(fileName)}`);
      } else if (urlRaw && !/^https?:\/\//i.test(urlRaw)) {
        try {
          url = new URL(urlRaw, window.location.href).href;
        } catch {
          url = urlRaw;
        }
      }
      return {
        name: String(item.name || "Background"),
        url,
        fileName: fileName || undefined,
        isBlank: Boolean(item.isBlank)
      };
    }

    function isDeletableServerBackground(item) {
      const normalized = normalizeBackgroundLibraryItem(item);
      return Boolean(normalized?.fileName && normalized.url && !normalized.isBlank);
    }

    function backgroundAssetUrlsMatch(a, b) {
      if (!a || !b) return false;
      try {
        return new URL(a, window.location.href).href === new URL(b, window.location.href).href;
      } catch {
        return a === b;
      }
    }

    function getPersistedCurrentBackgroundUrl() {
      const src = currentBackgroundImage?.src || "";
      if (!src) return "";
      const fromList = backgroundImages.find(
        item => item?.url && backgroundAssetUrlsMatch(item.url, src)
      );
      if (fromList) return fromList.url;
      try {
        const u = new URL(src);
        if (u.origin === window.location.origin) {
          const path = u.pathname.replace(/^\//, "") + u.search + u.hash;
          return path || src;
        }
      } catch {
        /* keep src */
      }
      return src;
    }

    function saveBackgroundState() {
      if (isRestoringBackgroundState) return;

      const opacity = Number(backgroundOpacitySlider.value) / 100;
      const state = {
        currentBackgroundUrl: getPersistedCurrentBackgroundUrl(),
        opacity,
        zoom: backgroundZoom,
        kenBurns: backgroundKenBurns,
        images: backgroundImages.map(item => ({
          name: item.name,
          url: item.url
        }))
      };

      try {
        localStorage.setItem(BACKGROUND_STATE_STORAGE_KEY, JSON.stringify(state));
      } catch (error) {
        console.warn("Background state could not be saved.", error);
      }
    }

    function updateBackgroundCards() {
      const currentSrc = currentBackgroundImage?.src || "";
      backgroundCardButtons.forEach((button, item) => {
        const isBlankActive = !currentSrc && item.isBlank;
        const urlMatch =
          Boolean(item.url && currentSrc && backgroundAssetUrlsMatch(item.url, currentSrc));
        button.classList.toggle("is-active", isBlankActive || urlMatch);
      });
    }

    function selectBackgroundLibraryItem(item) {
      backgroundImages = [{ name: item.name, url: item.url }];
      backgroundFileInput.value = "";
      setBackgroundImageByIndex(0);
      updateBackgroundCards();
    }

    function renderBackgroundLibraryCards() {
      backgroundCardGrid.innerHTML = "";
      backgroundCardButtons = new Map();

      BACKGROUND_LIBRARY.forEach(item => {
        const wrap = document.createElement("div");
        wrap.className = "background-gallery-item";

        const backgroundButton = document.createElement("button");
        backgroundButton.type = "button";
        backgroundButton.className = "background-card";
        if (item.url) {
          backgroundButton.style.backgroundImage = `url("${item.url}")`;
        } else {
          backgroundButton.classList.add("background-card--blank");
          backgroundButton.style.backgroundImage = "";
        }
        backgroundButton.setAttribute("aria-label", `Use ${item.name}`);
        backgroundButton.title = item.name;

        const backgroundLabel = document.createElement("span");
        backgroundLabel.textContent = item.name;

        backgroundButton.appendChild(backgroundLabel);
        backgroundButton.addEventListener("click", () => selectBackgroundLibraryItem(item));

        wrap.appendChild(backgroundButton);

        if (isDeletableServerBackground(item)) {
          const delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "prop-gallery-delete";
          delBtn.setAttribute("aria-label", `Delete ${item.name}`);
          delBtn.title = "Delete background permanently";
          delBtn.innerHTML = GALLERY_DELETE_ICON;
          delBtn.addEventListener("click", ev => {
            ev.preventDefault();
            ev.stopPropagation();
            void deleteBackgroundItem(item);
          });
          wrap.appendChild(delBtn);
        }

        backgroundCardButtons.set(item, backgroundButton);
        backgroundCardGrid.appendChild(wrap);
      });

      updateBackgroundCards();
    }

    async function deleteBackgroundItem(item) {
      if (!isDeletableServerBackground(item)) return;
      const fileName = item.fileName || backgroundFileNameFromUrl(item.url);
      const label = item.name || fileName;
      if (
        !window.confirm(
          `Remove "${label}" from the server?\n\nThis deletes the image file from your backgrounds library.`
        )
      ) {
        return;
      }

      backgroundStatus.textContent = "Removing background…";

      try {
        const response = await fetch(
          getStoryApiUrl(`/api/backgrounds/${encodeURIComponent(fileName)}`),
          { method: "DELETE" }
        );
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);

        const wasActive = backgroundImages.some(
          bg => bg?.url && backgroundAssetUrlsMatch(bg.url, item.url)
        );

        BACKGROUND_LIBRARY = BACKGROUND_LIBRARY.filter(
          lib =>
            !lib?.url ||
            !backgroundAssetUrlsMatch(lib.url, item.url) ||
            lib.isBlank
        );
        backgroundImages = backgroundImages.filter(
          bg => !bg?.url || !backgroundAssetUrlsMatch(bg.url, item.url)
        );

        if (wasActive || !backgroundImages.length) {
          if (BACKGROUND_LIBRARY.length) selectBackgroundLibraryItem(BACKGROUND_LIBRARY[0]);
          else loadDefaultBackground();
        }

        renderBackgroundLibraryCards();
        saveBackgroundState();
        backgroundStatus.textContent = `Removed "${label}".`;
      } catch (error) {
        backgroundStatus.textContent = error.message || "Could not remove background.";
      }
    }

    async function fetchBackgroundLibraryFromServer() {
      try {
        const response = await fetch(getStoryApiUrl("/api/backgrounds"));
        if (!response.ok) return;
        const payload = await response.json();
        const items = Array.isArray(payload?.items)
          ? payload.items
              .map(normalizeBackgroundLibraryItem)
              .filter(item => item?.url)
          : [];

        if (items.length) {
          BACKGROUND_LIBRARY = [BLANK_BACKGROUND, ...items];
          renderBackgroundLibraryCards();
        }
      } catch (_) {
        /* ignore background library fetch failures */
      }
    }

    function restoreBackgroundState() {
      let savedState;

      try {
        savedState = JSON.parse(localStorage.getItem(BACKGROUND_STATE_STORAGE_KEY) || "null");
      } catch (error) {
        console.warn("Background state could not be restored.", error);
        return false;
      }

      if (!savedState) return false;

      isRestoringBackgroundState = true;
      backgroundImages = Array.isArray(savedState.images)
        ? savedState.images.filter(
            item => item && typeof item.name === "string" && typeof item.url === "string"
          )
        : [];

      const opacity = Number.isFinite(savedState.opacity) ? savedState.opacity : 0.82;
      backgroundZoom = Number.isFinite(savedState.zoom) ? Math.max(0.8, Math.min(1.5, savedState.zoom)) : 1;
      backgroundKenBurns = Boolean(savedState.kenBurns);
      backgroundOpacitySlider.value = String(Math.round(opacity * 100));
      recordingArea.style.setProperty("--background-opacity", opacity.toFixed(2));
      applyBackgroundVisualState();
      let targetIndex = 0;
      if (savedState.currentBackgroundUrl) {
        const idx = backgroundImages.findIndex(item =>
          backgroundAssetUrlsMatch(item.url, savedState.currentBackgroundUrl)
        );
        if (idx >= 0) targetIndex = idx;
      }
      setBackgroundImageByIndex(targetIndex);
      isRestoringBackgroundState = false;
      return backgroundImages.length > 0;
    }

    function loadDefaultBackground() {
      if (BACKGROUND_LIBRARY.length) backgroundImages = [BACKGROUND_LIBRARY[0]];
      else backgroundImages = [DEFAULT_BACKGROUND];
      backgroundOpacitySlider.value = "82";
      backgroundZoom = 1;
      backgroundKenBurns = false;
      recordingArea.style.setProperty("--background-opacity", "0.82");
      applyBackgroundVisualState();
      setBackgroundImageByIndex(0);
    }

    function setBackgroundImageByIndex(index) {
      if (!backgroundImages.length) {
        backgroundImageLayer.style.backgroundImage = "";
        backgroundImageLayer.classList.add("empty");
        currentBackgroundImage = null;
        backgroundStatus.textContent = "Upload one or more images, then choose the centered background.";
        saveBackgroundState();
        updateBackgroundCards();
        return;
      }

      const currentBackgroundIndex = Math.max(0, Math.min(backgroundImages.length - 1, index));

      const item = backgroundImages[currentBackgroundIndex];
      if (!item?.url) {
        backgroundImageLayer.style.backgroundImage = "";
        backgroundImageLayer.classList.add("empty");
        backgroundStatus.textContent = "Blank canvas selected.";
        currentBackgroundImage = null;
        saveBackgroundState();
        updateBackgroundCards();
        return;
      }
      backgroundImageLayer.classList.remove("empty");
      backgroundImageLayer.style.backgroundImage = `url("${item.url}")`;
      backgroundStatus.textContent = `Background ${currentBackgroundIndex + 1} of ${backgroundImages.length}: ${item.name}`;

      currentBackgroundImage = new Image();
      // Keep canvas origin-clean for captureStream/toBlob when source is API-hosted.
      currentBackgroundImage.crossOrigin = "anonymous";
      currentBackgroundImage.src = item.url;
      saveBackgroundState();
      updateBackgroundCards();
    }

    function clearBackgroundImages() {
      backgroundImages = [];
      setBackgroundImageByIndex(0);
      backgroundFileInput.value = "";
      localStorage.removeItem(BACKGROUND_STATE_STORAGE_KEY);
    }

    backgroundFileInput.addEventListener("change", async event => {
      const imageFiles = [...event.target.files].filter(file => file.type.startsWith("image/"));
      backgroundImages = await Promise.all(
        imageFiles.map(async file => ({
          name: file.name,
          url: await readFileAsDataUrl(file)
        }))
      );

      setBackgroundImageByIndex(0);
    });

    backgroundOpacitySlider.addEventListener("input", event => {
      const opacity = Number(event.target.value) / 100;
      recordingArea.style.setProperty("--background-opacity", opacity.toFixed(2));
      saveBackgroundState();
    });

    backgroundZoomSlider.addEventListener("input", event => {
      backgroundZoom = Math.max(0.8, Math.min(1.5, Number(event.target.value) / 100));
      applyBackgroundVisualState();
      saveBackgroundState();
    });

    backgroundKenToggle.addEventListener("click", () => {
      backgroundKenBurns = !backgroundKenBurns;
      applyBackgroundVisualState();
      saveBackgroundState();
    });

    async function runBackgroundGenerateWithPrompt(rawPrompt) {
      const prompt = String(rawPrompt || "").trim();
      if (!prompt) {
        backgroundStatus.textContent = "Enter a prompt first to generate a background.";
        return { ok: false, error: "empty" };
      }

      setBackgroundGenerateUiBusy(true);
      if (generateBackgroundPrompt) generateBackgroundPrompt.value = prompt;
      backgroundStatus.textContent = "Generating background…";

      try {
        const response = await fetchWithAuth(getStoryApiUrl("/api/background-generate"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt })
        });

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 401) {
            throw new Error("Sign in required. Open login.html, sign in, then try again.");
          }
          if (response.status === 403) {
            throw new Error(
              "Pro is required for AI backgrounds. Ask a grown-up about Pro — or on your own server set ENTITLEMENTS_RELAXED=1 in api/.env."
            );
          }
          throw new Error(payload.error || `Background generation failed (${response.status})`);
        }

        const item = normalizeBackgroundLibraryItem({
          name: payload.name || `AI Background ${backgroundImages.length + 1}`,
          url: payload.url,
          fileName: payload.fileName
        });
        if (!item?.url) throw new Error("Background generation returned no URL.");
        backgroundImages.push(item);
        setBackgroundImageByIndex(backgroundImages.length - 1);
        await fetchBackgroundLibraryFromServer();
        saveBackgroundState();
        backgroundStatus.textContent = `Generated "${item.name}" — saved to your stage and background list.`;
        return { ok: true, name: item.name };
      } catch (error) {
        backgroundStatus.textContent = error.message || "Could not generate background.";
        return { ok: false, error: error.message || "failed" };
      } finally {
        setBackgroundGenerateUiBusy(false);
      }
    }

    generateBackgroundBtn.addEventListener("click", async () => {
      await runBackgroundGenerateWithPrompt(generateBackgroundPrompt?.value);
    });

    function getRecordingAreaInnerRect() {
      const rect = recordingArea.getBoundingClientRect();
      const style = getComputedStyle(recordingArea);

      // Crop to the content box only, not the dashed border.
      const borderLeft = parseFloat(style.borderLeftWidth) || 0;
      const borderRight = parseFloat(style.borderRightWidth) || 0;
      const borderTop = parseFloat(style.borderTopWidth) || 0;
      const borderBottom = parseFloat(style.borderBottomWidth) || 0;

      return {
        left: rect.left + borderLeft,
        top: rect.top + borderTop,
        width: Math.max(2, rect.width - borderLeft - borderRight),
        height: Math.max(2, rect.height - borderTop - borderBottom)
      };
    }

    function getSharpRecordingSize(rect) {
      const scale = Math.max(window.devicePixelRatio || 1, 1280 / rect.width);
      const sourceWidth = Math.max(2, Math.round(rect.width * scale));
      const sourceHeight = Math.max(2, Math.round(rect.height * scale));

      return {
        sourceWidth,
        sourceHeight,
        outputWidth: sourceWidth,
        outputHeight: sourceHeight,
        scale
      };
    }

    function drawCoverImage(context, image, x, y, width, height, options = {}) {
      const zoom = Math.max(0.8, Number(options.zoom) || 1);
      const panX = Math.max(-1, Math.min(1, Number(options.panX) || 0));
      const panY = Math.max(-1, Math.min(1, Number(options.panY) || 0));
      const imageRatio = image.naturalWidth / image.naturalHeight;
      const targetRatio = width / height;
      let sx = 0;
      let sy = 0;
      let sw = image.naturalWidth;
      let sh = image.naturalHeight;

      if (imageRatio > targetRatio) {
        sw = image.naturalHeight * targetRatio;
        sx = (image.naturalWidth - sw) / 2;
      } else {
        sh = image.naturalWidth / targetRatio;
        sy = (image.naturalHeight - sh) / 2;
      }

      const zoomedSw = sw / zoom;
      const zoomedSh = sh / zoom;
      const panRangeX = (sw - zoomedSw) / 2;
      const panRangeY = (sh - zoomedSh) / 2;
      sx = sx + panRangeX + panX * panRangeX;
      sy = sy + panRangeY + panY * panRangeY;

      context.drawImage(image, sx, sy, zoomedSw, zoomedSh, x, y, width, height);
    }

    function getObjectContainRect(image, boxRect) {
      const imageRatio = image.naturalWidth / image.naturalHeight;
      const boxRatio = boxRect.width / boxRect.height;
      let width = boxRect.width;
      let height = boxRect.height;

      if (imageRatio > boxRatio) {
        height = width / imageRatio;
      } else {
        width = height * imageRatio;
      }

      return {
        left: boxRect.left + (boxRect.width - width) / 2,
        top: boxRect.top + (boxRect.height - height),
        width,
        height
      };
    }

    function drawRecordingAreaFrame(rect, scale) {
      const context = recorderCanvasContext;
      if (!context) return;

      context.save();
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, rect.width, rect.height);

      const defaultGradient = context.createLinearGradient(0, 0, rect.width, rect.height);
      defaultGradient.addColorStop(0, "#fffaf2");
      defaultGradient.addColorStop(1, "#eef6ff");
      context.fillStyle = defaultGradient;
      context.fillRect(0, 0, rect.width, rect.height);

      const glow = context.createRadialGradient(
        rect.width / 2,
        rect.height / 2,
        0,
        rect.width / 2,
        rect.height / 2,
        Math.max(rect.width, rect.height) * 0.62
      );
      glow.addColorStop(0, "rgba(255,255,255,.78)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
      context.fillStyle = glow;
      context.fillRect(0, 0, rect.width, rect.height);

      if (
        currentBackgroundImage &&
        currentBackgroundImage.complete &&
        currentBackgroundImage.naturalWidth > 0
      ) {
        const backgroundOpacity = Number(getComputedStyle(recordingArea).getPropertyValue("--background-opacity")) || 0.82;
        const motion = getBackgroundDrawMotion();
        context.globalAlpha = backgroundOpacity;
        drawCoverImage(context, currentBackgroundImage, 0, 0, rect.width, rect.height, motion);
        context.globalAlpha = 1;
      }

      recordingArea.querySelectorAll(".scene-prop").forEach(propEl => {
        const img = propEl.querySelector("img");
        if (!img || !img.complete || !img.naturalWidth) return;
        const pr = propEl.getBoundingClientRect();
        const dx = pr.left - rect.left;
        const dy = pr.top - rect.top;
        context.drawImage(img, dx, dy, pr.width, pr.height);
      });

      characters.forEach(character => {
        if (!character.classList.contains("on-stage")) return;
        const img = character.querySelector(".sprite");
        if (!img || !img.complete || !img.naturalWidth) return;

        const imgBoxRect = img.getBoundingClientRect();
        const fittedRect = getObjectContainRect(img, imgBoxRect);
        const dx = fittedRect.left - rect.left;
        const dy = fittedRect.top - rect.top;
        context.drawImage(img, dx, dy, fittedRect.width, fittedRect.height);
      });

      if (document.body.classList.contains("is-recording")) {
        const pointerX = lastPointerX - rect.left;
        const pointerY = lastPointerY - rect.top;
        const pointerIsInside =
          pointerX >= 0 &&
          pointerX <= rect.width &&
          pointerY >= 0 &&
          pointerY <= rect.height;

        if (pointerIsInside) {
          context.beginPath();
          context.arc(pointerX, pointerY, 3, 0, Math.PI * 2);
          context.fillStyle = "rgba(15, 23, 42, .42)";
          context.fill();
          context.lineWidth = 1;
          context.strokeStyle = "rgba(255, 255, 255, .72)";
          context.stroke();
        }
      }

      if (subtitleText) {
        const padX = Math.max(10, rect.width * 0.05);
        const maxW = rect.width - padX * 2;
        const lineHeight = 18;
        const maxLines = 3;
        context.fillStyle = "#ffffff";
        context.font = "600 15px Inter, sans-serif";
        context.textAlign = "center";
        context.textBaseline = "middle";

        const words = subtitleText.split(/\s+/).filter(Boolean);
        const lines = [];
        let line = "";
        for (const word of words) {
          const next = line ? `${line} ${word}` : word;
          if (context.measureText(next).width <= maxW) {
            line = next;
          } else {
            if (line) lines.push(line);
            line = word;
          }
          if (lines.length >= maxLines) break;
        }
        if (line && lines.length < maxLines) lines.push(line);
        if (lines.length === maxLines && words.length > 0) {
          const last = lines[maxLines - 1];
          lines[maxLines - 1] = last.length > 2 ? `${last.slice(0, -1)}…` : `${last}…`;
        }

        const boxHeight = lines.length * lineHeight + 12;
        const boxY = rect.height - (boxHeight + 12);
        context.fillStyle = "rgba(15, 23, 42, .58)";
        context.fillRect(padX - 6, boxY, maxW + 12, boxHeight);
        context.fillStyle = "#ffffff";
        lines.forEach((text, idx) => {
          const y = boxY + 6 + lineHeight / 2 + idx * lineHeight;
          context.fillText(text, rect.width / 2, y, maxW);
        });
      }

      context.restore();
    }

    async function getRecorderAudioTracks() {
      const sourceTracks = [];
      const addLiveTracks = stream => {
        if (!stream) return;
        stream.getAudioTracks().forEach(track => {
          if (track.readyState === "live" && !sourceTracks.includes(track)) sourceTracks.push(track);
        });
      };

      addLiveTracks(recordingStream);
      addLiveTracks(micStream);
      ensureAnalyserOnly();
      addLiveTracks(ttsRecorderDestination?.stream);

      if (!sourceTracks.length && navigator.mediaDevices?.getUserMedia) {
        try {
          recorderAudioStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          });
          addLiveTracks(recorderAudioStream);
        } catch (error) {
          console.warn("Recorder audio track unavailable; continuing with video-only recording.", error);
        }
      }

      if (!sourceTracks.length) return [];

      recorderAudioContext = new (window.AudioContext || window.webkitAudioContext)();
      const destination = recorderAudioContext.createMediaStreamDestination();
      recorderAudioSources = sourceTracks.map(track => {
        const source = recorderAudioContext.createMediaStreamSource(new MediaStream([track]));
        source.connect(destination);
        return source;
      });

      return destination.stream.getAudioTracks();
    }

    function stopRecorderDrawLoop() {
      if (recorderDrawFrame) {
        cancelAnimationFrame(recorderDrawFrame);
        recorderDrawFrame = null;
      }
      recorderDrawFn = null;
      if (recorderVideo) {
        recorderVideo.pause();
        recorderVideo.srcObject = null;
        recorderVideo = null;
      }
      recorderCanvas = null;
      recorderCanvasContext = null;
      recorderAudioSources = [];
      if (recorderAudioContext) {
        recorderAudioContext.close();
        recorderAudioContext = null;
      }
      if (recorderAudioStream) {
        recorderAudioStream.getTracks().forEach(track => track.stop());
        recorderAudioStream = null;
      }
    }

    function getTimestampedVideoName() {
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      return `character-recording-${stamp}.webm`;
    }

    function openRecordingModal(url, fileName) {
      recordingModalVideo.src = url;
      recordingModalVideo.currentTime = 0;
      modalDownloadRecordingLink.href = url;
      modalDownloadRecordingLink.download = fileName;
      recordingModal.classList.add("open");
      recordingModal.setAttribute("aria-hidden", "false");
    }

    function closeRecordingModal() {
      recordingModalVideo.pause();
      recordingModal.classList.remove("open");
      recordingModal.setAttribute("aria-hidden", "true");
    }

    function clearRecordingModal() {
      closeRecordingModal();
      recordingModalVideo.removeAttribute("src");
      recordingModalVideo.load();
      modalDownloadRecordingLink.removeAttribute("href");
    }

    async function saveRecordingBlob(blob, fileName) {
      if (!("showDirectoryPicker" in window)) return false;

      try {
        if (!videosDirectoryHandle) {
          const rootHandle = await window.showDirectoryPicker({
            id: "toon-recordings",
            mode: "readwrite",
            startIn: "videos"
          });
          videosDirectoryHandle = await rootHandle.getDirectoryHandle("videos", { create: true });
        }

        const fileHandle = await videosDirectoryHandle.getFileHandle(fileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        return true;
      } catch (error) {
        if (error?.name !== "AbortError") console.warn("Recording could not be saved to videos folder.", error);
        return false;
      }
    }

    function setPauseRecordButtonMode(mode) {
      if (!pauseRecordBtn) return;
      const isResume = mode === "resume";
      pauseRecordBtn.classList.toggle("is-showing-resume", isResume);
      pauseRecordBtn.setAttribute("aria-label", isResume ? "Resume recording" : "Pause recording");
      if (isResume) pauseRecordBtn.title = "Resume recording";
    }

    async function startScreenRecording() {
      if (typeof MediaRecorder === "undefined") {
        recordingStatus.textContent = "Recording is not supported in this browser.";
        return;
      }

      try {
        recordedChunks = [];
        if (recordingObjectUrl) {
          URL.revokeObjectURL(recordingObjectUrl);
          recordingObjectUrl = null;
        }
        clearRecordingModal();
        downloadRecordingLink.classList.remove("ready");
        downloadRecordingLink.removeAttribute("href");

        const rect = getRecordingAreaInnerRect();
        const recordingSize = getSharpRecordingSize(rect);

        recorderCanvas = document.createElement("canvas");
        recorderCanvas.width = recordingSize.outputWidth;
        recorderCanvas.height = recordingSize.outputHeight;
        recorderCanvasContext = recorderCanvas.getContext("2d", { alpha: false });
        recorderCanvasContext.imageSmoothingEnabled = true;
        recorderCanvasContext.imageSmoothingQuality = "high";

        let audioTracks = [];
        try {
          audioTracks = await getRecorderAudioTracks();
        } catch (error) {
          console.warn("Audio pipeline failed; continuing with video-only recording.", error);
          audioTracks = [];
        }

        recorderDrawFn = function drawRecordingAreaOnly() {
          const currentRect = getRecordingAreaInnerRect();
          drawRecordingAreaFrame(currentRect, recordingSize.scale);

          recorderDrawFrame = requestAnimationFrame(recorderDrawFn);
        };

        recorderDrawFn();

        const canvasStream = recorderCanvas.captureStream(60);
        audioTracks.forEach(track => canvasStream.addTrack(track));

        // Prefer AVC1/H.264 → VP9 → bare WebM; all at a high bitrate so the
        // encoder never has to throw away detail to meet a tight budget.
        const mimeType =
          MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
            ? "video/webm;codecs=vp9"
            : MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
            ? "video/webm;codecs=vp8"
            : "video/webm";

        mediaRecorder = new MediaRecorder(canvasStream, {
          mimeType,
          videoBitsPerSecond: 80_000_000,
          audioBitsPerSecond: 192_000
        });

        mediaRecorder.addEventListener("dataavailable", event => {
          if (event.data && event.data.size > 0) recordedChunks.push(event.data);
        });

        mediaRecorder.addEventListener("stop", async () => {
          const shouldRestart = restartRecordingAfterStop;
          restartRecordingAfterStop = false;
          stopRecorderDrawLoop();

          if (recordingStream) {
            recordingStream.getTracks().forEach(track => track.stop());
            recordingStream = null;
          }

          if (shouldRestart) {
            recordedChunks = [];
            mediaRecorder = null;
            recordingStatus.textContent = "Restarting recording...";
            startScreenRecording();
            return;
          }

          const blob = new Blob(recordedChunks, { type: "video/webm" });
          const fileName = getTimestampedVideoName();
          recordingObjectUrl = URL.createObjectURL(blob);
          downloadRecordingLink.href = recordingObjectUrl;
          downloadRecordingLink.download = fileName;
          downloadRecordingLink.classList.add("ready");
          openRecordingModal(recordingObjectUrl, fileName);
          recordingStatus.textContent = "Recording ready. Saving to videos folder...";
          startRecordBtn.disabled = false;
          pauseRecordBtn.disabled = true;
          setPauseRecordButtonMode("pause");
          pauseRecordBtn.removeAttribute("title");
          stopRecordBtn.disabled = true;
          restartRecordBtn.disabled = true;
          recordingArea.classList.remove("recording");
          document.body.classList.remove("is-recording");
          document.body.classList.remove("hide-recording-area-pointer");
          mediaRecorder = null;

          const savedToFolder = await saveRecordingBlob(blob, fileName);
          if (window.ToonVideoGallery && typeof window.ToonVideoGallery.addRecordingFromBlob === "function") {
            window.ToonVideoGallery.addRecordingFromBlob(fileName, blob).catch(() => {});
          }
          recordingStatus.textContent = savedToFolder
            ? `Recording saved to videos/${fileName}. Preview opened in popup.`
            : "Preview opened in popup. Use Download video if folder saving is unavailable or was canceled.";
        });

        mediaRecorder.start();
        recordingArea.classList.add("recording");
        document.body.classList.add("is-recording");
        recordingStatus.textContent = audioTracks.length
          ? "Recording only the centered recording area…"
          : "Recording area started (video-only; audio unavailable).";
        startRecordBtn.disabled = true;
        const canPauseRecorder =
          typeof MediaRecorder !== "undefined" && typeof MediaRecorder.prototype.pause === "function";
        pauseRecordBtn.disabled = !canPauseRecorder;
        setPauseRecordButtonMode("pause");
        if (!canPauseRecorder) {
          pauseRecordBtn.title = "This browser does not support MediaRecorder pause.";
        } else {
          pauseRecordBtn.removeAttribute("title");
        }
        stopRecordBtn.disabled = false;
        restartRecordBtn.disabled = false;
      } catch (error) {
        stopRecorderDrawLoop();
        document.body.classList.remove("hide-recording-area-pointer");
        recordingStatus.textContent = error.message || "Recording could not start.";
        startRecordBtn.disabled = false;
        pauseRecordBtn.disabled = true;
        setPauseRecordButtonMode("pause");
        pauseRecordBtn.removeAttribute("title");
        stopRecordBtn.disabled = true;
        restartRecordBtn.disabled = true;
        recordingArea.classList.remove("recording");
        document.body.classList.remove("is-recording");

        if (recordingStream) {
          recordingStream.getTracks().forEach(track => track.stop());
          recordingStream = null;
        }
      }
    }

    function stopScreenRecording() {
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
        recordingStatus.textContent = "Finalizing recording-area video…";
      }
    }

    function restartScreenRecording() {
      if (!mediaRecorder || mediaRecorder.state === "inactive") {
        startScreenRecording();
        return;
      }

      restartRecordingAfterStop = true;
      restartRecordBtn.disabled = true;
      stopRecordBtn.disabled = true;
      pauseRecordBtn.disabled = true;
      setPauseRecordButtonMode("pause");
      pauseRecordBtn.removeAttribute("title");
      recordingStatus.textContent = "Restarting recording...";
      mediaRecorder.stop();
    }

    function pauseScreenRecording() {
      if (!mediaRecorder || mediaRecorder.state !== "recording") return;
      if (typeof mediaRecorder.pause !== "function") {
        recordingStatus.textContent = "Pause is not supported in this browser.";
        return;
      }
      mediaRecorder.pause();
      if (recorderDrawFrame) {
        cancelAnimationFrame(recorderDrawFrame);
        recorderDrawFrame = null;
      }
      setPauseRecordButtonMode("resume");
      recordingArea.classList.remove("recording");
      document.body.classList.remove("is-recording");
      recordingStatus.textContent = "Recording paused (capture frozen). Press Resume to continue or Stop to finish.";
    }

    function resumeScreenRecording() {
      if (!mediaRecorder || mediaRecorder.state !== "paused") return;
      mediaRecorder.resume();
      if (recorderDrawFn) recorderDrawFn();
      setPauseRecordButtonMode("pause");
      pauseRecordBtn.removeAttribute("title");
      recordingArea.classList.add("recording");
      document.body.classList.add("is-recording");
      recordingStatus.textContent = "Recording only the centered recording area…";
    }

    function togglePauseRecording() {
      if (!mediaRecorder) return;
      if (mediaRecorder.state === "recording") pauseScreenRecording();
      else if (mediaRecorder.state === "paused") resumeScreenRecording();
    }

    startRecordBtn.addEventListener("click", startScreenRecording);
    pauseRecordBtn.addEventListener("click", togglePauseRecording);
    stopRecordBtn.addEventListener("click", stopScreenRecording);
    restartRecordBtn.addEventListener("click", restartScreenRecording);
    closeRecordingModalBtn.addEventListener("click", closeRecordingModal);
    recordingModal.addEventListener("click", event => {
      if (event.target === recordingModal) closeRecordingModal();
    });
    window.addEventListener("keydown", event => {
      if (event.key === "Escape") closeRecordingModal();
    });

    characterScaleSlider.addEventListener("input", event => {
      if (!activeCharacter) return;
      setCharacterScale(activeCharacter, Number(event.target.value) / 100);
      updateScaleControls();
    });

    scaleDownBtn.addEventListener("click", () => nudgeActiveCharacterScale(-0.05));
    scaleUpBtn.addEventListener("click", () => nudgeActiveCharacterScale(0.05));
    scaleResetBtn.addEventListener("click", () => {
      if (!activeCharacter) return;
      setCharacterScale(activeCharacter, 1);
      updateScaleControls();
    });

    characters.forEach(character => {
      const state = getCharacterMotionState(character);
      state.walkFrames = MOTION_LIBRARY[character.dataset.key] || { walkLeft: [], walkRight: [] };

      applyFrame(character, FRAME.IDLE);
      scheduleBlink(character);

      const rosterButton = document.createElement("button");
      const triggerKey = getCharacterTriggerKey(character).toUpperCase();
      rosterButton.type = "button";
      rosterButton.className = "character-toggle";
      rosterButton.setAttribute("aria-pressed", character.classList.contains("on-stage") ? "true" : "false");
      rosterButton.setAttribute("aria-label", `Toggle ${character.dataset.name || "character"}. Press ${triggerKey} to select when visible.`);
      const expertHint = character.dataset.expertise ? ` — ${character.dataset.expertise}` : "";
      rosterButton.title = `Press ${triggerKey} to select.${expertHint}`;

      const rosterImage = document.createElement("img");
      rosterImage.alt = "";
      rosterImage.src = getDirectionalSpriteSource(character.dataset.key, FRAME.IDLE, DIRECTION.CENTER);

      const rosterLabel = document.createElement("span");
      rosterLabel.textContent = character.dataset.name || "Character";

      const rosterExpert = document.createElement("small");
      rosterExpert.className = "character-toggle-expert";
      rosterExpert.textContent = character.dataset.expertise || "";

      rosterButton.append(rosterImage, rosterLabel, rosterExpert);
      rosterButton.addEventListener("click", () => toggleCharacterOnStage(character));
      characterRosterButtons.set(character, rosterButton);
      characterRosterGrid.appendChild(rosterButton);

      let pointerId = null;
      let startX = 0;
      let startY = 0;
      let startLeft = 0;
      let startTop = 0;
      let didDrag = false;

      character.addEventListener("pointerenter", () => {
        userPointerSetTalkingCharacter(character);
      });

      character.addEventListener("mouseover", () => {
        userPointerSetTalkingCharacter(character);
      });

      character.addEventListener("pointerdown", event => {
        if (isStoryPlaybackActive) return;
        // Keep touch/pen usable too: pointerdown selects and also makes that character talk.
        setActiveCharacter(character);
        userPointerSetTalkingCharacter(character);

        pointerId = event.pointerId;
        character.setPointerCapture(pointerId);
        character.classList.add("dragging");

        startX = event.clientX;
        startY = event.clientY;
        startLeft = character.offsetLeft;
        startTop = character.offsetTop;
        didDrag = false;
      });

      character.addEventListener("pointermove", event => {
        if (isStoryPlaybackActive) return;
        if (event.pointerId !== pointerId) return;

        const dx = event.clientX - startX;
        const dy = event.clientY - startY;
        if (Math.abs(dx) + Math.abs(dy) > 4) didDrag = true;

        const stage = document.querySelector(".stage");
        const maxLeft = window.innerWidth - character.offsetWidth;
        const maxTop = Math.max(window.innerHeight, stage.offsetHeight) - character.offsetHeight;
        const nextLeft = Math.max(0, Math.min(maxLeft, startLeft + dx));
        const nextTop = Math.max(78, Math.min(maxTop, startTop + dy));

        character.style.left = `${nextLeft}px`;
        character.style.top = `${nextTop}px`;
        saveStageState();

        if (dx < -6) state.dragDirection = DIRECTION.LEFT;
        else if (dx > 6) state.dragDirection = DIRECTION.RIGHT;
        else state.dragDirection = DIRECTION.CENTER;
        state.isWalking = state.dragDirection !== DIRECTION.CENTER;

        lastPointerX = event.clientX;
        updateFacingFromPointer(character, lastPointerX);
        saveStageState();
      });

      character.addEventListener("pointerup", event => {
        if (isStoryPlaybackActive) return;
        if (event.pointerId !== pointerId) return;

        character.classList.remove("dragging");
        character.releasePointerCapture(pointerId);
        pointerId = null;

        state.isWalking = false;
        state.dragDirection = DIRECTION.CENTER;

        updateFacingFromPointer(character, lastPointerX);
        saveStageState();
      });

      character.addEventListener("pointercancel", () => {
        character.classList.remove("dragging");
        pointerId = null;
        state.isWalking = false;
        state.dragDirection = DIRECTION.CENTER;
        saveStageState();
      });

    });

    renderBackgroundLibraryCards();
    fetchBackgroundLibraryFromServer();
    fetchScenePropsAndMount();
    function runAfterEntitlementsRefresh() {
      applyCharacterLimitForTier();
      const qp = new URLSearchParams(window.location.search || "");
      if (qp.get("purchase") === "success") {
        statusTitle.textContent = "Pro activated";
        statusText.textContent = "Payment received. All features are now unlocked.";
      }
    }

    window.refreshToonEntitlements = async function refreshToonEntitlements() {
      const r = await refreshEntitlements();
      if (!r?.skipped) runAfterEntitlementsRefresh();
    };

    /* Deferred auth-gate runs after this script; first refresh skips until a Bearer token exists. */
    refreshEntitlements().then(r => {
      if (!r?.skipped) runAfterEntitlementsRefresh();
    });

    document.body.classList.add("uniform-scale-layout");
    updateUniformUiScale();

    if (!restoreBackgroundState()) loadDefaultBackground();
    applyBackgroundVisualState();
    const restoredStageState = restoreStageState();
    if (!restoredStageState) centerCharacterInRecordingArea(activeCharacter);
    updateRecordPointerPosition(lastPointerX, lastPointerY);
    updateAllFacingFromPointer(lastPointerX);
    updateScaleControls();
    saveStageState();

    window.ToonStoryBridge = {
      isProAccessActive() {
        return proAccessActive;
      },
      fetchWithAuth,
      get characters() {
        return characters;
      },
      getCharacterByKey(key) {
        return characters.find(c => c.dataset.key === key) || null;
      },
      getVisibleOnStage() {
        return characters.filter(c => c.classList.contains("on-stage"));
      },
      getActiveCharacterForChat() {
        if (activeCharacter && activeCharacter.classList.contains("on-stage")) return activeCharacter;
        const vis = characters.filter(c => c.classList.contains("on-stage"));
        return vis[0] || null;
      },
      setCharacterOnStage,
      obtainMicStream,
      getMicStream() {
        return micStream;
      },
      createTutorRecorderStream,
      releaseTutorRecorderTap,
      DIRECTION,
      setFacing,
      setTalkingCharacter,
      setChatExclusiveSpeaker,
      faceCharacterToward,
      playTtsBuffer,
      setActiveCharacter,
      ensureAnalyserOnly,
      async resumeAudioContext() {
        ensureAnalyserOnly();
        if (audioContext && audioContext.state === "suspended") await audioContext.resume();
      },
      startLipSyncLoop,
      stopLipSyncLoop,
      setStatus(title, detail) {
        if (statusTitle) statusTitle.textContent = title;
        if (statusText) statusText.textContent = detail;
      },
      setStageSubtitle,
      setStoryPlaybackActive,
      generateBackgroundFromChat(prompt) {
        return runBackgroundGenerateWithPrompt(prompt);
      },
      generatePropFromChat(prompt) {
        return runPropGenerateWithPrompt(prompt);
      }
    };

    window.addEventListener("beforeunload", () => {
      blinkTimers.forEach(clearTimeout);
      stopLipSyncLoop();
      stopPropPhysicsLoop();
      stopRecorderDrawLoop();
      if (micStream) micStream.getTracks().forEach(track => track.stop());
      document.body.classList.remove("hide-recording-area-pointer");
      if (recordingStream) recordingStream.getTracks().forEach(track => track.stop());
      if (recordingObjectUrl) URL.revokeObjectURL(recordingObjectUrl);
      backgroundImages.forEach(item => URL.revokeObjectURL(item.url));
      if (audioContext) audioContext.close();
    });

    requestAnimationFrame(() => {
      updateUniformUiScale();
      updateAllFacingFromPointer(lastPointerX);
    });
