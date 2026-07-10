function normalizedPathname() {
  const raw = (window.location.pathname || "").replace(/\\/g, "/").toLowerCase();
  if (raw.length > 1 && raw.endsWith("/")) return raw.slice(0, -1);
  return raw;
}

function isLoginPage() {
  const p = normalizedPathname();
  return p === "/login" || p.endsWith("/login.html") || p === "/login.html";
}

function isConfigPlaceholder(cfg) {
  return (
    !cfg ||
    !cfg.apiKey ||
    cfg.apiKey === "REPLACE_ME" ||
    cfg.projectId === "REPLACE_ME"
  );
}

function appHomeUrl() {
  return new URL("/app.html", window.location.href).href;
}

function loginPageUrl() {
  return new URL("login.html", window.location.href).href;
}

function $(id) {
  return document.getElementById(id);
}

function setError(msg) {
  const el = $("firebaseAuthError");
  if (!el) return;
  if (!msg) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = msg;
}

function clearLoginPageClass() {
  document.documentElement.classList.remove("firebase-auth-login-page");
}

function setLoginPageClass() {
  document.documentElement.classList.add("firebase-auth-login-page");
}

function cleanAuthRedirectUrl() {
  try {
    if (!window.location.search && !window.location.hash) return;
    history.replaceState(null, "", `${window.location.origin}${window.location.pathname}`);
  } catch (_) {
    /* ignore */
  }
}

function setSignOutVisible(on) {
  const btn = $("firebaseSignOutBtn");
  if (btn) btn.hidden = !on;
}

function goApp() {
  clearLoginPageClass();
  const target = appHomeUrl();
  window.location.replace(target);
  window.setTimeout(() => {
    if (isLoginPage()) {
      window.location.href = `${target}?from=login&ts=${Date.now()}`;
    }
  }, 250);
}

function goLogin() {
  if (isLoginPage()) return;
  window.location.replace(loginPageUrl());
}

async function refreshToonEntitlementsAfterAuth() {
  if (typeof window.refreshToonEntitlements !== "function") return;
  try {
    await window.refreshToonEntitlements();
  } catch (e) {
    console.warn("[auth] refreshToonEntitlements failed:", e?.message || e);
  }
}

function exposeAuthBypassHelpers() {
  window.getFirebaseIdToken = async function getFirebaseIdToken() {
    return "";
  };
  window.getFirebaseUserInfo = function getFirebaseUserInfo() {
    return null;
  };
}

async function resolveClientAuthMode() {
  const fromDom = document.documentElement.dataset.qanvazAuthMode;
  if (fromDom === "off") return "off";

  const cached = window.__QANVAZ_WEB_CONFIG?.authMode;
  if (cached) return cached;

  try {
    const r = await fetch(new URL("web-config.json", document.baseURI || window.location.href).href, {
      cache: "no-store"
    });
    if (r.ok) {
      const cfg = await r.json();
      if (cfg?.authMode) return cfg.authMode;
    }
  } catch (_) {
    /* ignore */
  }

  return "optional";
}

function showPackagedAuthRequired() {
  clearLoginPageClass();
  setSignOutVisible(false);
  const msg =
    "This build requires Firebase sign-in. Copy firebase-config.example.js to firebase-config.js, add your Firebase web app config, rebuild with WEB_AUTH_MODE=required, and try again.";
  setError(msg);
  const main = document.querySelector("main") || document.body;
  if (main && !document.getElementById("packagedAuthBlock")) {
    const block = document.createElement("div");
    block.id = "packagedAuthBlock";
    block.setAttribute("role", "alert");
    block.style.cssText =
      "max-width:42rem;margin:2rem auto;padding:1.25rem 1.5rem;border-radius:12px;background:#fef2f2;border:1px solid #fecaca;color:#7f1d1d;font:600 1rem/1.5 system-ui,sans-serif;";
    block.textContent = msg;
    main.prepend(block);
  }
  console.error("[auth] Packaged build cannot run without a real firebase-config.js.");
}

async function isPackagedAppBuild() {
  try {
    const storyRoot =
      window.QanvazStoryApi?.resolveStoryApiRoot?.() || "http://127.0.0.1:3847";
    const r = await fetch(`${String(storyRoot).replace(/\/+$/, "")}/api/app-meta`, {
      cache: "no-store"
    });
    if (!r.ok) return false;
    const data = await r.json();
    return Boolean(data?.packaged);
  } catch {
    return false;
  }
}

function runAuthBypass(webMode) {
  exposeAuthBypassHelpers();
  clearLoginPageClass();
  setSignOutVisible(false);
  if (isLoginPage()) {
    window.location.replace(appHomeUrl());
    return;
  }
  void refreshToonEntitlementsAfterAuth();
  if (webMode === "off") {
    console.info("[auth] Login disabled (WEB_AUTH_MODE=off).");
  } else {
    console.warn(
      "[auth] Firebase not configured — login skipped. Set WEB_AUTH_MODE=required and add firebase-config.js to require sign-in."
    );
  }
}

