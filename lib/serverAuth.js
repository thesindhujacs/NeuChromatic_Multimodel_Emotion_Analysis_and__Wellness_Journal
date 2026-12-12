import { createRemoteJWKSet, jwtVerify } from "jose";

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

export async function verifyRequest(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: "https://securetoken.google.com/" + PROJECT_ID,
      audience: PROJECT_ID,
    });
    if (!payload.sub) return null;
    return {
      uid: payload.sub,
      email: String(payload.email || "").toLowerCase(),
      emailVerified: payload.email_verified === true,
    };
  } catch {
    return null;
  }
}

// Best-effort per-user rate limit (resets when a serverless instance recycles).
const hits = new Map();
export function allow(uid, limit = 40, windowMs = 60000) {
  const now = Date.now();
  const recent = (hits.get(uid) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) { hits.set(uid, recent); return false; }
  recent.push(now);
  hits.set(uid, recent);
  return true;
}