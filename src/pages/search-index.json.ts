import { SUPPORTED_LANGS } from '../i18n/config';
import { CHANGELOG_PAGE_SIZE } from '../lib/changelog';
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
      slug: index < CHANGELOG_PAGE_SIZE ? `/${lang}/changelog/` : `/${lang}/changelog/archive/`,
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

export async function GET() {
  const parts = await Promise.all(SUPPORTED_LANGS.flatMap((lang) => [wikiEntries(lang), changelogEntries(lang)]));

  return new Response(JSON.stringify(parts.flat()), {
    headers: {
      'Content-Type': 'application/json',
      // Der Index ändert sich selten; Browser und Proxies dürfen ihn kurz behalten
      'Cache-Control': 'public, max-age=300',
    },
  });
}
