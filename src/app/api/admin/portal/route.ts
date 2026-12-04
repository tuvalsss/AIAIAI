import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { loadBilling } from "@/lib/billing-store";
import { MIN_PASSWORD, USERNAME_RE, hashPassword, loadAccounts, publicInfo, saveAccounts } from "@/lib/portal-auth";
import { sameOrigin } from "@/lib/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });

/** Portal logins of all clients, without password hashes. */
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return json({ ok: false, error: "unauthorized" }, 401);
  try {
    return json({ ok: true, accounts: (await loadAccounts()).map(publicInfo) });
  } catch (err) {
    console.error("[admin/portal] load failed", err);
    return json({ ok: false, error: "store_error" }, 500);
  }
}

/**
 * Create or update one client's login.
 * Body: { clientId, username?, password?, enabled? }. A new password or turning
 * access off logs the client out everywhere.
 */
export async function POST(req: NextRequest) {
  if (!isAdmin(req) || !sameOrigin(req)) return json({ ok: false, error: "unauthorized" }, 401);
  const body = (await req.json().catch(() => null)) as { clientId?: unknown; username?: unknown; password?: unknown; enabled?: unknown } | null;
  const clientId = typeof body?.clientId === "string" ? body.clientId : "";
  if (!clientId) return json({ ok: false, error: "bad_request" }, 400);

  try {
    const data = await loadBilling();
    if (!data.clients.some((c) => c.id === clientId)) return json({ ok: false, error: "no_client" }, 404);
    const accounts = await loadAccounts();
    let acc = accounts.find((a) => a.clientId === clientId);

    const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : undefined;
    const password = typeof body?.password === "string" ? body.password : undefined;
    const enabled = typeof body?.enabled === "boolean" ? body.enabled : undefined;

    if (username !== undefined) {
      if (!USERNAME_RE.test(username)) return json({ ok: false, error: "bad_username" }, 400);
      if (accounts.some((a) => a.username === username && a.clientId !== clientId)) return json({ ok: false, error: "username_taken" }, 409);
    }
    if (password !== undefined && (password.length < MIN_PASSWORD || password.length > 200)) return json({ ok: false, error: "weak_password" }, 400);
    if (!acc && (!username || !password)) return json({ ok: false, error: "bad_request" }, 400);

    const now = new Date().toISOString();
    if (!acc) {
      acc = { clientId, username: username!, salt: "", hash: "", enabled: true, ver: 1, updatedAt: now };
      accounts.push(acc);
    }
    if (username !== undefined) acc.username = username;
    if (password !== undefined) {
      Object.assign(acc, await hashPassword(password));
      acc.ver += 1;
    }
    if (enabled !== undefined && enabled !== acc.enabled) {
      acc.enabled = enabled;
      if (!enabled) acc.ver += 1;
    }
    acc.updatedAt = now;
    await saveAccounts(accounts);
    return json({ ok: true, account: publicInfo(acc) });
  } catch (err) {
    console.error("[admin/portal] save failed", err);
    return json({ ok: false, error: "store_error" }, 500);
  }
}

/** Remove a client's login altogether. */
export async function DELETE(req: NextRequest) {
  if (!isAdmin(req) || !sameOrigin(req)) return json({ ok: false, error: "unauthorized" }, 401);
  const clientId = req.nextUrl.searchParams.get("clientId") || "";
  try {
    const accounts = await loadAccounts();
    const next = accounts.filter((a) => a.clientId !== clientId);
    if (next.length !== accounts.length) await saveAccounts(next);
    return json({ ok: true });
  } catch (err) {
    console.error("[admin/portal] delete failed", err);
    return json({ ok: false, error: "store_error" }, 500);
  }
}
