import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { get, put } from "@vercel/blob";
import type { NextRequest } from "next/server";
import { limiter } from "@/lib/request-guard";

/**
 * Client portal accounts: one login per client, created by the admin.
 *
 * Accounts live in their own private file on the Blob store, apart from the
 * billing data, so password hashes never reach the admin page or the client.
 * Passwords are stored only as scrypt hashes. A session is a signed cookie
 * holding the client id and the account's version; changing the password or
 * turning access off bumps the version, which ends every open session.
 *
 * The signing key is derived from ADMIN_SESSION_SECRET with its own label, so
 * a client session can never pass as an admin session (and the other way round).
 */

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export type PortalAccount = {
  clientId: string;
  /** Lowercase login name. */
  username: string;
  salt: string;
  hash: string;
  enabled: boolean;
  /** Bumped on password change / disable, so old sessions stop working. */
  ver: number;
  updatedAt: string;
  lastLoginAt?: string;
};

/** What the admin page gets: never the hash or salt. */
export type PortalAccountInfo = Pick<PortalAccount, "clientId" | "username" | "enabled" | "updatedAt" | "lastLoginAt">;

type AccountsFile = { accounts: PortalAccount[] };

const PATH = "portal/accounts.json";
const DEV_FILE = process.env.NODE_ENV !== "production" ? process.env.PORTAL_DEV_FILE : undefined;

export const CLIENT_COOKIE = "client_session";
export const CLIENT_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

export const USERNAME_RE = /^[a-z0-9._@-]{3,60}$/;
export const MIN_PASSWORD = 8;

/* ───────── storage ───────── */

export async function loadAccounts(): Promise<PortalAccount[]> {
  let text: string | null = null;
  if (DEV_FILE) {
    const fs = await import("node:fs/promises");
    text = await fs.readFile(DEV_FILE, "utf8").catch(() => null);
  } else {
    try {
      const res = await get(PATH, { access: "private", useCache: false });
      if (res && res.statusCode === 200) text = await new Response(res.stream).text();
    } catch (err) {
      if (!String(err).includes("not found") && !String(err).includes("BlobNotFound")) throw err;
    }
  }
  if (!text) return [];
  const parsed = JSON.parse(text) as Partial<AccountsFile>;
  return Array.isArray(parsed.accounts) ? parsed.accounts.filter((a) => a && typeof a.clientId === "string") : [];
}

export async function saveAccounts(accounts: PortalAccount[]) {
  const body = JSON.stringify({ accounts } satisfies AccountsFile);
  if (DEV_FILE) {
    const fs = await import("node:fs/promises");
    await fs.writeFile(DEV_FILE, body);
    return;
  }
  await put(PATH, body, {
    access: "private",
    contentType: "application/json; charset=utf-8",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
}

export const publicInfo = (a: PortalAccount): PortalAccountInfo => ({
  clientId: a.clientId,
  username: a.username,
  enabled: a.enabled,
  updatedAt: a.updatedAt,
  lastLoginAt: a.lastLoginAt,
});

/* ───────── passwords ───────── */

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return { salt: salt.toString("base64"), hash: hash.toString("base64") };
}

export async function verifyPassword(password: string, account: Pick<PortalAccount, "salt" | "hash">) {
  const hash = await scrypt(password, Buffer.from(account.salt, "base64"), 64);
  const want = Buffer.from(account.hash, "base64");
  return want.length === hash.length && timingSafeEqual(want, hash);
}

/** Spends the same time as a real check, so an unknown username does not answer faster. */
const DUMMY = { salt: randomBytes(16).toString("base64"), hash: randomBytes(64).toString("base64") };
export const burnPasswordCheck = (password: string) => verifyPassword(password, DUMMY).catch(() => false);

/* ───────── sessions ───────── */

function key(): string | null {
  const s = process.env.ADMIN_SESSION_SECRET;
  return s ? createHmac("sha256", s).update("3ai-client-portal-v1").digest("base64url") : null;
}

const sign = (payload: string, k: string) => createHmac("sha256", k).update(payload).digest("base64url");

export function portalConfigured() {
  return Boolean(key());
}

export function createClientToken(account: Pick<PortalAccount, "clientId" | "ver">): string | null {
  const k = key();
  if (!k) return null;
  const payload = Buffer.from(
    JSON.stringify({ t: "client", c: account.clientId, v: account.ver, exp: Math.floor(Date.now() / 1000) + CLIENT_TTL_SECONDS }),
  ).toString("base64url");
  return `${payload}.${sign(payload, k)}`;
}

function readClientToken(token: string | undefined): { clientId: string; ver: number } | null {
  const k = key();
  if (!k || !token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const want = Buffer.from(sign(payload, k));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { t?: string; c?: string; v?: number; exp?: number };
    if (d.t !== "client" || typeof d.c !== "string" || typeof d.v !== "number") return null;
    if (typeof d.exp !== "number" || d.exp <= Math.floor(Date.now() / 1000)) return null;
    return { clientId: d.c, ver: d.v };
  } catch {
    return null;
  }
}

/** The logged-in client's account, or null. Checks the account is still on and the session not revoked. */
export async function currentClient(req: NextRequest): Promise<PortalAccount | null> {
  const t = readClientToken(req.cookies.get(CLIENT_COOKIE)?.value);
  if (!t) return null;
  const acc = (await loadAccounts()).find((a) => a.clientId === t.clientId);
  return acc && acc.enabled && acc.ver === t.ver ? acc : null;
}

export const clientCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: CLIENT_TTL_SECONDS,
};

/* ───────── brute-force guard (per function instance) ───────── */

const perIp = limiter(8, 15 * 60_000);
const perUser = limiter(10, 15 * 60_000);
const global = limiter(60, 15 * 60_000);
export function portalLoginBlocked(ip: string, username: string) {
  return perIp.peek(ip) || perUser.peek(username) || global.peek("*");
}
export function recordPortalFailure(ip: string, username: string) {
  perIp.hit(ip);
  perUser.hit(username);
  global.hit("*");
}
export function clearPortalFailures(ip: string, username: string) {
  perIp.clear(ip);
  perUser.clear(username);
}
