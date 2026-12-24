// Kleiner In-Memory-Cache für Directus-Abfragen und die Serverzahl von Discord.
//
// - Frisch (jünger als ttl): sofort aus dem Speicher.
// - Abgelaufen: der alte Stand wird sofort ausgeliefert und im Hintergrund erneuert (stale-while-revalidate).
// - Quelle nicht erreichbar: der alte Stand bleibt, bis die nächste Abfrage klappt.
// - Nach einem Fehler: errorBackoff lang keine neue Abfrage, damit eine ausgefallene Quelle nicht von jedem
//   Seitenaufruf erneut getroffen wird.
// - Gleichzeitige Aufrufe teilen sich eine Abfrage.

type Entry<T> = {
  value?: T;
  fetchedAt: number;
  pending?: Promise<T>;
  failedAt?: number;
  error?: unknown;
};

type Options = {
  ttl?: number;
  errorBackoff?: number;
};

const DEFAULT_TTL_MS = 60_000;
const DEFAULT_ERROR_BACKOFF_MS = 10_000;

const entries = new Map<string, Entry<unknown>>();

export async function cached<T>(key: string, load: () => Promise<T>, options: Options = {}): Promise<T> {
  const ttl = options.ttl ?? DEFAULT_TTL_MS;
  const errorBackoff = options.errorBackoff ?? DEFAULT_ERROR_BACKOFF_MS;
  const now = Date.now();
  const entry = (entries.get(key) ?? { fetchedAt: 0 }) as Entry<T>;
  entries.set(key, entry);

  const refresh = (): Promise<T> => {
    entry.pending ??= load()
      .then((value) => {
        entry.value = value;
        entry.fetchedAt = Date.now();
        entry.failedAt = undefined;
        entry.error = undefined;
        return value;
      })
      .catch((error) => {
        entry.failedAt = Date.now();
        entry.error = error;
        throw error;
      })
      .finally(() => {
        entry.pending = undefined;
      });
    return entry.pending;
  };

  const backingOff = entry.failedAt !== undefined && now - entry.failedAt < errorBackoff;

  if (entry.value !== undefined) {
    if (now - entry.fetchedAt >= ttl && !entry.pending && !backingOff) {
      refresh().catch((error) => console.warn(`Cache "${key}": Aktualisierung fehlgeschlagen, alter Stand bleibt.`, error));
    }
    return entry.value;
  }

  if (backingOff) {
    throw entry.error;
  }

  return refresh();
}

/** Nur für Tests. */
export function clearCache(): void {
  entries.clear();
}