async function runFirebaseAuth() {
  const [{ initializeApp, getApp, getApps }, firebaseAuth, { firebaseConfig }] =
    await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
      import("./firebase-config.js")
    ]);

  const {
    getAuth,
    getRedirectResult,
    GoogleAuthProvider,
    onAuthStateChanged,
    signInWithRedirect,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut
  } = firebaseAuth;

  function getFirebaseApp() {
    if (getApps().length) return getApp();
    return initializeApp(firebaseConfig);
  }

  async function tryGoogle(auth) {
    setError("");
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const preferRedirect = window.location.protocol === "file:";
    try {
      let result = null;
      if (!preferRedirect) {
        result = await signInWithPopup(auth, provider);
      }
      if (result?.user && isLoginPage()) {
        goApp();
        return;
      }
      if (!result?.user) {
        await signInWithRedirect(auth, provider);
      }
    } catch (e) {
      const code = e?.code || "";
      if (code === "auth/popup-blocked" || code === "auth/cancelled-popup-request") {
        await signInWithRedirect(auth, provider);
        return;
      }
      setError(e?.message || String(e));
    }
  }

  async function tryEmailSignIn(auth) {
    setError("");
    const email = String($("firebaseEmail")?.value || "").trim();
    const password = String($("firebasePassword")?.value || "");
    if (!email || !password) {
      setError("Enter email and password.");
      return;
    }
    try {
      await signInWithEmailAndPassword(auth, email, password);
      if (isLoginPage()) goApp();
    } catch (e) {
      setError(e?.message || String(e));
    }
  }

  async function tryEmailSignUp(auth) {
    setError("");
    const email = String($("firebaseEmail")?.value || "").trim();
    const password = String($("firebasePassword")?.value || "");
    if (!email || !password) {
      setError("Enter email and password (password at least 6 characters).");
      return;
    }
    try {
      await createUserWithEmailAndPassword(auth, email, password);
      if (isLoginPage()) goApp();
    } catch (e) {
      setError(e?.message || String(e));
    }
  }

  function wireLoginUi(auth) {
    $("firebaseGoogleBtn")?.addEventListener("click", () => void tryGoogle(auth));
    $("firebaseEmailSignInBtn")?.addEventListener("click", () => void tryEmailSignIn(auth));
    $("firebaseEmailSignUpBtn")?.addEventListener("click", () => void tryEmailSignUp(auth));
  }

  function wireAppUi(auth) {
    $("firebaseSignOutBtn")?.addEventListener("click", async () => {
      try {
        await signOut(auth);
      } catch (e) {
        const msg = e?.message || String(e);
        setError(msg);
        window.alert(`Could not log out: ${msg}`);
      }
    });
  }

  function exposeAuthHelpers(auth) {
    window.getFirebaseIdToken = async function getFirebaseIdToken() {
      const user = auth.currentUser;
      if (!user) return "";
      return user.getIdToken();
    };
    window.getFirebaseUserInfo = function getFirebaseUserInfo() {
      const user = auth.currentUser;
      if (!user) return null;
      return {
        uid: user.uid,
        email: user.email || ""
      };
    };
  }

  async function runLoginPage(auth) {
    setLoginPageClass();

    try {
      const redirectResult = await getRedirectResult(auth);
      if (redirectResult?.user) {
        setError("");
        cleanAuthRedirectUrl();
        goApp();
        return;
      }
    } catch (e) {
      setError(e?.message || String(e));
    }

    await auth.authStateReady();
    if (auth.currentUser) {
      goApp();
      return;
    }
    wireLoginUi(auth);

    onAuthStateChanged(auth, user => {
      if (user) {
        setError("");
        cleanAuthRedirectUrl();
        goApp();
      }
    });
  }

  async function runAppPage(auth) {
    clearLoginPageClass();

    try {
      const redirectResult = await getRedirectResult(auth);
      if (redirectResult?.user) {
        setSignOutVisible(true);
        setError("");
        cleanAuthRedirectUrl();
      }
    } catch (e) {
      console.warn("[auth] getRedirectResult on app page:", e);
    }

    await auth.authStateReady();
    wireAppUi(auth);

    if (!auth.currentUser) {
      goLogin();
      return;
    }

    setSignOutVisible(true);
    void refreshToonEntitlementsAfterAuth();

    onAuthStateChanged(auth, user => {
      if (user) {
        setSignOutVisible(true);
        setError("");
        cleanAuthRedirectUrl();
        void refreshToonEntitlementsAfterAuth();
      } else {
        setSignOutVisible(false);
        goLogin();
      }
    });
  }

  const app = getFirebaseApp();
  const auth = getAuth(app);
  exposeAuthHelpers(auth);

  if (isLoginPage()) {
    await runLoginPage(auth);
  } else {
    await runAppPage(auth);
  }
}

async function main() {
  const webMode = await resolveClientAuthMode();

  if (webMode === "off") {
    runAuthBypass("off");
    return;
  }

  const { firebaseConfig } = await import("./firebase-config.js");

  if (webMode === "optional" && isConfigPlaceholder(firebaseConfig)) {
    runAuthBypass("optional");
    return;
  }

  if (isConfigPlaceholder(firebaseConfig)) {
    if (webMode === "required" && (await isPackagedAppBuild())) {
      showPackagedAuthRequired();
      return;
    }
    if (webMode === "required") {
      if (isLoginPage()) {
        setError("Firebase is not configured. Add firebase-config.js and rebuild.");
      } else {
        goLogin();
      }
      return;
    }
    runAuthBypass("optional");
    return;
  }

  await runFirebaseAuth();
}

void main();
