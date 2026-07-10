/**
 * First-visit welcome tours and Tips button for the main stage and Lessons pages.
 */
(function () {
  const STORAGE = {
    stage: "qanvaz.onboarding.stage.v1",
    lessons: "qanvaz.onboarding.lessons.v1",
  };

  const STAGE_STEPS = [
    {
      icon: "👋",
      title: "Welcome to Qanvaz!",
      body: "You are the director. Make cartoon friends talk, move, and learn about AI together.",
    },
    {
      icon: "🎭",
      title: "Your stage",
      body: "Click a character to pick them. Drag to move. Open Characters on the right to show friends or change their size with + and −.",
    },
    {
      icon: "🎤",
      title: "Make them talk",
      body: "Tap Start mic at the top. Then move your mouse over a character — their mouth moves with your voice!",
    },
    {
      icon: "💬",
      title: "Ask questions",
      body: 'Open Chat (speech bubble on the right). Type something like "Milo, what is AI?" Or turn Ask: On to speak your question out loud.',
    },
    {
      icon: "🎨",
      title: "Tools on the right",
      body: "Record = make a video. Props & Backgrounds = decorate. Story = characters act out your idea. Try Lessons for guided classes! AI pictures and stories need a grown-up to add an OpenAI key in Settings (top bar).",
    },
  ];

  const LESSONS_STEPS = [
    {
      icon: "📚",
      title: "Pick a lesson",
      body: "Tap a course card. A teacher character will explain things step by step — about 15 to 20 minutes.",
    },
    {
      icon: "▶️",
      title: "Listen and tap Next",
      body: "Tap Next when you are ready for the next part. No sound? Tap Play voice. Answer quiz questions when they appear!",
    },
    {
      icon: "🎭",
      title: "Move your teacher",
      body: "Drag the character on the preview stage. Open Character & background to change who teaches or what the scene looks like.",
    },
    {
      icon: "↩️",
      title: "Back to the big stage",
      body: "Tap Back to stage anytime to play with all characters, the mic, and recording on the main screen.",
    },
  ];

  function readSeen(key) {
    try {
      return localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  }

  function writeSeen(key) {
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
  }

  function ensureDialog() {
    let dialog = document.getElementById("kidsOnboardingDialog");
    if (dialog) return dialog;

    dialog = document.createElement("dialog");
    dialog.id = "kidsOnboardingDialog";
    dialog.className = "kids-onboarding-dialog";
    dialog.setAttribute("aria-labelledby", "kidsOnboardingTitle");
    dialog.innerHTML = [
      '<form method="dialog" class="kids-onboarding-inner">',
      '  <div class="kids-onboarding-icon" aria-hidden="true"></div>',
      '  <h2 id="kidsOnboardingTitle" class="kids-onboarding-title"></h2>',
      '  <p class="kids-onboarding-body"></p>',
      '  <div class="kids-onboarding-dots" aria-hidden="true"></div>',
      '  <div class="kids-onboarding-actions">',
      '    <button type="button" class="secondary kids-onboarding-back">Back</button>',
      '    <button type="button" class="secondary kids-onboarding-skip">Skip</button>',
      '    <button type="button" class="kids-onboarding-next">Next</button>',
      "  </div>",
      "</form>",
    ].join("\n");
    document.body.appendChild(dialog);
    return dialog;
  }

  function buildTour(steps, storageKey) {
    const dialog = ensureDialog();
    const iconEl = dialog.querySelector(".kids-onboarding-icon");
    const titleEl = dialog.querySelector(".kids-onboarding-title");
    const bodyEl = dialog.querySelector(".kids-onboarding-body");
    const dotsEl = dialog.querySelector(".kids-onboarding-dots");
    const backBtn = dialog.querySelector(".kids-onboarding-back");
    const skipBtn = dialog.querySelector(".kids-onboarding-skip");
    const nextBtn = dialog.querySelector(".kids-onboarding-next");
    let index = 0;
    let onFinish = null;

    dotsEl.innerHTML = steps
      .map(function (_, i) {
        return '<span class="kids-onboarding-dot"></span>';
      })
      .join("");

    function renderStep() {
      const step = steps[index];
      iconEl.textContent = step.icon || "";
      titleEl.textContent = step.title;
      bodyEl.textContent = step.body;
      backBtn.hidden = index === 0;
      skipBtn.hidden = index === steps.length - 1;
      nextBtn.textContent = index === steps.length - 1 ? "Got it!" : "Next";
      dotsEl.querySelectorAll(".kids-onboarding-dot").forEach(function (dot, i) {
        dot.classList.toggle("is-active", i === index);
      });
    }

    function closeTour(markSeen) {
      if (markSeen) writeSeen(storageKey);
      if (typeof onFinish === "function") onFinish();
      onFinish = null;
      if (dialog.open) dialog.close();
    }

    backBtn.onclick = function () {
      if (index > 0) {
        index -= 1;
        renderStep();
      }
    };

    skipBtn.onclick = function () {
      closeTour(true);
    };

    nextBtn.onclick = function () {
      if (index < steps.length - 1) {
        index += 1;
        renderStep();
        return;
      }
      closeTour(true);
    };

    dialog.addEventListener("cancel", function (e) {
      e.preventDefault();
      closeTour(true);
    });

    return {
      open: function (options) {
        options = options || {};
        if (!options.force && readSeen(storageKey)) return;
        index = 0;
        onFinish = options.onFinish || null;
        renderStep();
        if (!dialog.open) {
          if (typeof dialog.showModal === "function") dialog.showModal();
          else dialog.setAttribute("open", "");
        }
      },
      openAlways: function (options) {
        options = options || {};
        options.force = true;
        this.open(options);
      },
    };
  }

  const stageTour = buildTour(STAGE_STEPS, STORAGE.stage);
  const lessonsTour = buildTour(LESSONS_STEPS, STORAGE.lessons);

  function wireTipsButton(tour) {
    const btn = document.getElementById("kidsTipsBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      tour.openAlways();
    });
  }

  function initStage() {
    if (!document.querySelector(".app-workbench")) return;
    wireTipsButton(stageTour);
    if (!readSeen(STORAGE.stage)) {
      window.setTimeout(function () {
        stageTour.open();
      }, 400);
    }
  }

  function initLessons() {
    if (!document.body.classList.contains("lessons-page")) return;
    wireTipsButton(lessonsTour);
    if (!readSeen(STORAGE.lessons)) {
      window.setTimeout(function () {
        lessonsTour.open();
      }, 400);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      initStage();
      initLessons();
    });
  } else {
    initStage();
    initLessons();
  }

  window.QanvazKidsOnboarding = {
    openStageTips: function () {
      stageTour.openAlways();
    },
    openLessonsTips: function () {
      lessonsTour.openAlways();
    },
  };
})();
