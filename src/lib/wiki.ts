// Wiki-Artikel aus Directus (doc_articles): Übersetzung wählen und den Titel für Browser-Tab und Suchmaschinen bauen.

import { CONTENT_FALLBACK_LANG, DEFAULT_LANG } from '../i18n/config';
import { findTranslation, isTranslated, localize, type Translatable } from './translation';

/** Felder in der Sprache der Seite ('de' → 'de-DE' usw.); Hauptfelder des Eintrags sind Deutsch. */
export function localizeArticle<T extends Translatable>(item: T | null | undefined, targetLang: string) {
  if (!item) return null;
  const target = targetLang.toLowerCase();
  const translatedSeoTitle = findTranslation(item, target)?.seo_title;
  // Kein Rückgriff auf den deutschen SEO-Titel auf anderssprachigen Seiten: dann lieber der Titel in der Sprache.
  // Weitere Sprachen ohne eigenen Text zeigen den englischen Artikel, dann auch dessen SEO-Titel.
  const translated = isTranslated(item, target);
  const fallbackSeoTitle = target === DEFAULT_LANG
    ? item.seo_title
    : translated ? '' : findTranslation(item, CONTENT_FALLBACK_LANG)?.seo_title;
  return {
    ...localize(item, target, ['title', 'description', 'content']),
    seo_title: String(translatedSeoTitle || fallbackSeoTitle || ''),
    /** false: die Seite zeigt den Artikel einer anderen Sprache (Rückfall) — nicht indexieren, nicht in die Sitemap */
    translated,
  };
}

/**
 * Adresse eines Wiki-Artikels: immer mit „/“ am Ende (trailingSlash: 'always', sonst kostet jeder Klick eine
 * Weiterleitung) und mit kodierten Slugs, falls in Directus einmal Leer- oder Sonderzeichen stehen.
 */
export function wikiArticlePath(lang: string, categorySlug: unknown, articleSlug: unknown): string {
  const part = (slug: unknown) => encodeURIComponent(String(slug ?? '').trim());
  return `/${lang}/wiki/${part(categorySlug)}/${part(articleSlug)}/`;
}

/** Titel für Browser-Tab und Google: eigener SEO-Titel, sonst der kurze Titel aus Seitenleiste/Überschrift. */
export function wikiPageTitle(article: { title?: string; seo_title?: string }): string {
  const title = String(article.seo_title || '').trim() || String(article.title || '').trim();
  return `${title} | Nexus Wiki`;
}

/** Kategorie-ID eines Artikels: Directus liefert sie je nach Feldtyp als Zahl, Objekt oder Liste. */
export function categoryIdOf(catVal: any): string | null {
  if (!catVal) return null;
  if (Array.isArray(catVal) && catVal.length > 0) {
    const first = catVal[0];
    return String(typeof first === 'object' && first !== null ? (first.id || first.doc_categories_id) : first);
  }
  if (typeof catVal === 'object' && catVal !== null) {
    return String(catVal.id || catVal.doc_categories_id);
  }
  return String(catVal);
}

/**
 * Artikel zur Adresse /wiki/{categorySlug}/{articleSlug}/.
 * Groß-/Kleinschreibung in der Adresse spielt keine Rolle (/configuration/Automod/ findet „automod“).
 * Weicht die Adresse von der richtigen ab (andere Kategorie, veraltet, vertippt oder anders geschrieben), wird der
 * Artikel trotzdem gefunden – redirectCategory nennt dann die richtige Kategorie, damit die Seite per 301 auf die
 * richtige Adresse weiterleitet und es pro Artikel nur eine Adresse gibt.
 */
export function findWikiArticle(categories: any[], articles: any[], categorySlug: string, articleSlug: string) {
  const slugOf = (item: any) => String(item?.slug ?? '').trim();
  const key = (value: string) => value.toLowerCase();
  const requested = categories.find((cat) => key(slugOf(cat)) === key(categorySlug)) ?? null;

  const inRequested = requested
    ? articles.find((art) => key(slugOf(art)) === key(articleSlug) && categoryIdOf(art.category) === String(requested.id))
    : undefined;
  if (inRequested) {
    const exact = slugOf(requested) === categorySlug && slugOf(inRequested) === articleSlug;
    return { article: inRequested, category: requested, redirectCategory: exact ? null : slugOf(requested) };
  }

  const article = articles.find((art) => key(slugOf(art)) === key(articleSlug));
  if (!article) return null;
  const actual = categories.find((cat) => String(cat.id) === categoryIdOf(article.category));
  // Artikel ohne (gültige) Kategorie hat keine richtige Adresse: wie bisher unter der angefragten anzeigen
  if (!actual || !slugOf(actual)) return { article, category: requested, redirectCategory: null };
  return { article, category: actual, redirectCategory: slugOf(actual) };
}
