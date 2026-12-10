// Übersetzungen aus Directus: Einträge haben ihre Hauptfelder auf Deutsch und eine Relation `translations`
// mit einem Eintrag pro Sprache ('de-DE', 'en-US' …). Eine Stelle für alle Sammlungen (Wiki, Changelog, FAQ,
// Rechtstexte) statt einer Kopie pro Seite.
//
// Bewusst ohne Directus-Import: die Tests laden diese Datei direkt.

import { CONTENT_FALLBACK_LANG, DEFAULT_LANG } from '../i18n/config';

export type Translation = { languages_code?: unknown; [field: string]: unknown };
export type Translatable = { translations?: Translation[] | null; [field: string]: unknown };

/** Sprachcode einer Übersetzung: Directus liefert ihn als Text oder als Objekt ({ code } bzw. { id }). */
export function translationCode(translation: Translation): string {
  const raw = translation.languages_code;
  const code = typeof raw === 'object' && raw !== null
    ? ((raw as { code?: unknown }).code || (raw as { id?: unknown }).id)
    : raw;
  return String(code || '').toLowerCase();
}

/** Übersetzung in der Sprache der Seite: 'de' passt zu 'de-DE' und umgekehrt. */
export function findTranslation(item: Translatable, lang: string): Translation | undefined {
  const target = lang.toLowerCase();
  const translations = Array.isArray(item.translations) ? item.translations : [];
  return translations.find((translation) => {
    const code = translationCode(translation);
    return code === target || code.startsWith(`${target}-`) || target.startsWith(`${code}-`);
  });
}

const text = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));

/**
 * Übersetzung, auf die eine Seite ohne eigene Übersetzung zurückfällt: für Englisch und Deutsch keine (dann gilt
 * das deutsche Hauptfeld), für alle weiteren Sprachen die englische.
 */
function fallbackTranslation(item: Translatable, lang: string): Translation | undefined {
  const target = lang.toLowerCase();
  if (target === DEFAULT_LANG || target === CONTENT_FALLBACK_LANG) return undefined;
  return findTranslation(item, CONTENT_FALLBACK_LANG);
}

/**
 * Gibt es den Eintrag in dieser Sprache? Deutsch immer (Hauptfelder), sonst nur mit eigener Übersetzung —
 * ein Rückfall auf Englisch oder Deutsch zählt nicht.
 */
export function isTranslated(item: Translatable, lang: string): boolean {
  return lang.toLowerCase() === DEFAULT_LANG || findTranslation(item, lang) !== undefined;
}

/**
 * Felder in der Sprache der Seite. Fehlt die Übersetzung (oder ist sie leer): bei weiteren Sprachen erst die
 * englische, zuletzt das deutsche Hauptfeld. Alle anderen Felder des Eintrags (slug, id, Datum …) bleiben unverändert.
 */
export function localize<T extends Translatable, K extends string>(
  item: T,
  lang: string,
  fields: readonly K[],
): T & Record<K, string> {
  const matched = findTranslation(item, lang);
  const fallback = fallbackTranslation(item, lang);
  const localized: Record<string, string> = {};
  for (const field of fields) {
    localized[field] = text(matched?.[field]) || text(fallback?.[field]) || text(item[field]);
  }
  return { ...item, ...localized } as T & Record<K, string>;
}
