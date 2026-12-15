// Einträge der Sitemap aus Directus-Inhalten. Ohne Directus-Import, damit die Tests die Funktionen direkt prüfen.

import { SUPPORTED_LANGS } from '../i18n/config';
import { lastModifiedIn, parseDate } from './seo';
import { isTranslated, type Translatable } from './translation';
import { categoryIdOf, wikiArticlePath } from './wiki';

export type SitemapEntry = {
  path: string;
  lastmod?: Date;
};

/**
 * Wiki-Artikel in jeder Sprache mit eigenem Text (Seiten mit Rückfall auf eine andere Sprache sind noindex),
 * jeweils mit dem Datum, an dem der Text dieser Sprache zuletzt geändert wurde. Slugs sind sprachneutral.
 */
export function wikiSitemapEntries(categories: Translatable[], articles: Translatable[]): SitemapEntry[] {
  const categorySlugs = new Map<string, string>();
  for (const category of categories) {
    if (category.id && category.slug) categorySlugs.set(String(category.id), String(category.slug).trim());
  }

  const entries: SitemapEntry[] = [];
  for (const article of articles) {
    const articleSlug = String(article.slug || '').trim();
    const categoryId = categoryIdOf(article.category);
    const categorySlug = categoryId ? categorySlugs.get(categoryId) : undefined;
    if (!articleSlug || !categorySlug) continue;

    for (const lang of SUPPORTED_LANGS.filter((l) => isTranslated(article, l))) {
      entries.push({ path: wikiArticlePath(lang, categorySlug, articleSlug), lastmod: lastModifiedIn(article, lang) });
    }
  }
  return entries;
}

/** Datum des neuesten Releases: Dann kam zuletzt etwas auf die Changelog-Seite. */
export function newestReleaseDate(releases: readonly Record<string, unknown>[]): Date | undefined {
  const dates = releases.map((release) => parseDate(release.release_date)).filter((date): date is Date => !!date);
  return dates.length ? new Date(Math.max(...dates.map((date) => date.getTime()))) : undefined;
}
