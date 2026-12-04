import { del, get, list, put } from "@vercel/blob";
import { randomBytes } from "node:crypto";

/**
 * Lead storage on the project's own private Vercel Blob store
 * (BLOB_READ_WRITE_TOKEN is injected by Vercel). One JSON file per lead.
 *
 * Hobby quota is 2,000 "advanced" ops (put/list) and 10,000 reads a month,
 * so the store is used only for leads (never per-visit analytics) and reads
 * are memoised per function instance by pathname + upload time.
 */

export type LeadContext = {
  landing?: string;
  page?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  gclid?: string;
  pages?: number;
  paths?: string[];
  secondsOnSite?: number;
  device?: string;
  os?: string;
  browser?: string;
  country?: string;
  region?: string;
  city?: string;
  ip?: string;
  lang?: string;
};

export type Lead = {
  id: string;
  createdAt: string;
  name: string;
  phone: string;
  email: string;
  business: string;
  message: string;
  source: string;
  read: boolean;
  readAt?: string;
  ctx: LeadContext;
};

const PREFIX = "leads/";
const IMPORT_MARKER = "meta/import-2026-12-04.json";

export function storeConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function pathFor(lead: Pick<Lead, "id" | "createdAt">) {
  const stamp = lead.createdAt.replace(/[-:.TZ]/g, "").slice(0, 17);
  return `${PREFIX}${stamp}-${lead.id}.json`;
}

function idFromPath(pathname: string) {
  return pathname.slice(PREFIX.length).replace(/\.json$/, "").split("-").pop() || "";
}

async function write(pathname: string, lead: Lead) {
  await put(pathname, JSON.stringify(lead), {
    access: "private",
    contentType: "application/json; charset=utf-8",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
  cache.set(pathname, { stamp: Date.now(), lead });
}

async function read(pathname: string): Promise<Lead | null> {
  const res = await get(pathname, { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) return null;
  const text = await new Response(res.stream).text();
  return JSON.parse(text) as Lead;
}

// pathname -> last known content. `stamp` is the blob's uploadedAt (ms).
const cache = new Map<string, { stamp: number; lead: Lead }>();

export async function saveLead(input: Omit<Lead, "id" | "createdAt" | "read">): Promise<Lead> {
  const lead: Lead = {
    ...input,
    id: randomBytes(5).toString("hex"),
    createdAt: new Date().toISOString(),
    read: false,
  };
  await write(pathFor(lead), lead);
  return lead;
}

/** Leads recovered from the function logs before the store existed. */
const IMPORTED: Lead[] = [
  {
    id: "imp0001",
    createdAt: "2026-12-04T12:07:56.900Z",
    name: "גכדג",
    phone: "222222222",
    email: "",
    business: "מסעדה / קפה",
    message: "שדגגדגד",
    source: "website-form (שוחזר מהלוג)",
    read: false,
    ctx: {},
  },
];

type Listed = { pathname: string; uploadedAt: Date };

async function listAll(): Promise<Listed[]> {
  const out: Listed[] = [];
  let cursor: string | undefined;
  do {
    const res = await list({ cursor, limit: 1000 });
    out.push(...res.blobs.map((b) => ({ pathname: b.pathname, uploadedAt: new Date(b.uploadedAt) })));
    cursor = res.hasMore ? res.cursor : undefined;
  } while (cursor);
  return out;
}

export async function listLeads(): Promise<Lead[]> {
  let blobs = await listAll();

  // One-time import of leads that only existed in the logs.
  if (!blobs.some((b) => b.pathname === IMPORT_MARKER)) {
    for (const lead of IMPORTED) await write(pathFor(lead), lead);
    await put(IMPORT_MARKER, JSON.stringify({ importedAt: new Date().toISOString(), count: IMPORTED.length }), {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    blobs = await listAll();
  }

  const leadBlobs = blobs.filter((b) => b.pathname.startsWith(PREFIX));
  const live = new Set(leadBlobs.map((b) => b.pathname));
  for (const key of cache.keys()) if (!live.has(key)) cache.delete(key);

  const leads = await Promise.all(
    leadBlobs.map(async (b) => {
      const stamp = b.uploadedAt.getTime();
      const hit = cache.get(b.pathname);
      // Reuse what we already hold unless the blob was rewritten since (e.g. by another instance).
      if (hit && hit.stamp >= stamp) return hit.lead;
      try {
        const lead = await read(b.pathname);
        if (lead) cache.set(b.pathname, { stamp, lead });
        return lead;
      } catch (err) {
        console.error("[leads] read failed", b.pathname, err);
        return null;
      }
    })
  );

  return leads
    .filter((l): l is Lead => Boolean(l))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function findPath(id: string): Promise<string | null> {
  for (const key of cache.keys()) if (idFromPath(key) === id) return key;
  const blobs = await listAll();
  return blobs.find((b) => b.pathname.startsWith(PREFIX) && idFromPath(b.pathname) === id)?.pathname || null;
}

export async function setRead(ids: string[], readFlag: boolean): Promise<number> {
  let changed = 0;
  for (const id of ids) {
    const pathname = await findPath(id);
    if (!pathname) continue;
    const lead = cache.get(pathname)?.lead || (await read(pathname));
    if (!lead || lead.read === readFlag) continue;
    const next: Lead = { ...lead, read: readFlag, readAt: readFlag ? new Date().toISOString() : undefined };
    await write(pathname, next);
    changed += 1;
  }
  return changed;
}

export async function deleteLeads(ids: string[]): Promise<number> {
  const paths: string[] = [];
  for (const id of ids) {
    const p = await findPath(id);
    if (p) paths.push(p);
  }
  if (paths.length) await del(paths);
  for (const p of paths) cache.delete(p);
  return paths.length;
}
