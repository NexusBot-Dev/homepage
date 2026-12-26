import { expect, test, type Page } from '@playwright/test';
import { LANG_META, SUPPORTED_LANGS, useTranslations } from '../../src/i18n';

// Startseite: Bilder des Dashboards, umschaltbar ohne JavaScript (src/components/DashboardPreview.astro)

const VIEWS = ['overview', 'stream-alerts', 'automod'];
const view = (page: Page, key: string) => page.locator(`[data-dashboard-view="${key}"]`);
const imageOf = (page: Page, key: string) => view(page, key).locator('img');

async function expectView(page: Page, key: string) {
  for (const other of VIEWS) await expect(view(page, other)).toBeVisible({ visible: other === key });
  await expect.poll(() => imageOf(page, key).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(700);
}

for (const lang of SUPPORTED_LANGS) {
  test(`/${lang}/ zeigt das Dashboard in ${LANG_META[lang].name}`, async ({ page, isMobile }) => {
    await page.goto(`/${lang}/`);
    const d = useTranslations(lang).dashboardPreview;
    await page.locator('#dashboard').scrollIntoViewIfNeeded();
    for (const [key, text] of [['overview', d.overview], ['stream-alerts', d.streamAlerts], ['automod', d.autoMod]] as const) {
      await page.getByRole('radio', { name: text.label, exact: true }).check();
      await expectView(page, key);
      await expect(imageOf(page, key)).toHaveAttribute('alt', text.alt);
      const src = await imageOf(page, key).evaluate((img: HTMLImageElement) => img.currentSrc);
      expect(src).toContain(`${key}-${lang}${isMobile ? '-mobile' : ''}.`);
    }
  });
}

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('lässt sich das Bild trotzdem umschalten', async ({ page }) => {
    await page.goto('/de/');
    await expect(view(page, 'overview')).toBeVisible();
    await page.getByRole('radio', { name: 'AutoMod' }).check();
    await expect(view(page, 'automod')).toBeVisible();
    await expect(view(page, 'overview')).toBeHidden();
  });
});

test('Pfeiltasten wechseln die Ansicht, verborgene Bilder werden vorher nicht geladen', async ({ page }) => {
  const loaded: string[] = [];
  page.on('request', (request) => { if (/stream-alerts|automod/.test(request.url())) loaded.push(request.url()); });
  await page.goto('/de/');
  await page.locator('#dashboard').scrollIntoViewIfNeeded();
  await expectView(page, 'overview');
  expect(loaded).toEqual([]);
  await page.getByRole('radio', { name: 'Übersicht' }).focus();
  await page.keyboard.press('ArrowRight');
  await expectView(page, 'stream-alerts');
});
