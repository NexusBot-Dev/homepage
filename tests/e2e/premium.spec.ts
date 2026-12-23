import { expect, test } from '@playwright/test';
import { SUPPORTED_LANGS } from '../../src/i18n/config';
import { useTranslations } from '../../src/i18n';
import { PREMIUM_PRICE, PREMIUM_STORE_URL } from '../../src/config';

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

    test('Vergleichsseite nennt den Preis und führt zum Kauf', async ({ page }) => {
      await page.goto(`/${lang}/premium/compare/`);
      await expect(page.locator('thead th').last()).toContainText(`${PREMIUM_PRICE} ${t.premium.premiumPlan.priceSuffix}`);
      await expect(page.getByRole('link', { name: t.premium.premiumPlan.cta })).toHaveAttribute('href', PREMIUM_STORE_URL);
    });

    // Früher stand die Premium-Spalte auf dem Handy halb außerhalb („Vollständi“)
    test('Vergleichstabelle passt auf schmale Handys', async ({ page }) => {
      await page.goto(`/${lang}/premium/compare/`);
      for (const width of [360, 390, 412]) {
        await page.setViewportSize({ width, height: 800 });
        const overflow = await page.locator('table').evaluate((table) => table.parentElement!.scrollWidth - table.parentElement!.clientWidth);
        expect(overflow, `${width}px`).toBe(0);
      }
    });

    test('Premium-Seite beantwortet Fragen zum Abo, die Startseite die allgemeinen', async ({ page }) => {
      const questions = page.locator('main details h3');
      await page.goto(`/${lang}/premium/`);
      await expect(questions).toHaveText(t.premium.faq.map((item) => item.question));
      await questions.last().click();
      const terms = page.locator('main details[open] a');
      await expect(terms).toHaveAttribute('href', `/${lang}/terms/`);

      await page.goto(`/${lang}/`);
      await expect(page.locator('main details').filter({ hasText: t.premium.faq[0].question })).toHaveCount(0);
    });

    test('Preis pro Server und Kündigung stehen beim Kaufknopf', async ({ page }) => {
      for (const path of ['premium/', 'premium/compare/']) {
        await page.goto(`/${lang}/${path}`);
        await expect(page.locator('main'), path).toContainText(t.premium.premiumPlan.priceSuffix);
        await expect(page.locator('main'), path).toContainText(t.premium.premiumPlan.note);
      }
    });

    test('Überschrift hat ein Leerzeichen vor der Hervorhebung', async ({ page }) => {
      await page.goto(`/${lang}/premium/`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${t.premium.heading} ${t.premium.headingHighlight}`);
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

test('Haken und Kreuz haben einen Text für Screenreader', async ({ page }) => {
  const t = useTranslations('de').premium;
  await page.goto('/de/premium/compare/');
  const name = 'Zeitgesteuerte Embeds (Schedules)';
  const cells = page.locator('tr').filter({ has: page.getByRole('cell', { name, exact: true }) }).getByRole('cell');
  await expect(cells).toHaveText([name, t.tableNotIncluded, t.tableIncluded]);
});

test('AutoMod-Eskalation steht mit ihren Limits in der Tabelle', async ({ page }) => {
  await page.goto('/de/premium/compare/');
  const name = 'AutoMod-Eskalation';
  const cells = page.locator('tr').filter({ has: page.getByRole('cell', { name, exact: true }) }).getByRole('cell');
  await expect(cells).toHaveText([name, '1 Stufe', 'Bis zu 5 Stufen']);
});
