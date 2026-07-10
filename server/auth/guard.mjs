/**
 * Server-side auth guards. When Firebase Admin credentials are configured (or
 * STRICT_AUTH=1 / AUTH_MODE=required), mutating routes require a valid Firebase ID token.
 */
import { readFirebaseAdminCredentialFromEnv, verifyUserFromRequest } from "./firebase-user.mjs";

export function isFirebaseAdminConfigured() {
  return Boolean(readFirebaseAdminCredentialFromEnv());
}

/**
 * @returns {"off" | "optional" | "required"}
 */
export function resolveAuthMode() {
  const explicit = String(process.env.AUTH_MODE || "").trim().toLowerCase();
  if (explicit === "off" || explicit === "none" || explicit === "disabled" || explicit === "0") {
    return "off";
  }
  if (explicit === "optional") return "optional";
  if (
    explicit === "required" ||
    explicit === "on" ||
    explicit === "strict" ||
    explicit === "1"
  ) {
    return "required";
  }

  const relaxed = String(process.env.AUTH_RELAXED || "").trim().toLowerCase();
  if (relaxed === "1" || relaxed === "true" || relaxed === "yes") return "off";

  const strict = String(process.env.STRICT_AUTH || "").trim().toLowerCase();
  if (strict === "1" || strict === "true" || strict === "yes") return "required";

  return "optional";
}

export function isStrictAuthEnabled() {
  const mode = resolveAuthMode();
  if (mode === "off") return false;
  if (mode === "required") return true;
  return isFirebaseAdminConfigured();
}

/** When true, Pro/Stripe is not required for AI generation routes (typical self-host without billing). */
export function isEntitlementsRelaxed() {
  const env = String(process.env.ENTITLEMENTS_RELAXED || "").trim().toLowerCase();
  if (env === "1" || env === "true" || env === "yes") return true;
  if (env === "0" || env === "false" || env === "no") return false;
  return !String(process.env.STRIPE_SECRET_KEY || "").trim();
}

export function isPackagedApp() {
  return String(process.env.TOON_PACKAGED || "").trim() === "1";
}

export function isProductionHealth() {
  return String(process.env.NODE_ENV || "").trim().toLowerCase() === "production";
}

/** @returns {Promise<import("firebase-admin/auth").DecodedIdToken | null>} */
export async function requireAuthenticatedUser(req) {
  if (!isStrictAuthEnabled()) return null;
  return verifyUserFromRequest(req);
}
