import { expect, test } from '@playwright/test';
import { SUPPORTED_LANGS, useTranslations } from '../../src/i18n';

// In den Tests läuft kein Directus: die Seiten müssen das ehrlich sagen, statt „wird geladen“, „noch nichts
// veröffentlicht“ oder „nicht gefunden“ zu behaupten.

const ARTICLE = 'wiki/dokumentation/stream-alerts/';

test.beforeEach(async ({ request }) => {
  const status = (await request.get(`/de/${ARTICLE}`)).status();
  test.skip(status === 200, 'Directus ist erreichbar');
});

for (const lang of SUPPORTED_LANGS) {
  test(`/${lang}/: Rechtstexte, Wiki und Changelog melden den Ausfall`, async ({ page }) => {
    for (const path of ['imprint/', 'privacy/', 'terms/', 'wiki/', 'changelog/', 'changelog/archive/']) {
      await page.goto(`/${lang}/${path}`);
      await expect(page.locator('[data-content-unavailable]'), path).toHaveText(useTranslations(lang).common.unavailable);
    }
  });

  test(`/${lang}/: Wiki-Artikel antwortet mit 503 statt 404`, async ({ page }) => {
    const t = useTranslations(lang);
    const response = await page.goto(`/${lang}/${ARTICLE}`);
    expect(response?.status()).toBe(503);
    expect(response?.headers()['retry-after']).toBeTruthy();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(t.common.unavailableTitle);
    // „Erneut versuchen“ und der Sprachumschalter bleiben beim Artikel
    await expect(page.getByRole('link', { name: t.common.retry })).toHaveAttribute('href', `/${lang}/${ARTICLE}`);
    await expect(page.locator('#lang-dropdown a[lang="en"]')).toHaveAttribute('href', `/en/${ARTICLE}`);
  });
}
