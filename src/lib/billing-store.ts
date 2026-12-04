import { get, put } from "@vercel/blob";
import { cleanData, seedData, type BillingData, type BillingDoc } from "@/lib/billing";

/**
 * Billing data lives in one private JSON file on the project's Blob store.
 * One admin edits it, so a whole-file write with a revision check is enough:
 * a save based on an old revision is refused instead of overwriting newer data.
 */

const PATH = "billing/data.json";

/** Local development only: keep the data in a file instead of the real store. */
const DEV_FILE = process.env.NODE_ENV !== "production" ? process.env.BILLING_DEV_FILE : undefined;

async function readRaw(): Promise<BillingData | null> {
  if (DEV_FILE) {
    const fs = await import("node:fs/promises");
    const text = await fs.readFile(DEV_FILE, "utf8").catch(() => null);
    return text ? cleanData(JSON.parse(text)) : null;
  }
  const res = await get(PATH, { access: "private", useCache: false });
  if (!res || res.statusCode !== 200) return null;
  return cleanData(JSON.parse(await new Response(res.stream).text()));
}

async function write(data: BillingData) {
  if (DEV_FILE) {
    const fs = await import("node:fs/promises");
    await fs.writeFile(DEV_FILE, JSON.stringify(data, null, 1));
    return;
  }
  await put(PATH, JSON.stringify(data), {
    access: "private",
    contentType: "application/json; charset=utf-8",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
}

/** Current data; creates the file with the existing clients on first use. */
export async function loadBilling(): Promise<BillingData> {
  let data: BillingData | null = null;
  try {
    data = await readRaw();
  } catch (err) {
    // A missing file throws on some SDK versions; anything else is a real error.
    if (!String(err).includes("not found") && !String(err).includes("BlobNotFound")) throw err;
  }
  if (!data) {
    data = { ...seedData(), rev: 1 };
    await write(data);
  }
  return data;
}

export class RevConflict extends Error {}

export async function saveBilling(input: unknown, baseRev: number): Promise<BillingData> {
  const current = await loadBilling();
  if (current.rev !== baseRev) throw new RevConflict();
  const next = cleanData(input);
  next.rev = current.rev + 1;
  await write(next);
  return next;
}

/** Public document lookup by its secret token. Always fresh, so new and canceled documents show right away. */
export async function findDocByToken(token: string): Promise<BillingDoc | null> {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const data = await loadBilling();
  return data.docs.find((d) => d.token === token && !d.canceled) || null;
}
