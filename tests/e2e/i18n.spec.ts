import { expect, test } from '@playwright/test';
import { DEFAULT_LANG, LANG_META, pageLang, SUPPORTED_LANGS } from '../../src/i18n/config';
import { useTranslations } from '../../src/i18n';
import { contentLanguage, isTranslated, localize } from '../../src/lib/translation';
import { localizeArticle, wikiArticlePath } from '../../src/lib/wiki';

// Sprache an einer Stelle (src/i18n/config.ts): Seiten, Kopfzeile, Suche und Metadaten lesen von dort.

test.describe('helpers', () => {
  test('wiki links end with a slash and encode their slugs', () => {
    expect(wikiArticlePath('de', 'configuration', 'automod')).toBe('/de/wiki/configuration/automod/');
    expect(wikiArticlePath('en', ' guides ', 'a b/c')).toBe('/en/wiki/guides/a%20b%2Fc/');
  });

  test('page language comes from the middleware, otherwise the default', () => {
    expect(pageLang({ lang: 'en' })).toBe('en');
    expect(pageLang({})).toBe(DEFAULT_LANG);
    expect(pageLang({ lang: 'xx' })).toBe(DEFAULT_LANG);
    expect(useTranslations('xx')).toBe(useTranslations(DEFAULT_LANG));
  });

  test('every language has its metadata and dictionary', () => {
    for (const lang of SUPPORTED_LANGS) {
      expect(LANG_META[lang].locale).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
      expect(useTranslations(lang).search.placeholder).toBeTruthy();
    }
  });
});

test('all dictionaries have the same list structure (icons and wiki links go by position)', () => {
  const shape = (value: unknown): unknown => Array.isArray(value)
    ? value.map(shape)
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]))
      : typeof value;
  const reference = shape(useTranslations('de'));
  for (const lang of SUPPORTED_LANGS) {
    expect(shape(useTranslations(lang)), lang).toEqual(reference);
  }
  // Feature-Tags (free/premium) müssen überall gleich sein, nicht nur vom selben Typ
  const tags = (lang: string) => useTranslations(lang).featureList.groups.map((g) => g.features.map((f) => f.tag));
  for (const lang of SUPPORTED_LANGS) expect(tags(lang), lang).toEqual(tags('de'));
});

test.describe('content fallback', () => {
  const article = {
    slug: 'tickets',
    title: 'Tickets (DE)',
    content: '<p>Deutsch</p>',
    seo_title: 'Ticketsystem einrichten',
    translations: [
      { languages_code: 'en-US', title: 'Tickets (EN)', content: '<p>English</p>', seo_title: 'Set up tickets' },
      { languages_code: 'es-ES', title: 'Tickets (ES)', content: '' },
    ],
  };

  test('further languages fall back to English, not German', () => {
    expect(localize(article, 'pt', ['title', 'content'])).toMatchObject({ title: 'Tickets (EN)', content: '<p>English</p>' });
    // Spanisch: eigener Titel, leerer Inhalt → englischer Inhalt
    expect(localize(article, 'es', ['title', 'content'])).toMatchObject({ title: 'Tickets (ES)', content: '<p>English</p>' });
  });

  test('English without translation still falls back to the German main fields', () => {
    const onlyGerman = { ...article, translations: [] };
    expect(localize(onlyGerman, 'en', ['title']).title).toBe('Tickets (DE)');
    expect(localize(onlyGerman, 'pt', ['title']).title).toBe('Tickets (DE)');
  });

  // Übersetzt wird nach und nach: der Hinweis „nur auf Englisch verfügbar“ hängt an contentLanguage und muss mit dem
  // fertigen Text verschwinden, nicht schon mit dem angelegten Eintrag
  test('the content language follows the translation step by step', () => {
    const withPt = (pt?: Record<string, unknown>) => ({
      ...article, translations: [...article.translations, ...(pt ? [{ languages_code: 'pt-BR', ...pt }] : [])],
    });
    expect(contentLanguage(withPt(), 'pt')).toBe('en');
    for (const empty of ['', null, '<p></p>', '<p>&nbsp;</p>']) {
      const started = withPt({ title: 'Tickets (PT)', content: empty });
      expect(contentLanguage(started, 'pt'), String(empty)).toBe('en');
      expect(localize(started, 'pt', ['title', 'content']), String(empty))
        .toMatchObject({ title: 'Tickets (PT)', content: '<p>English</p>' });   // kein leerer Artikel
    }
    const finished = withPt({ title: 'Tickets (PT)', content: '<p>Português</p>' });
    expect(contentLanguage(finished, 'pt')).toBe('pt');
    expect(localize(finished, 'pt', ['content']).content).toBe('<p>Português</p>');

    expect(contentLanguage(article, 'de')).toBe('de');
    expect(contentLanguage(article, 'en')).toBe('en');
    expect(contentLanguage({ ...article, translations: [] }, 'pt')).toBe('de');
  });

  test('wiki articles know whether they are translated', () => {
    expect(localizeArticle(article, 'de')!.translated).toBe(true);
    expect(localizeArticle(article, 'en')!.translated).toBe(true);
    // Spanisch hat nur einen Titel, der Content ist leer: halb angelegt, zählt noch nicht
    expect(localizeArticle(article, 'es')!.translated).toBe(false);
    const pt = localizeArticle(article, 'pt')!;
    expect(pt.translated).toBe(false);
    expect(pt.seo_title).toBe('Set up tickets');   // Rückfall: englischer Artikel mit englischem SEO-Titel
  });
});

