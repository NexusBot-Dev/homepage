export const SUPPORTED_LANGS = ['de', 'en', 'es', 'pt'] as const;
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
  // Vorschaubild vorerst Englisch, bis es einen Hero-Screenshot in der Sprache gibt
  es: { locale: 'es-ES', ogLocale: 'es_ES', ogImage: '/og-image-en.png', flag: '/flags/es.svg', short: 'ES', name: 'Español' },
  // Brasilianisches Portugiesisch: dort sitzt der Großteil der portugiesischsprachigen Discord-Nutzer
  pt: { locale: 'pt-BR', ogLocale: 'pt_BR', ogImage: '/og-image-en.png', flag: '/flags/br.svg', short: 'PT', name: 'Português' },
};

/**
 * Inhalte aus Directus ohne Übersetzung in der Sprache der Seite: Deutsch ist das Hauptfeld, Englisch der Rückfall
 * für alle weiteren Sprachen (eine spanische Seite zeigt lieber Englisch als Deutsch).
 */
export const CONTENT_FALLBACK_LANG: Lang = 'en';

/**
 * Rechtstexte (Impressum, Datenschutz, AGB) gibt es nur auf Deutsch und Englisch. Weitere Sprachen zeigen die englische
 * Fassung mit Hinweis in ihrer eigenen Oberfläche (LegalContent.astro) — noindex und nicht in der Sitemap, damit
 * Suchmaschinen denselben Text nicht unter mehreren Adressen führen.
 */
export const LEGAL_PAGES = ['imprint', 'privacy', 'terms'] as const;
export const LEGAL_LANGS: readonly Lang[] = ['de', 'en'];

/** Sprache, in der es die Rechtstexte für diese Seitensprache gibt: de/en selbst, alle weiteren Englisch. */
export function legalLang(lang: string): Lang {
  return (LEGAL_LANGS as readonly string[]).includes(lang) ? (lang as Lang) : CONTENT_FALLBACK_LANG;
}

export function isLegalPage(segment: string | undefined): boolean {
  return !!segment && (LEGAL_PAGES as readonly string[]).includes(segment);
}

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
