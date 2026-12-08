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
