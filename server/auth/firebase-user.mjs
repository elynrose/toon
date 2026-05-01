/**
 * Firebase Admin initialization (credentials from env / JSON file) and ID token verification.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initializeApp as initializeFirebaseAdminApp, cert } from "firebase-admin/app";
import { getAuth as getFirebaseAdminAuth } from "firebase-admin/auth";

const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SERVER_DIR, "..", "..");

let firebaseAdminApp = null;

export function parseServiceAccountJson(raw) {
  const parsed = JSON.parse(raw);
  if (parsed?.private_key) {
    parsed.private_key = String(parsed.private_key).replace(/\\n/g, "\n");
  }
  return parsed;
}

export function readFirebaseAdminCredentialFromEnv() {
  const rawJson = String(process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON || "").trim();
  if (rawJson) {
    try {
      return parseServiceAccountJson(rawJson);
    } catch {
      const err = new Error("FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON is not valid JSON.");
      err.status = 500;
      throw err;
    }
  }
  const gac = String(process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim();
  if (!gac) return null;
  const filePath = path.isAbsolute(gac) ? gac : path.join(PROJECT_ROOT, gac);
  try {
    return parseServiceAccountJson(readFileSync(filePath, "utf8"));
  } catch (e) {
    const err = new Error(`Could not read GOOGLE_APPLICATION_CREDENTIALS (${filePath}): ${e.message}`);
    err.status = 500;
    throw err;
  }
}

export function getFirebaseAdminApp() {
  if (firebaseAdminApp) return firebaseAdminApp;
  const serviceAccount = readFirebaseAdminCredentialFromEnv();
  firebaseAdminApp = serviceAccount
    ? initializeFirebaseAdminApp({ credential: cert(serviceAccount) })
    : initializeFirebaseAdminApp();
  return firebaseAdminApp;
}

export async function verifyUserFromRequest(req) {
  const authz = String(req.headers.authorization || "");
  const m = authz.match(/^Bearer\s+(.+)$/i);
  if (!m) {
    const err = new Error("Authorization token required.");
    err.status = 401;
    throw err;
  }
  const token = String(m[1] || "").trim();
  if (!token) {
    const err = new Error("Authorization token required.");
    err.status = 401;
    throw err;
  }
  const app = getFirebaseAdminApp();
  const auth = getFirebaseAdminAuth(app);
  try {
    return await auth.verifyIdToken(token);
  } catch {
    const err = new Error("Invalid authentication token.");
    err.status = 401;
    throw err;
  }
}
