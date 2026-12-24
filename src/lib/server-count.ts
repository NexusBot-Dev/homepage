// Anzahl der Discord-Server mit Nexus, für die Zeile unter den Hero-Knöpfen.
//
// Quelle ist das öffentliche App-Verzeichnis von Discord (die Zahl steht auch auf der Profilseite des Bots): kein Token,
// keine Verbindung zum Bot. Die Schnittstelle ist nicht dokumentiert, deshalb gilt überall: im Zweifel keine Zahl.
// Abgefragt wird vom Server der Website, Besucher haben keinen Kontakt zu Discord.

import { DISCORD_APP_ID } from '../config';
import { cached } from './cache';

const DIRECTORY_URL = `https://discord.com/api/v10/application-directory-static/applications/${DISCORD_APP_ID}`;

const TTL_MS = 6 * 60 * 60_000;
const ERROR_BACKOFF_MS = 15 * 60_000;
const REQUEST_TIMEOUT_MS = 5_000;
/** So lange darf die Startseite höchstens warten; danach erscheint sie ohne Zahl und die Abfrage läuft weiter. */
const MAX_WAIT_MS = 400;

/** Darunter wirkt eine Zahl eher abschreckend als überzeugend */
const MIN_COUNT = 100;

/** guild_count aus der Antwort; wirft, wenn sie nicht wie erwartet aussieht. */
export function parseServerCount(data: unknown): number {
  const count = (data as { directory_entry?: { guild_count?: unknown } } | null)?.directory_entry?.guild_count;
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) throw new Error('guild_count fehlt');
  return count;
}

/** Abgerundet für „über …“: 568 → 550, 550 → 500 (mehr als 550 sind es dann nicht), 1240 → 1200. Zu klein: null. */
export function roundedServerCount(count: number): number | null {
  if (count <= MIN_COUNT) return null;
  const step = count <= 1_000 ? 50 : count <= 10_000 ? 100 : 1_000;
  return Math.floor((count - 1) / step) * step;
}

async function loadServerCount(): Promise<number> {
  const response = await fetch(DIRECTORY_URL, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Discord antwortet mit ${response.status}`);
  return parseServerCount(await response.json());
}

/** Gerundete Serverzahl oder null, wenn sie (noch) nicht bekannt ist. Wirft nie und hält die Seite nicht auf. */
export async function getServerCount(): Promise<number | null> {
  const count = cached('discord:server-count', loadServerCount, { ttl: TTL_MS, errorBackoff: ERROR_BACKOFF_MS })
    .then(roundedServerCount)
    .catch(() => null);
  const giveUp = new Promise<null>((resolve) => { setTimeout(() => resolve(null), MAX_WAIT_MS); });
  return Promise.race([count, giveUp]);
}
