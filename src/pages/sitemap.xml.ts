import type { APIRoute } from 'astro';
import { SITE_URL } from '../config';
import { getWiki } from '../lib/content';
import { categoryIdOf, wikiArticlePath } from '../lib/wiki';
import { DEFAULT_LANG, LEGAL_LANGS, SUPPORTED_LANGS, isLegalPage } from '../i18n/config';
import { lastModified } from '../lib/seo';
import { isTranslated } from '../lib/translation';

type SitemapEntry = {
  path: string;
  lastmod?: Date;
};

const localizedStaticPaths: string[] = [
  '/',
  '/features/',
  '/premium/',
  '/wiki/',
  '/terms/',
  '/changelog/',
  '/changelog/archive/',
  '/privacy/',
  '/imprint/',
];

const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const formatDate = (date: Date) => date.toISOString().split('T')[0];

export const GET: APIRoute = async () => {
  let wikiEntries: SitemapEntry[] = [];

  try {
    // Slugs sind sprachneutral: eine Abfrage reicht, die Adressen gibt es in jeder Sprache
    const { categories, articles } = await getWiki(DEFAULT_LANG);

    const categoryMap = new Map<string, string>();
    for (const cat of categories) {
      if (cat.id && cat.slug) {
        categoryMap.set(String(cat.id), String(cat.slug).trim());
      }
    }

    for (const art of articles) {
      const artSlug = String(art.slug || '').trim();
      const catId = categoryIdOf(art.category);
      const catSlug = catId ? categoryMap.get(catId) : null;

      if (!artSlug || !catSlug) continue;

      const lastmod = lastModified(art);
      // Nur Sprachen mit eigenem Text: Seiten mit Rückfall auf eine andere Sprache sind noindex
      for (const lang of SUPPORTED_LANGS.filter((l) => isTranslated(art, l))) {
        wikiEntries.push({
          path: wikiArticlePath(lang, catSlug, artSlug),
          lastmod,
        });
      }
    }
  } catch (error) {
    console.error("Sitemap Directus Fetch Error:", error);
  }

  // Rechtstexte nur auf Deutsch und Englisch, die anderen Sprachen leiten dorthin weiter (src/middleware.ts)
  const localizedEntries: SitemapEntry[] = SUPPORTED_LANGS.flatMap((lang) =>
    localizedStaticPaths
      .filter((path) => !isLegalPage(path.split('/')[1]) || LEGAL_LANGS.includes(lang))
      .map((path) => ({
        path: path === '/' ? `/${lang}/` : `/${lang}${path}`,
      }))
  );

  const entries: SitemapEntry[] = [
    ...localizedEntries,
    ...wikiEntries
  ];

  const urls = entries
    .map((entry) => {
      const loc = new URL(entry.path, SITE_URL).href;
      const lastmod = entry.lastmod ? `\n    <lastmod>${formatDate(entry.lastmod)}</lastmod>` : '';

      return `  <url>
    <loc>${escapeXml(loc)}</loc>${lastmod}
  </url>`;
    })
    .join('\n');

  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};