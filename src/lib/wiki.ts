// Wiki-Artikel aus Directus (doc_articles): Übersetzung wählen und den Titel für Browser-Tab und Suchmaschinen bauen.

type Translation = Record<string, any> & { languages_code?: unknown };

function translationCode(translation: Translation): string {
  const raw = typeof translation.languages_code === 'object' && translation.languages_code !== null
    ? ((translation.languages_code as any).code || (translation.languages_code as any).id)
    : translation.languages_code;
  return String(raw || '').toLowerCase();
}

/** Felder in der Sprache der Seite ('de' → 'de-DE' usw.); Hauptfelder des Eintrags sind Deutsch. */
export function localizeArticle(item: any, targetLang: string) {
  if (!item) return null;
  const target = targetLang.toLowerCase();
  const translations: Translation[] = Array.isArray(item.translations) ? item.translations : [];
  const matched = translations.find((t) => {
    const code = translationCode(t);
    return code === target || code.startsWith(`${target}-`) || target.startsWith(`${code}-`);
  });

  return {
    ...item,
    title: matched?.title || item.title || '',
    description: matched?.description || item.description || '',
    content: matched?.content || item.content || '',
    // Kein Rückgriff auf den deutschen SEO-Titel auf englischen Seiten: dann lieber der englische Titel
    seo_title: matched?.seo_title || (target === 'de' ? item.seo_title : '') || '',
  };
}

/** Titel für Browser-Tab und Google: eigener SEO-Titel, sonst der kurze Titel aus Seitenleiste/Überschrift. */
export function wikiPageTitle(article: { title?: string; seo_title?: string }): string {
  const title = String(article.seo_title || '').trim() || String(article.title || '').trim();
  return `${title} | Nexus Wiki`;
}
