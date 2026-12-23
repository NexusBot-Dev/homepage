// Übersetzungen aus Directus: Einträge haben ihre Hauptfelder auf Deutsch und eine Relation `translations`
// mit einem Eintrag pro Sprache ('de-DE', 'en-US' …). Eine Stelle für alle Sammlungen (Wiki, Changelog, FAQ,
// Rechtstexte) statt einer Kopie pro Seite.
//
// Bewusst ohne Directus-Import: die Tests laden diese Datei direkt.

import { CONTENT_FALLBACK_LANG, DEFAULT_LANG, type Lang } from '../i18n/config';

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

/** Hat das Feld echten Inhalt? Leeres WYSIWYG („<p></p>“, „<p>&nbsp;</p>“) und reine Leerzeichen zählen nicht. */
function hasText(value: unknown): boolean {
  return text(value)
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;/g, ' ')
    .trim() !== '';
}

/**
 * Gibt es den Eintrag in dieser Sprache? Deutsch immer (Hauptfelder), sonst nur mit eigener, fertiger Übersetzung:
 * alle requiredFields ausgefüllt. Ein halb angelegter Eintrag (z. B. nur der Titel) zählt noch nicht — die Seite
 * zeigt dann weiter den Rückfall und bleibt noindex. Ein Rückfall auf Englisch oder Deutsch zählt nie.
 */
export function isTranslated(
  item: Translatable,
  lang: string,
  requiredFields: readonly string[] = ['title', 'content'],
): boolean {
  if (lang.toLowerCase() === DEFAULT_LANG) return true;
  const translation = findTranslation(item, lang);
  return translation !== undefined && requiredFields.every((field) => hasText(translation[field]));
}

/**
 * Sprache, in der localize() ein Feld tatsächlich liefert: die eigene, sobald es dort Text gibt, sonst Englisch,
 * zuletzt Deutsch. Danach richtet sich der Hinweis „nur auf Englisch verfügbar“ — er verschwindet mit der Übersetzung.
 */
export function contentLanguage(item: Translatable, lang: Lang, field = 'content'): Lang {
  if (lang === DEFAULT_LANG || hasText(findTranslation(item, lang)?.[field])) return lang;
  return hasText(fallbackTranslation(item, lang)?.[field]) ? CONTENT_FALLBACK_LANG : DEFAULT_LANG;
}

/**
 * Felder in der Sprache der Seite. Fehlt die Übersetzung (oder ist sie leer, auch „<p></p>“ aus dem Editor): bei
 * weiteren Sprachen erst die englische, zuletzt das deutsche Hauptfeld. Alle anderen Felder des Eintrags (slug, id,
 * Datum …) bleiben unverändert.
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
    const source = [matched, fallback].find((translation) => hasText(translation?.[field])) ?? item;
    localized[field] = text(source[field]);
  }
  return { ...item, ...localized } as T & Record<K, string>;
}
