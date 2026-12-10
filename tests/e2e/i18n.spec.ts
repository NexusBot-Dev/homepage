import { expect, test } from '@playwright/test';
import { DEFAULT_LANG, LANG_META, pageLang, SUPPORTED_LANGS } from '../../src/i18n/config';
import { useTranslations } from '../../src/i18n';
import { wikiArticlePath } from '../../src/lib/wiki';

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

test.describe('pages', () => {
  test('hreflang lists every language, x-default is English', async ({ page }) => {
    await page.goto('/de/premium/');
    for (const lang of SUPPORTED_LANGS) {
      await expect(page.locator(`link[rel="alternate"][hreflang="${lang}"]`))
        .toHaveAttribute('href', `https://trynexus.de/${lang}/premium/`);
    }
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]'))
      .toHaveAttribute('href', 'https://trynexus.de/en/premium/');
    await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute('content', 'en_US');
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
