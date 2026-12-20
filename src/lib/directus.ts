import { createDirectus, rest, readSingleton, readItems, staticToken } from '@directus/sdk';
import { DIRECTUS_TOKEN } from 'astro:env/server';

// Liest die Live-Variable aus dem Docker-Container (process.env) oder import.meta.env
const DIRECTUS_URL =
  process.env.DIRECTUS_URL ||
  import.meta.env.DIRECTUS_URL ||
  'http://nexus-directus:8055';

// Hängt Directus, darf die Seite nicht mithängen: fetch hat von sich aus keinen Timeout
const REQUEST_TIMEOUT_MS = 5_000;

const fetchWithTimeout: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

// Mit Token liest die Seite als eigener Directus-Benutzer (nur Leserechte), die Public-Rolle braucht dann keine Rechte mehr.
// Ohne Token: anonym über die Public-Rolle wie bisher.
const client = createDirectus(DIRECTUS_URL, { globals: { fetch: fetchWithTimeout } });

export const directus = DIRECTUS_TOKEN ? client.with(staticToken(DIRECTUS_TOKEN)).with(rest()) : client.with(rest());
export { readSingleton, readItems };
