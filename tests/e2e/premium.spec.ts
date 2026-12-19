import { expect, test } from '@playwright/test';
import { SUPPORTED_LANGS } from '../../src/i18n/config';
import { useTranslations } from '../../src/i18n';

// Startseite und /premium: nur die Preiskarten und ein Link. Die vollständige Vergleichstabelle steht auf einer
// eigenen Seite (/premium/compare/), nach Bereichen gruppiert.

for (const lang of SUPPORTED_LANGS) {
  const t = useTranslations(lang);

  test.describe(`/${lang}/ Premium`, () => {
    for (const path of ['', 'premium/']) {
      test(`/${lang}/${path} zeigt die Karten ohne Tabelle und verlinkt den Vergleich`, async ({ page }) => {
        await page.goto(`/${lang}/${path}`);
        const section = page.locator('#premium');
        await expect(section.getByRole('heading', { name: t.premium.free.name, exact: true })).toHaveCount(1);
        await expect(page.locator('table')).toHaveCount(0);
        await expect(section.getByRole('link', { name: t.premium.detailsLink }))
          .toHaveAttribute('href', `/${lang}/premium/compare/`);
      });
    }

    test('Vergleichsseite zeigt jede Zeile in ihrem Bereich', async ({ page }) => {
      await page.goto(`/${lang}/premium/compare/`);
      await expect(page.getByRole('heading', { level: 1 }))
        .toHaveText(`${t.premium.comparisonTitle} ${t.premium.comparisonTitleHighlight}`);
      const groups = page.locator('table tbody');
      await expect(groups).toHaveCount(t.premium.tableGroups.length);
      for (const [i, group] of t.premium.tableGroups.entries()) {
        await expect(groups.nth(i).locator('th')).toHaveText(group.category);
        await expect(groups.nth(i).locator('td:first-child')).toHaveText(group.rows.map((row) => row.name));
      }
      await expect(page.locator('#premium')).toHaveCount(0);   // keine Preiskarten noch einmal
      await expect(page.getByRole('link', { name: t.premium.finalCtaButton })).toHaveCount(1);
    });

    test('Kopf- und Fußzeile führen auf die Premium-Seite', async ({ page }) => {
      await page.goto(`/${lang}/`);
      // Desktop-Navigation und Handy-Menü, je nach Breite ist eines davon ausgeblendet
      const navLinks = page.locator('header').getByRole('link', { name: t.nav.premium, exact: true, includeHidden: true });
      await expect(navLinks).toHaveCount(2);
      for (const link of await navLinks.all()) await expect(link).toHaveAttribute('href', `/${lang}/premium/`);
      await expect(page.locator('footer').getByRole('link', { name: t.footer.premiumPromo, exact: true }))
        .toHaveAttribute('href', `/${lang}/premium/`);
      await expect(page.locator('a[href$="#premium"]')).toHaveCount(0);
    });
  });
}

test('AutoMod-Eskalation steht mit ihren Limits in der Tabelle', async ({ page }) => {
  await page.goto('/de/premium/compare/');
  const name = 'AutoMod-Eskalation';
  const cells = page.locator('tr').filter({ has: page.getByRole('cell', { name, exact: true }) }).getByRole('cell');
  await expect(cells).toHaveText([name, '1 Stufe', 'Bis zu 5 Stufen']);
});
