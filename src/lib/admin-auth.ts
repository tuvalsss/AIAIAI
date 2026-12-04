import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { limiter } from "@/lib/request-guard";

/**
 * Admin session: a signed cookie, no database needed.
 * Credentials and the signing secret live only in Vercel env vars
 * (ADMIN_USER, ADMIN_PASSWORD, ADMIN_SESSION_SECRET), never in the repo.
 */

export const SESSION_COOKIE = "admin_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function secret(): string | null {
  return process.env.ADMIN_SESSION_SECRET || null;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    // Still burn comparable time so length is not trivially leaked.
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_USER && process.env.ADMIN_PASSWORD && secret());
}

export function checkCredentials(user: string, password: string): boolean {
  const u = process.env.ADMIN_USER;
  const p = process.env.ADMIN_PASSWORD;
  if (!u || !p) return false;
  // Username is case-insensitive, password is exact.
  const userOk = safeEqual(user.trim().toLowerCase(), u.trim().toLowerCase());
  const passOk = safeEqual(password, p);
  return userOk && passOk;
}

export function createSessionToken(user: string): string | null {
  const key = secret();
  if (!key) return null;
  const payload = Buffer.from(
    JSON.stringify({ u: user, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS })
  ).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  const key = secret();
  if (!key || !token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  if (!safeEqual(sig, sign(payload, key))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: number };
    return typeof data.exp === "number" && data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function isAdmin(req: NextRequest): boolean {
  return verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};

/**
 * Brute-force guard (per function instance):
 *  - per IP: 5 wrong passwords, then locked for 15 minutes;
 *  - for everyone: 30 wrong passwords in 15 minutes locks the login for all,
 *    which stops an attack spread across many IPs.
 * A successful login never needs more than one try, so this does not get in your way.
 */
const perIp = limiter(5, 15 * 60_000);
const global = limiter(30, 15 * 60_000);
export function loginBlocked(ip: string): boolean {
  return perIp.peek(ip) || global.peek("*");
}
export function recordFailedLogin(ip: string) {
  perIp.hit(ip);
  global.hit("*");
}
export function clearFailedLogins(ip: string) {
  perIp.clear(ip);
}
