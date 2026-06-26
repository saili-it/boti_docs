/**
 * Object storage backed by MinIO (S3-compatible). All uploaded files —
 * student photos and inscription documents — live in a single bucket under
 * structured keys (e.g. "students/<id>/photo", "inscriptions/<id>/docs/<typeId>").
 *
 * Files are served back to the browser by proxying through the backend
 * (see the /files route), so MinIO itself stays private.
 */
import { Client } from 'minio';
import { config } from '../config/index.js';

let client = null;

/** Lazily build the MinIO client from config. */
export function storageClient() {
  if (client) return client;
  client = new Client({
    endPoint: config.MINIO_ENDPOINT,
    port: config.MINIO_PORT,
    useSSL: config.MINIO_USE_SSL,
    accessKey: config.MINIO_ACCESS_KEY,
    secretKey: config.MINIO_SECRET_KEY,
  });
  return client;
}

const bucket = () => config.MINIO_BUCKET;

/** Ensure the bucket exists (idempotent). Call once at boot. */
export async function ensureBucket() {
  const c = storageClient();
  const exists = await c.bucketExists(bucket()).catch(() => false);
  if (!exists) await c.makeBucket(bucket());
}

/**
 * Store a file. `body` is a Buffer or Readable. Returns the object key.
 * `meta` is optional content metadata (e.g. { 'content-type': 'image/png' }).
 */
export async function putObject(key, body, size, meta = {}) {
  await storageClient().putObject(bucket(), key, body, size, meta);
  return key;
}

/** Get a readable stream for an object (for proxying to the browser). */
export function getObjectStream(key) {
  return storageClient().getObject(bucket(), key);
}

/** Stat an object (content-type, size). Throws if missing. */
export function statObject(key) {
  return storageClient().statObject(bucket(), key);
}

/** Remove an object (best-effort; ignores "not found"). */
export async function removeObject(key) {
  try {
    await storageClient().removeObject(bucket(), key);
  } catch {
    // already gone — fine
  }
}
