import { get, put } from "@vercel/blob";
import { parseQuotaState } from "../src/lib/demo-quota-core.ts";

// First-time deployment migration, never exposed through a public route.
// A deployment check does not reset existing state or change its HMAC secret.
const fromBuild = process.argv[2] === "--vercel-build";
const env = fromBuild ? process.env.VERCEL_ENV : process.argv[2];
if (fromBuild && (!process.env.VERCEL || !["production", "preview"].includes(env))) {
  console.log("[demo-quota] Not a Vercel deployment; skipping.");
  process.exit(0);
}
if (env !== "production" && env !== "preview") throw new Error("Specify production or preview");
if (fromBuild && !process.env.ANTHROPIC_API_KEY) {
  console.log("[demo-quota] AI not configured; local demos only.");
  process.exit(0);
}
if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("Private Blob configuration required for live demos.");

const path = `meta/demo-quota-v1-${env}.json`;
async function readQuota() {
  const blob = await get(path, { access: "private", useCache: false });
  if (!blob) return false;
  if (blob.statusCode !== 200 || !blob.blob.etag) throw new Error("Quota unreadable");
  parseQuotaState(await new Response(blob.stream).json());
  return true;
}
try {
  if (await readQuota()) {
    console.log("[demo-quota] Existing state verified; not modified.");
  } else {
    // First initialization must be run as a single deployment/maintainer operation,
    // not concurrently. The runtime always requires conditional writes.
    try {
      await put(path, JSON.stringify({ day: new Date().toISOString().slice(0, 10), total: 0, visitors: {} }), { access: "private", addRandomSuffix: false, allowOverwrite: false, contentType: "application/json" });
    } catch {
      // If another initializer completed, accept its state only after validation.
      if (!await readQuota()) throw new Error("Quota initialization failed");
    }
    if (!await readQuota()) throw new Error("Quota state not found after initialization");
    console.log("[demo-quota] Initial state verified for", env);
  }
} catch {
  // Do not print SDK error details or private storage identifiers to build logs.
  console.error("[demo-quota] Cannot verify private quota state; refusing to deploy live AI.");
  process.exitCode = 1;
}
