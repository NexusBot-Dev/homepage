// Strukturierte Daten (schema.org, JSON-LD) für Google & Co.

import { BRAND_NAME, SITE_URL, SOCIAL_LINKS } from '../config';
import { findTranslation, type Translatable } from './translation';

type JsonLd = Record<string, unknown>;

const siteURL = SITE_URL.endsWith('/') ? SITE_URL : `${SITE_URL}/`;
const absolute = (path: string) => new URL(path, siteURL).href;

export const ORGANIZATION_ID = absolute('/#organization');

/**
 * Wer hinter Nexus steht: Name, Logo und offizielle Profile (sameAs). Google verknüpft darüber Suchergebnisse
 * mit dem Logo. Neue Profile (z. B. Bot-Listen) in SOCIAL_LINKS (src/config.ts) eintragen.
 */
export function organizationJsonLd(): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: BRAND_NAME,
    url: siteURL,
    logo: absolute('/logo.png'),
    sameAs: Object.values(SOCIAL_LINKS),
  };
}

/** Kurzform der Organisation für Artikel (author/publisher). */
function organizationRef(): JsonLd {
  return { '@type': 'Organization', '@id': ORGANIZATION_ID, name: BRAND_NAME, logo: absolute('/logo.png') };
}

/** Datum aus Directus-Feldern (ISO-Text); ungültig oder leer → undefined. */
export function parseDate(value: unknown): Date | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Letzte Änderung eines Directus-Eintrags: date_updated, sonst date_created (Systemfelder, falls vorhanden). */
export function lastModified(item: { date_updated?: unknown; date_created?: unknown; [field: string]: unknown } | null | undefined): Date | undefined {
  return parseDate(item?.date_updated) ?? parseDate(item?.date_created);
}

/**
 * Letzte Änderung in einer Sprache: aus der Übersetzung dieser Sprache (eigenes date_updated), sonst aus dem Eintrag
 * selbst — dort steht der deutsche Text. Dieselbe Wahl wie localize(), das Datum gehört also zum angezeigten Text.
 * So meldet eine Änderung am deutschen Text nicht auch /en/, /es/ und /pt/ als geändert. Übersetzungen ohne Datum
 * (vor Einführung des Felds) fallen auf das Datum des Eintrags zurück.
 */
export function lastModifiedIn(item: Translatable | null | undefined, lang: string): Date | undefined {
  if (!item) return undefined;
  const translation = findTranslation(item, lang);
  return lastModified(translation) ?? lastModified(item);
}

type WikiArticleInput = {
  lang: string;
  title: string;
  description: string;
  url: string;
  category?: { title?: string; slug?: string } | null;
  modified?: Date;
  published?: Date;
  wikiLabel: string;
};

/**
 * Wiki-Artikel als TechArticle plus Breadcrumb (Wiki › Kategorie › Artikel). Google zeigt den Pfad dann
 * im Suchergebnis statt der nackten Adresse.
 */
export function wikiArticleJsonLd(input: WikiArticleInput): JsonLd[] {
  const { lang, title, description, url, category, modified, published, wikiLabel } = input;
  const wikiURL = absolute(`/${lang}/wiki/`);

  const crumbs: { name: string; item: string }[] = [{ name: wikiLabel, item: wikiURL }];
  const categoryTitle = String(category?.title ?? '').trim();
  const categorySlug = String(category?.slug ?? '').trim();
  // Kategorien haben keine eigene Seite: der Link zeigt auf die Wiki-Übersicht mit Sprungmarke
  if (categoryTitle && categorySlug) crumbs.push({ name: categoryTitle, item: `${wikiURL}#${encodeURIComponent(categorySlug)}` });
  crumbs.push({ name: title, item: url });

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: title,
      description,
      url,
      inLanguage: lang,
      ...(published || modified ? { datePublished: (published ?? modified)!.toISOString() } : {}),
      ...(modified || published ? { dateModified: (modified ?? published)!.toISOString() } : {}),
      // Google liest jede Seite für sich: Name und Logo hier mitgeben, nicht nur den Verweis auf die Startseite
      author: organizationRef(),
      publisher: organizationRef(),
      isPartOf: { '@type': 'WebSite', name: `${BRAND_NAME} Wiki`, url: wikiURL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        item: crumb.item,
      })),
    },
  ];
}
