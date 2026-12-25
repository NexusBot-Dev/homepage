export const SUPPORTED_LANGS = ['de', 'en', 'es', 'pt'] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];
export const DEFAULT_LANG: Lang = 'de';

/**
 * Cookie mit der Sprache, die jemand selbst im Sprachumschalter gewählt hat (Navbar.astro). Die Middleware schickt
 * Adressen ohne Sprachkürzel dann dorthin statt zur Browsersprache. Nur bei eigener Wahl, nie beim bloßen Aufruf.
 */
export const LANG_COOKIE = 'lang';

/**
 * Alles, was sich pro Sprache unterscheidet und kein Text ist. Neue Sprache: hier eintragen, ein Wörterbuch in
 * src/i18n/ anlegen (Typ Dictionary) und die Flagge nach public/flags/ legen — der Rest der Seite liest von hier.
 */
export const LANG_META: Record<Lang, {
  /** BCP-47-Locale für Datumsangaben (Intl) */
  locale: string;
  /** Open-Graph-Locale (Unterstrich statt Bindestrich) */
  ogLocale: string;
  /** Vorschaubild für Discord, Social Media usw. (1200 × 630): Überschrift und Discord-Fenster in dieser Sprache */
  ogImage: string;
  /** Sprachumschalter */
  flag: string;
  short: string;
  /** Name in der Sprache selbst, damit man die eigene auch in einer fremden Oberfläche findet */
  name: string;
}> = {
  de: { locale: 'de-DE', ogLocale: 'de_DE', ogImage: '/og-image.png', flag: '/flags/de.svg', short: 'DE', name: 'Deutsch' },
  en: { locale: 'en-US', ogLocale: 'en_US', ogImage: '/og-image-en.png', flag: '/flags/gb.svg', short: 'EN', name: 'English' },
  es: { locale: 'es-ES', ogLocale: 'es_ES', ogImage: '/og-image-es.png', flag: '/flags/es.svg', short: 'ES', name: 'Español' },
  // Brasilianisches Portugiesisch: dort sitzt der Großteil der portugiesischsprachigen Discord-Nutzer
  pt: { locale: 'pt-BR', ogLocale: 'pt_BR', ogImage: '/og-image-pt.png', flag: '/flags/br.svg', short: 'PT', name: 'Português' },
};

/**
 * Inhalte aus Directus ohne Übersetzung in der Sprache der Seite: Deutsch ist das Hauptfeld, Englisch der Rückfall
 * für alle weiteren Sprachen (eine spanische Seite zeigt lieber Englisch als Deutsch).
 */
export const CONTENT_FALLBACK_LANG: Lang = 'en';

/**
 * Rechtstexte (Impressum, Datenschutz, AGB). In welchen Sprachen es sie gibt, steht in Directus: Sprachen ohne eigene
 * Fassung zeigen die englische mit Hinweis (LegalContent.astro), noindex und nicht in der Sitemap, damit
 * Suchmaschinen denselben Text nicht unter mehreren Adressen führen. Mit der Übersetzung ändert sich das von selbst.
 */
/** Sprachen der Rechtstexte, solange Directus nicht erreichbar ist */
export const LEGAL_LANGS: readonly Lang[] = ['de', 'en'];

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
