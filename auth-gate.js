import { initializeApp, getApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithRedirect,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

function isLoginPage() {
  const p = (window.location.pathname || "").replace(/\\/g, "/").toLowerCase();
  return p.endsWith("/login.html") || p === "/login.html" || p.endsWith("login.html");
}

const BYPASS =
  !firebaseConfig ||
  !firebaseConfig.apiKey ||
  firebaseConfig.apiKey === "REPLACE_ME" ||
  firebaseConfig.projectId === "REPLACE_ME";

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

/** After Google redirect, strip OAuth params so the address bar is a normal app URL. */
function cleanAuthRedirectUrl() {
  try {
    if (!window.location.search && !window.location.hash) return;
    history.replaceState(null, "", `${window.location.origin}${window.location.pathname}`);
  } catch (_) {
    /* ignore */
  }
}

function getFirebaseApp() {
  if (getApps().length) return getApp();
  return initializeApp(firebaseConfig);
}

function setSignOutVisible(on) {
  const btn = $("firebaseSignOutBtn");
  if (btn) btn.hidden = !on;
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
    if (isLoginPage()) {
      goApp();
    }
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
    if (isLoginPage()) {
      goApp();
    }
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

function goApp() {
  clearLoginPageClass();
  const target = appHomeUrl();
  window.location.replace(target);
  // In some Electron auth flows, the first replace can be swallowed during
  // auth-state transition; force a second navigation if we're still on login.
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

/** App defines this after load; call once Firebase user + token are ready (inline script runs before this module). */
async function refreshToonEntitlementsAfterAuth() {
  if (typeof window.refreshToonEntitlements !== "function") return;
  try {
    await window.refreshToonEntitlements();
  } catch (e) {
    console.warn("[auth] refreshToonEntitlements failed:", e?.message || e);
  }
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

async function main() {
  if (BYPASS) {
    clearLoginPageClass();
    setSignOutVisible(false);
    if (isLoginPage()) {
      window.location.replace(appHomeUrl());
      return;
    }
    console.warn(
      "[auth] firebase-config.js still has REPLACE_ME — auth is disabled. Add your Firebase web config to require sign-in."
    );
    return;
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

void main();
