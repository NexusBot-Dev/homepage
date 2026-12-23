import { SUPPORTED_LANGS, type Lang } from '../i18n/config';
import { CHANGELOG_PAGE_SIZE, releaseAnchor } from '../lib/changelog';
import { getReleases, getWiki } from '../lib/content';
import { useTranslations } from '../i18n';
import { categoryIdOf, wikiArticlePath } from '../lib/wiki';

// HTML aus dem WYSIWYG-Inhalt entfernen, damit nur Fließtext durchsucht wird
const toPlainText = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

const changelogEntries = async (lang: string) => {
  try {
    const releases = await getReleases(lang);
    // Neueste stehen auf der Hauptseite, alle älteren nur im Archiv
    return releases.map((item, index) => ({
      title: item.title ? `${item.version}: ${item.title}` : String(item.version ?? ''),
      description: useTranslations(lang).search.changelogEntry,
      content: toPlainText(String(item.content ?? '')),
      slug: `/${lang}/changelog/${index < CHANGELOG_PAGE_SIZE ? '' : 'archive/'}#${releaseAnchor(item.version)}`,
      type: 'Changelog',
      lang,
    }));
  } catch (error) {
    console.warn("Changelog-Suchindex konnte nicht geladen werden:", error);
    return [];
  }
};

const wikiEntries = async (lang: string) => {
  try {
    const { categories, articles } = await getWiki(lang);
    const categoriesById = new Map(categories.map((category) => [String(category.id), category]));

    return articles.flatMap((art) => {
      const cat = categoriesById.get(categoryIdOf(art.category) ?? '');
      const artSlug = String(art.slug || '').trim();
      const catSlug = String(cat?.slug || '').trim();
      if (!cat || !artSlug || !catSlug) return [];

      return [{
        title: art.title,
        category: cat.title,   // „Stream Alerts“ gibt es in mehreren Kategorien
        description: art.description || cat.title || '',
        content: toPlainText(art.content),
        slug: wikiArticlePath(lang, catSlug, artSlug),
        type: 'Wiki',
        lang,
      }];
    });
  } catch (error) {
    console.warn("Wiki-Suchindex konnte nicht geladen werden:", error);
    return [];
  }
};

// Feste Seiten: ohne sie findet die Suche weder „Impressum“ noch „Preise“. Der Seitentitel enthält weitere Suchbegriffe.
// Sie stehen am Ende des Index, damit bei gleich guten Treffern die Wiki-Artikel zuerst kommen.
const pageEntries = (lang: Lang) => {
  const t = useTranslations(lang);
  return [
    { title: t.nav.features, description: t.meta.features, content: t.meta.featuresTitle, slug: `/${lang}/features/` },
    { title: t.meta.premiumTitle, description: t.meta.premium, slug: `/${lang}/premium/` },
    { title: t.meta.compareTitle, description: t.meta.compare, slug: `/${lang}/premium/compare/` },
    { title: t.nav.wiki, description: t.meta.wiki, content: t.meta.wikiTitle, slug: `/${lang}/wiki/` },
    { title: t.nav.changelog, description: t.meta.changelog, content: t.meta.changelogTitle, slug: `/${lang}/changelog/` },
    { title: t.footer.imprint, description: t.meta.imprint, slug: `/${lang}/imprint/` },
    { title: t.footer.privacy, description: t.meta.privacy, slug: `/${lang}/privacy/` },
    { title: t.footer.terms, description: t.meta.terms, slug: `/${lang}/terms/` },
  ].map((page) => ({ ...page, type: 'Page', lang }));
};

export async function GET() {
  const parts = await Promise.all(SUPPORTED_LANGS.flatMap((lang) => [wikiEntries(lang), changelogEntries(lang), pageEntries(lang)]));

  return new Response(JSON.stringify(parts.flat()), {
    headers: {
      'Content-Type': 'application/json',
      // Der Index ändert sich selten; Browser und Proxies dürfen ihn kurz behalten
      'Cache-Control': 'public, max-age=300',
    },
  });
}
