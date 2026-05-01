/**
 * Whether process env forces offline/local AI (used by Settings UI + runtime).
 * `env` defaults to process.env; inject a plain object in tests.
 */
export function envForcesOfflineAi(env = process.env) {
  const raw = String(
    env.OFFLINE_AI ?? env.offline_ai ?? env.LOCAL_AI_MODE ?? ""
  ).trim();
  if (!raw) return false;
  const x = raw.toLowerCase();
  if (["1", "true", "yes", "on", "local"].includes(x)) return true;
  if (["0", "false", "no", "off", "cloud"].includes(x)) return false;
  return /^1|true|local$/i.test(raw);
}
