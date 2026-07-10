import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal"
]);

function isPrivateIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isFinite(n))) return false;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateIpv6(ip) {
  const normalized = String(ip || "").toLowerCase();
  if (!normalized) return false;
  if (normalized === "::1") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  if (normalized.startsWith("fe80")) return true;
  return false;
}

function isPrivateIp(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateIpv4(ip);
  if (kind === 6) return isPrivateIpv6(ip);
  return false;
}

/**
 * Reject download URLs that could target loopback, RFC1918, or link-local hosts (SSRF).
 * @param {string} rawUrl
 */
export async function assertSafePublicDownloadUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("Invalid download URL.");
  }
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid download URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http(s) download URLs are allowed.");
  }
  const host = String(parsed.hostname || "").trim().toLowerCase();
  if (!host) throw new Error("Invalid download URL host.");
  if (BLOCKED_HOSTNAMES.has(host)) {
    throw new Error("Download URL host is not allowed.");
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Download URL must use a public address.");
    return url;
  }
  let addresses = [];
  try {
    addresses = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error("Could not resolve download URL host.");
  }
  if (!addresses.length) throw new Error("Could not resolve download URL host.");
  for (const entry of addresses) {
    if (isPrivateIp(entry.address)) {
      throw new Error("Download URL resolves to a private address.");
    }
  }
  return url;
}
