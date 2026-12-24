// Einzige Stelle, die Inhalte aus Directus liest. Alles läuft über den Cache (src/lib/cache.ts), HTML aus dem
// WYSIWYG wird einmal beim Laden bereinigt (src/lib/sanitize.ts) und ist danach überall sicher für set:html.
//
// Alle Funktionen werfen, wenn Directus nicht erreichbar ist und es keinen alten Stand gibt — was dann angezeigt
// wird (Fallback, leere Liste, 404), entscheidet die Seite.

import { cached } from './cache';
import { directus, readItems, readSingleton } from './directus';
import { protectEmails } from './email';
import { sanitizeHtml } from './sanitize';
import { SUPPORTED_LANGS, type Lang } from '../i18n/config';
import { contentLanguage, isTranslated, localize, type Translatable } from './translation';
import { categoryIdOf, localizeArticle } from './wiki';

const WITH_TRANSLATIONS = ['*', 'translations.*', 'translations.languages_code.*'];

/** HTML-Felder des Eintrags und aller seiner Übersetzungen bereinigen, E-Mail-Adressen darin verschleiern. */
function sanitizeFields<T extends Translatable>(item: T, fields: readonly string[]): T {
  const clean = <U extends Record<string, unknown>>(source: U): U => {
    const copy: Record<string, unknown> = { ...source };
    for (const field of fields) {
      if (field in copy) copy[field] = protectEmails(sanitizeHtml(copy[field]));
    }
    return copy as U;
  };
  return {
    ...clean(item),
    translations: Array.isArray(item.translations) ? item.translations.map(clean) : item.translations,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Wiki

type RawWiki = { categories: Translatable[]; articles: Translatable[] };

const loadWiki = async (): Promise<RawWiki> => {
  const [categories, articles] = await Promise.all([
    directus.request(readItems('doc_categories', { sort: ['sort'], fields: WITH_TRANSLATIONS })),
    directus.request(readItems('doc_articles', {
      filter: { status: { _eq: 'published' } },
      sort: ['sort'],
      // '*' bringt auch die Systemfelder date_created/date_updated mit, falls die Sammlung sie hat (Sitemap, JSON-LD)
      fields: WITH_TRANSLATIONS,
    })),
  ]);
  return {
    categories: categories as Translatable[],
    articles: (articles as Translatable[]).map((article) => sanitizeFields(article, ['content'])),
  };
};

/**
 * Kategorien und veröffentlichte Artikel in der Sprache der Seite. `tree` enthält jede Kategorie mit ihren
 * Artikeln (für Seitenleiste und Übersicht), auch leere — die blendet die Seite selbst aus.
 */
export async function getWiki(lang: string) {
  const raw = await cached('wiki', loadWiki);
  const categories = raw.categories.map((category) => localize(category, lang, ['title', 'description']));
  const articles = raw.articles.map((article) => localizeArticle(article, lang)!);
  const tree = categories.map((category) => ({
    ...category,
    articles: articles.filter((article) => categoryIdOf(article.category) === String(category.id)),
  }));
  return { categories, articles, tree };
}

// ---------------------------------------------------------------------------------------------------------------
// Rechtstexte (Singletons)

export type PageName = 'imprint' | 'privacy' | 'terms_of_service';

/**
 * Impressum, Datenschutz, AGB: title und content in der Sprache der Seite, alle übrigen Felder unverändert.
 * contentLang: Sprache, in der der Text wirklich vorliegt; languages: alle Sprachen mit eigenem Text.
 */
export async function getPage(name: PageName, lang: Lang) {
  const raw = await cached(`page:${name}`, async () => {
    const data = await directus.request(readSingleton(name, { fields: WITH_TRANSLATIONS }));
    return data ? sanitizeFields(data as Translatable, ['content']) : null;
  });
  if (!raw) return null;
  return {
    ...localize(raw, lang, ['title', 'content']),
    last_updated: raw.last_updated,
    contentLang: contentLanguage(raw, lang),
    languages: SUPPORTED_LANGS.filter((l) => isTranslated(raw, l)),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// FAQ

export async function getFaqs(lang: string): Promise<{ question: string; answer: string }[]> {
  const raw = await cached('faqs', async () => {
    const faqs = await directus.request(readItems('faqs', {
      sort: ['sort'],
      fields: ['question', 'answer', 'translations.*', 'translations.languages_code.*'],
    }));
    return (faqs as Translatable[]).map((faq) => sanitizeFields(faq, ['answer']));
  });
  return raw.map((faq) => {
    const { question, answer } = localize(faq, lang, ['question', 'answer']);
    return { question, answer };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Changelog

/**
 * Veröffentlichte Releases, neueste zuerst. title und content in der Sprache der Seite; version, badge und
 * release_date sind sprachneutral. contentLang: Sprache, in der der Text wirklich vorliegt. Ohne limit alle (Archiv).
 */
export async function getReleases(lang: Lang, limit?: number) {
  const raw = await cached('changelog', async () => {
    const releases = await directus.request(readItems('changelog', {
      filter: { status: { _eq: 'published' } },
      sort: ['-release_date'],
      limit: -1,
      fields: WITH_TRANSLATIONS,
    }));
    return (releases as Translatable[]).map((release) => sanitizeFields(release, ['content']));
  });
  const selected = limit === undefined ? raw : raw.slice(0, limit);
  return selected.map((release) =>
    Object.assign(localize(release, lang, ['title', 'content']), { contentLang: contentLanguage(release, lang) }));
}
