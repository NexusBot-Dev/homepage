import type { APIRoute } from 'astro';
import { SITE_URL } from '../config';
import { getPage, getReleases, getWiki } from '../lib/content';
import { DEFAULT_LANG, LEGAL_LANGS, SUPPORTED_LANGS } from '../i18n/config';
import { newestReleaseDate, wikiSitemapEntries, type SitemapEntry } from '../lib/sitemap';

const localizedStaticPaths: string[] = [
  '/',
  '/features/',
  '/premium/',
  '/premium/compare/',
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
  let changelogLastmod: Date | undefined;

  try {
    // Slugs sind sprachneutral: eine Abfrage reicht, die Adressen gibt es in jeder Sprache
    const { categories, articles } = await getWiki(DEFAULT_LANG);
    wikiEntries = wikiSitemapEntries(categories, articles);
  } catch (error) {
    console.error("Sitemap Directus Fetch Error:", error);
  }

  try {
    // Neueste Releases stehen zuerst; das Datum gilt für /changelog/ in allen Sprachen
    changelogLastmod = newestReleaseDate(await getReleases(DEFAULT_LANG, 1));
  } catch (error) {
    console.error("Sitemap Changelog Fetch Error:", error);
  }

  // Rechtstexte nur in den Sprachen, in denen es sie in Directus gibt (die anderen zeigen den englischen Text)
  const legalLanguages = new Map<string, readonly string[]>();
  for (const [page, name] of [['imprint', 'imprint'], ['privacy', 'privacy'], ['terms', 'terms_of_service']] as const) {
    try {
      legalLanguages.set(page, (await getPage(name, DEFAULT_LANG))?.languages ?? LEGAL_LANGS);
    } catch (error) {
      legalLanguages.set(page, LEGAL_LANGS);
      console.error('Sitemap Legal Fetch Error:', error);
    }
  }
  const localizedEntries: SitemapEntry[] = SUPPORTED_LANGS.flatMap((lang) =>
    localizedStaticPaths
      .filter((path) => legalLanguages.get(path.split('/')[1])?.includes(lang) ?? true)
      .map((path) => ({
        path: path === '/' ? `/${lang}/` : `/${lang}${path}`,
        // Nur wo es ein echtes Änderungsdatum gibt; ein erfundenes (z. B. Build-Zeit) lernt Google zu ignorieren
        lastmod: path === '/changelog/' ? changelogLastmod : undefined,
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