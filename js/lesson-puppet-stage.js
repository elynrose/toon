/**
 * Lesson runner: same puppet behavior as the main stage (facing from pointer X, TTS lip-sync).
 * Depends on global SPRITES from characters.js.
 */
(function () {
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

  let characterEl = null;
  let talkingCharacter = null;
  let audioContext = null;
  let analyser = null;
  let timeData = null;
  let lipSyncRunning = false;
  let animationFrame = null;
  let smoothedLevel = 0;
  let blinkTimers = [];
  let activeBlinking = false;
  let lastPointerX = window.innerWidth / 2;
  let currentBufferSource = null;
  let pointerTracking = false;

  function getCharacterMotionState(character) {
    if (!character._lessonMotionState) {
      character._lessonMotionState = {
        facing: DIRECTION.CENTER,
        isWalking: false,
        walkCycleIndex: 0,
        scale: 1,
        zIndex: 5
      };
    }
    return character._lessonMotionState;
  }

  function getDirectionalSpriteSource(key, frame, facing) {
    const lib = typeof SPRITES !== "undefined" ? SPRITES[key] : null;
    if (!lib || !lib[facing] || !lib[facing][frame]) {
      return `characters/${key}/${facing}/${frame}.png`;
    }
    return lib[facing][frame];
  }

  function applyFrame(character, frame) {
    if (!character) return;
    const key = character.dataset.key;
    const img = character.querySelector(".sprite");
    const state = getCharacterMotionState(character);
    character.dataset.currentFrame = frame;
    if (img) {
      if (img.crossOrigin !== "anonymous") img.crossOrigin = "anonymous";
      img.src = getDirectionalSpriteSource(key, frame, state.facing);
    }
  }

  function setFacing(character, facing) {
    const state = getCharacterMotionState(character);
    if (state.facing === facing) return;
    state.facing = facing;
    applyFrame(character, character.dataset.currentFrame || FRAME.IDLE);
  }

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

  function updateFacingFromPointer(character, pointerX) {
    if (!character || !character.classList.contains("on-stage")) return;
    const rect = getCharacterFacingAnchorRect(character);
    if (rect.width < 4) return;
    const centerX = rect.left + rect.width / 2;
    const neutralZone = Math.min(42, rect.width * 0.18);
    let facing = DIRECTION.CENTER;
    if (pointerX < centerX - neutralZone) facing = DIRECTION.LEFT;
    else if (pointerX > centerX + neutralZone) facing = DIRECTION.RIGHT;
    setFacing(character, facing);
  }

  function showIdleForInactiveCharacters() {
    /* Single lesson puppet; nothing else to idle. */
  }

  function updateTalkingFrame(level) {
    if (!talkingCharacter) return;
    if (activeBlinking) return;
    let frame = FRAME.IDLE;
    if (level > 0.08 && level <= 0.22) frame = FRAME.TALK_SMALL;
    else if (level > 0.22 && level <= 0.46) frame = FRAME.TALK_MEDIUM;
    else if (level > 0.46) frame = FRAME.TALK_WIDE;
    applyFrame(talkingCharacter, frame);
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
    animationFrame = requestAnimationFrame(animateLipSync);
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
  }

  function clearBlinkTimers() {
    blinkTimers.forEach(t => clearTimeout(t));
    blinkTimers = [];
  }

  function scheduleBlink(character) {
    const delay = 1800 + Math.random() * 2800;
    const timer = setTimeout(() => {
      const isActive = character === talkingCharacter;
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

  function onPointerMove(event) {
    lastPointerX = event.clientX;
    if (characterEl && characterEl.classList.contains("lesson-puppet-dragging")) return;
    if (characterEl) updateFacingFromPointer(characterEl, lastPointerX);
  }

  function onResize() {
    if (characterEl) updateFacingFromPointer(characterEl, lastPointerX);
  }

  function stopCurrentTtsSource() {
    if (currentBufferSource) {
      try {
        currentBufferSource.stop(0);
      } catch (_) {
        /* ignore */
      }
      try {
        currentBufferSource.disconnect();
      } catch (_) {
        /* ignore */
      }
      currentBufferSource = null;
    }
  }

  window.LessonPuppetStage = {
    bindCharacter(el) {
      characterEl = el || null;
      talkingCharacter = characterEl;
    },

    setCharacterKey(key, displayName) {
      if (!characterEl) return;
      clearBlinkTimers();
      characterEl.dataset.key = String(key || "milo");
      characterEl.dataset.name = String(displayName || characterEl.dataset.key || "Teacher");
      talkingCharacter = characterEl;
      getCharacterMotionState(characterEl).facing = DIRECTION.CENTER;
      applyFrame(characterEl, FRAME.IDLE);
      scheduleBlink(characterEl);
      requestAnimationFrame(() => updateFacingFromPointer(characterEl, lastPointerX));
    },

    resumeAudio() {
      try {
        ensureAnalyserOnly();
        if (audioContext && audioContext.state === "suspended") void audioContext.resume();
      } catch (_) {
        /* ignore */
      }
    },

    stopTts() {
      stopCurrentTtsSource();
      stopLipSyncLoop();
      smoothedLevel = 0;
      if (characterEl) applyFrame(characterEl, FRAME.IDLE);
    },

    startPointerTracking() {
      if (pointerTracking) return;
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("resize", onResize, { passive: true });
      pointerTracking = true;
    },

    stopPointerTracking() {
      if (!pointerTracking) return;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      pointerTracking = false;
    },

    /**
     * Decode and play MP3/WAV from /api/tts; drives lip-sync via analyser (same idea as app-stage playTtsBuffer).
     */
    syncFacingFromLastPointer() {
      if (characterEl) updateFacingFromPointer(characterEl, lastPointerX);
    },

    async playTtsArrayBuffer(arrayBuffer) {
      if (!characterEl) return;
      stopCurrentTtsSource();
      ensureAnalyserOnly();
      if (audioContext.state === "suspended") {
        try {
          await audioContext.resume();
        } catch (_) {
          /* ignore */
        }
      }

      const copy = arrayBuffer.slice(0);
      let audioBuffer;
      try {
        audioBuffer = await audioContext.decodeAudioData(copy);
      } catch {
        stopLipSyncLoop();
        applyFrame(characterEl, FRAME.IDLE);
        return;
      }

      talkingCharacter = characterEl;
      startLipSyncLoop();

      return new Promise((resolve, reject) => {
        const src = audioContext.createBufferSource();
        currentBufferSource = src;
        src.buffer = audioBuffer;
        src.connect(analyser);
        src.connect(audioContext.destination);
        src.onended = () => {
          try {
            src.disconnect();
          } catch (_) {
            /* ignore */
          }
          if (currentBufferSource === src) currentBufferSource = null;
          stopLipSyncLoop();
          smoothedLevel = 0;
          if (characterEl) applyFrame(characterEl, FRAME.IDLE);
          resolve();
        };
        try {
          src.start(0);
        } catch (e) {
          currentBufferSource = null;
          stopLipSyncLoop();
          if (characterEl) applyFrame(characterEl, FRAME.IDLE);
          reject(e);
        }
      });
    }
  };
})();
