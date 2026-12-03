export const SESSION_COOKIE_NAME = "taskor_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  sub: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "STAFF";
}

interface StoredClaims extends SessionPayload {
  iat: number;
  exp: number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function getSecretString(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET is required in production");
    }
    // shortcut: dev fallback secret when .env is absent; set AUTH_SECRET in production
    return "taskor-dev-only-secret-change-me";
  }
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function getHmacKey(usage: "sign" | "verify"): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecretString()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage]
  );
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const claims: StoredClaims = {
    ...payload,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const body = toBase64Url(encoder.encode(JSON.stringify(claims)));
  const key = await getHmacKey("sign");
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(body)));
  return `${body}.${toBase64Url(sig)}`;
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sigB64] = parts;
  if (!body || !sigB64) return null;

  const sigBytes = fromBase64Url(sigB64);
  const bodyBytes = fromBase64Url(body);
  if (!sigBytes || !bodyBytes) return null;

  try {
    const key = await getHmacKey("verify");
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      encoder.encode(body)
    );
    if (!valid) return null;

    const claims = JSON.parse(decoder.decode(bodyBytes)) as Partial<StoredClaims>;
    const now = Math.floor(Date.now() / 1000);
    if (
      typeof claims.sub !== "string" ||
      typeof claims.username !== "string" ||
      typeof claims.fullName !== "string" ||
      (claims.role !== "ADMIN" && claims.role !== "STAFF") ||
      typeof claims.exp !== "number" ||
      claims.exp <= now
    ) {
      return null;
    }

    return {
      sub: claims.sub,
      username: claims.username,
      fullName: claims.fullName,
      role: claims.role,
    };
  } catch {
    return null;
  }
}
