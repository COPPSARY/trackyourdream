import "server-only";
import crypto from "node:crypto";

/**
 * Google tokens live in an encrypted, httpOnly cookie bound to the Supabase user.
 * The browser can never read them.
 */
export const GCAL_COOKIE = "tyd_gcal";
export type GTokens = { uid: string; access: string; refresh: string | null; exp: number };

const key = () => crypto.createHash("sha256").update(`tyd:${process.env.GOOGLE_CLIENT_SECRET ?? ""}`).digest();

export function seal(t: GTokens) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(t), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64url");
}

export function unseal(v: string | undefined): GTokens | null {
  if (!v) return null;
  try {
    const b = Buffer.from(v, "base64url");
    const d = crypto.createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8"));
  } catch {
    return null;
  }
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 180,
};

export async function refreshAccess(t: GTokens): Promise<GTokens | null> {
  if (!t.refresh || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return null;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: t.refresh,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return null;
  const j = await res.json();
  return { ...t, access: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
}
