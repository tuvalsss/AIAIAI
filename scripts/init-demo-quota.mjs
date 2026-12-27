import { get, put } from "@vercel/blob";

// Run once by a maintainer, with the intended private Blob token. Never overwrite.
const env = process.argv[2];
if (env !== "production" && env !== "preview") throw new Error("Specify production or preview");
if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("BLOB_READ_WRITE_TOKEN is required");
const path = `meta/demo-quota-v1-${env}.json`;
const existing = await get(path, { access: "private", useCache: false });
if (existing) {
  console.log("Quota already exists; not modified.");
} else {
  await put(path, JSON.stringify({ day: new Date().toISOString().slice(0, 10), total: 0, visitors: {} }), { access: "private", addRandomSuffix: false, allowOverwrite: false, contentType: "application/json" });
  console.log("Initialized quota state for", env);
}