test.describe('isTranslated', () => {
  const withEs = (es: Record<string, unknown>) => ({ title: 'DE', content: '<p>DE</p>', translations: [{ languages_code: 'es-ES', ...es }] });

  test('German always counts, other languages need a finished translation', () => {
    expect(isTranslated({ title: 'DE', content: '<p>DE</p>', translations: [] }, 'de')).toBe(true);
    expect(isTranslated(withEs({ title: 'ES', content: '<p>Texto</p>' }), 'es')).toBe(true);
    expect(isTranslated(withEs({ title: 'ES', content: '<p>Texto</p>' }), 'pt')).toBe(false);
  });

  test('half-created entries do not count', () => {
    expect(isTranslated(withEs({ title: 'ES', content: '' }), 'es')).toBe(false);
    expect(isTranslated(withEs({ title: 'ES', content: null }), 'es')).toBe(false);
    expect(isTranslated(withEs({ title: '', content: '<p>Texto</p>' }), 'es')).toBe(false);
    expect(isTranslated(withEs({ title: '   ', content: '<p>Texto</p>' }), 'es')).toBe(false);
  });

  test('an empty editor is empty, even with markup', () => {
    for (const content of ['<p></p>', '<p>&nbsp;</p>', '<p><br></p>', '<h2> </h2>\n<p></p>']) {
      expect(isTranslated(withEs({ title: 'ES', content }), 'es'), content).toBe(false);
    }
  });

  test('description and SEO title are optional', () => {
    expect(isTranslated(withEs({ title: 'ES', content: '<p>Texto</p>', description: '', seo_title: null }), 'es')).toBe(true);
  });
});

test.describe('pages', () => {
  test('hreflang lists every language, x-default is English', async ({ page }) => {
    await page.goto('/de/premium/');
    for (const lang of SUPPORTED_LANGS) {
      await expect(page.locator(`link[rel="alternate"][hreflang="${lang}"]`))
        .toHaveAttribute('href', `https://trynexus.de/${lang}/premium/`);
    }
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]'))
      .toHaveAttribute('href', 'https://trynexus.de/en/premium/');
    const ogAlternates = await page.locator('meta[property="og:locale:alternate"]').evaluateAll(
      (metas) => metas.map((meta) => meta.getAttribute('content')),
    );
    expect(ogAlternates).toEqual(SUPPORTED_LANGS.filter((lang) => lang !== 'de').map((lang) => LANG_META[lang].ogLocale));
  });

  test('404 without language prefix has no hreflang', async ({ page }) => {
    await page.goto('/gibt-es-nicht/');
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
  });

  for (const lang of SUPPORTED_LANGS) {
    test(`search speaks ${lang}`, async ({ page }) => {
      const t = useTranslations(lang);
      await page.route('**/search-index.json', (route) => route.fulfill({ json: [] }));
      await page.goto(`/${lang}/`);

      await page.locator('[data-command-palette-toggle]:visible').first().click();
      const input = page.locator('#search-input');
      await expect(input).toHaveAttribute('placeholder', t.search.placeholder);
      await expect(page.locator('#search-help')).toContainText(t.search.emptyTitle);

      await input.fill('gibt es sicher nicht');
      await expect(page.locator('#search-results')).toContainText(t.search.noResults);
      await expect(input).toHaveAttribute('aria-expanded', 'true');

      await page.keyboard.press('Escape');
      await expect(page.locator('#command-palette')).toBeHidden();
    });
  }

  test('keyboard shortcut opens and closes the search', async ({ page }) => {
    await page.goto('/en/');
    await page.keyboard.press('Control+k');
    await expect(page.locator('#command-palette')).toBeVisible();
    await page.keyboard.press('Control+k');
    await expect(page.locator('#command-palette')).toBeHidden();
  });

  test('shortcut label matches the language', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile-chrome', 'Suchfeld mit Kürzel erst ab lg');
    await page.goto('/de/');
    await expect(page.locator('header kbd')).toHaveText(useTranslations('de').nav.searchShortcut);
  });

  test('mobile menu reports whether it is open', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chrome', 'Menü-Knopf nur auf dem Handy');
    await page.goto('/de/');
    const button = page.locator('#mobile-menu-btn');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.click();
    await expect(page.locator('#mobile-menu')).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
  });
});
