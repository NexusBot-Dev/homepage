export const SUPPORTED_LANGS = ['de', 'en'] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];
export const DEFAULT_LANG: Lang = 'de';

/**
 * Alles, was sich pro Sprache unterscheidet und kein Text ist. Neue Sprache: hier eintragen, ein Wörterbuch in
 * src/i18n/ anlegen (Typ Dictionary) und die Flagge nach public/flags/ legen — der Rest der Seite liest von hier.
 */
export const LANG_META: Record<Lang, {
  /** BCP-47-Locale für Datumsangaben (Intl) */
  locale: string;
  /** Open-Graph-Locale (Unterstrich statt Bindestrich) */
  ogLocale: string;
  /** Vorschaubild für Discord, Social Media usw.: Screenshot des Heros in dieser Sprache */
  ogImage: string;
  /** Sprachumschalter */
  flag: string;
  short: string;
  /** Name in der Sprache selbst, damit man die eigene auch in einer fremden Oberfläche findet */
  name: string;
}> = {
  de: { locale: 'de-DE', ogLocale: 'de_DE', ogImage: '/og-image.png', flag: '/flags/de.svg', short: 'DE', name: 'Deutsch' },
  en: { locale: 'en-US', ogLocale: 'en_US', ogImage: '/og-image-en.png', flag: '/flags/gb.svg', short: 'EN', name: 'English' },
};

export function isSupportedLang(value: string | undefined): value is Lang {
  return !!value && (SUPPORTED_LANGS as readonly string[]).includes(value);
}

/**
 * Sprache der aktuellen Seite. Die Middleware prüft das Sprachkürzel in der Adresse und legt es in locals.lang ab;
 * Seiten lesen es nur noch von dort, statt Astro.params selbst auszuwerten.
 */
export function pageLang(locals: { lang?: string }): Lang {
  return isSupportedLang(locals.lang) ? locals.lang : DEFAULT_LANG;
}
