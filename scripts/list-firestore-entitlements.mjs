/**
 * Lists `entitlements` documents in Firestore (same collection as story-server).
 *
 * Requires one of:
 *   - FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON in .env (service account JSON string), or
 *   - GOOGLE_APPLICATION_CREDENTIALS=path/to/serviceAccount.json (path relative to repo root or absolute), or
 *   - Pass path as first argument: node scripts/list-firestore-entitlements.mjs C:\\path\\to\\key.json
 *
 * Note: `firebase login` alone is not enough — Firestore reads need a service account (Console → IAM → service accounts).
 *
 * Usage: npm run firestore:entitlements
 */
import dotenv from "dotenv";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
dotenv.config({ path: path.join(root, ".env") });

function parseAccountJson(raw) {
  const parsed = JSON.parse(raw);
  if (parsed?.private_key) {
    parsed.private_key = String(parsed.private_key).replace(/\\n/g, "\n");
  }
  return parsed;
}

function loadServiceAccount() {
  const argvPath = String(process.argv[2] || "").trim();
  if (argvPath) {
    const filePath = path.isAbsolute(argvPath) ? argvPath : path.join(root, argvPath);
    if (!existsSync(filePath)) {
      throw new Error(`Credential file not found: ${filePath}`);
    }
    return parseAccountJson(readFileSync(filePath, "utf8"));
  }

  const raw = String(process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON || "").trim();
  if (raw) {
    return parseAccountJson(raw);
  }
  const gac = String(process.env.GOOGLE_APPLICATION_CREDENTIALS || "").trim();
  if (!gac) return null;
  const filePath = path.isAbsolute(gac) ? gac : path.join(root, gac);
  if (!existsSync(filePath)) {
    throw new Error(`GOOGLE_APPLICATION_CREDENTIALS file not found: ${filePath}`);
  }
  return parseAccountJson(readFileSync(filePath, "utf8"));
}

function serializeFirestoreField(v) {
  if (v && typeof v.toDate === "function") return v.toDate().toISOString();
  return v;
}

function pick(d, keys) {
  const o = {};
  for (const k of keys) {
    if (d[k] !== undefined) o[k] = serializeFirestoreField(d[k]);
  }
  return o;
}

async function main() {
  let sa;
  try {
    sa = loadServiceAccount();
  } catch (e) {
    console.error(e.message || e);
    process.exit(1);
  }
  if (!sa) {
    console.error(
      "No Firebase Admin credentials. Set FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON in .env or GOOGLE_APPLICATION_CREDENTIALS to a service account JSON file path."
    );
    process.exit(1);
  }

  const projectId = sa.project_id || "(unknown)";
  if (!getApps().length) {
    initializeApp({ credential: cert(sa) });
  }
  const db = getFirestore();
  const snap = await db.collection("entitlements").get();

  console.log(`Project: ${projectId}`);
  console.log(`Collection: entitlements (${snap.size} document(s))\n`);

  if (snap.empty) {
    return;
  }

  const fields = [
    "active",
    "source",
    "accessRevoked",
    "manualInactive",
    "activatedAt",
    "updatedAt",
    "stripeCustomerId",
    "stripeSubscriptionId",
    "stripeCheckoutSessionId"
  ];

  for (const doc of snap.docs) {
    const data = doc.data() || {};
    const row = { uid: doc.id, ...pick(data, fields) };
    console.log(JSON.stringify(row, null, 0));
  }
}

void main().catch(e => {
  console.error(e?.message || e);
  process.exit(1);
});
