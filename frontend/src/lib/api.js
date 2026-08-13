/**
 * Tiny fetch wrapper for the API.
 *
 * - Prefixes requests with VITE_API_BASE_URL (e.g. http://localhost:3003/api).
 * - Attaches the Bearer token from the auth store, if present.
 * - Parses JSON and throws a typed ApiError on non-2xx so callers / react-query
 *   can handle failures uniformly.
 */
import { useAuthStore } from '@/stores/auth.store';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3003/api';

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const token = useAuthStore.getState().token;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  // 204 No Content (e.g. DELETE) has no body.
  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {
    // non-JSON response; leave data null
  }

  if (!res.ok) {
    // If the token is rejected, clear it so the app falls back to login.
    if (res.status === 401) useAuthStore.getState().logout();
    throw new ApiError(
      data?.message || res.statusText || 'Request failed',
      res.status,
      data?.error,
      data?.details
    );
  }

  return data;
}

/**
 * Multipart file upload. Sends a `file` field as FormData (the browser sets the
 * multipart Content-Type + boundary). Returns parsed JSON.
 *
 * `fields` accompagne le fichier — un libellé, un type. ILS SONT AJOUTÉS AVANT
 * LUI, et l'ordre n'est pas cosmétique : fastify-multipart consomme le flux, et
 * un champ déclaré après le fichier n'est plus lisible côté serveur une fois le
 * buffer constitué.
 */
async function upload(path, file, { method = 'POST', field = 'file', fields = null } = {}) {
  const token = useAuthStore.getState().token;
  const form = new FormData();
  for (const [k, v] of Object.entries(fields ?? {})) form.append(k, v ?? '');
  form.append(field, file);

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form,
  });
  if (res.status === 204) return null;
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok) {
    if (res.status === 401) useAuthStore.getState().logout();
    throw new ApiError(data?.message || res.statusText || 'Upload failed', res.status, data?.error, data?.details);
  }
  return data;
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  del: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
  upload,
  // Build an absolute URL for inline display (img src) of a served file.
  fileUrl: (path) => `${BASE_URL}${path}`,
};
