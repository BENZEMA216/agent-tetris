/**
 * Stateless signed state-token codec (Web Crypto HMAC-SHA256).
 * Works natively in Cloudflare Workers and Node.js >= 20 with zero dependencies.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function importHmacKey(secret) {
  return globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function signState(state, secret = "agent-tetris-default-demo-key") {
  const payloadB64 = toBase64Url(enc.encode(JSON.stringify(state)));
  const key = await importHmacKey(secret);
  const sigBuf = await globalThis.crypto.subtle.sign("HMAC", key, enc.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

export async function verifyState(token, secret = "agent-tetris-default-demo-key") {
  if (typeof token !== "string" || !token.includes(".")) {
    return { ok: false, reason: "malformed" };
  }
  const parts = token.split(".");
  if (parts.length !== 2) return { ok: false, reason: "malformed" };
  const [payloadB64, sigB64] = parts;
  try {
    const key = await importHmacKey(secret);
    const sigBytes = fromBase64Url(sigB64);
    const valid = await globalThis.crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(payloadB64));
    if (!valid) return { ok: false, reason: "tampered" };
    const state = JSON.parse(dec.decode(fromBase64Url(payloadB64)));
    if (!state || typeof state !== "object" || typeof state.board !== "string" || state.board.length !== 200) {
      return { ok: false, reason: "invalid_schema" };
    }
    return { ok: true, state };
  } catch {
    return { ok: false, reason: "decode_error" };
  }
}
