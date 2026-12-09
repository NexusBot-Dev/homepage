import { createDirectus, rest, readSingleton, readItems } from '@directus/sdk';

// Liest die Live-Variable aus dem Docker-Container (process.env) oder import.meta.env
const DIRECTUS_URL =
  process.env.DIRECTUS_URL ||
  import.meta.env.DIRECTUS_URL ||
  'http://nexus-directus:8055';

// Hängt Directus, darf die Seite nicht mithängen: fetch hat von sich aus keinen Timeout
const REQUEST_TIMEOUT_MS = 5_000;

const fetchWithTimeout: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

export const directus = createDirectus(DIRECTUS_URL, { globals: { fetch: fetchWithTimeout } }).with(rest());
export { readSingleton, readItems };
