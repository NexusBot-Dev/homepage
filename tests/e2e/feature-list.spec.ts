import { expect, test } from '@playwright/test';
import { de } from '../../src/i18n/de';
import { en } from '../../src/i18n/en';

// Icons und Wiki-Links der Feature-Karten stehen in eigenen Listen (src/components/FeatureList.astro) und werden über
// die Position zugeordnet — eine neue Karte ohne passenden Eintrag verschiebt alles dahinter.

const FALLBACK_ICON = 'path[d="M9 12l2 2 4-4"]';

for (const [lang, dict] of [['de', de], ['en', en]] as const) {
  test.describe(`/${lang}/features/`, () => {
    const card = (page: import('@playwright/test').Page, title: string) =>
      page.locator('div.glass-panel').filter({ has: page.getByRole('heading', { level: 3, name: title, exact: true }) });

    test('jede Karte hat ein eigenes Icon', async ({ page }) => {
      await page.goto(`/${lang}/features/`);
      const titles = dict.featureList.groups.flatMap((g) => g.features.map((f) => f.title));
      for (const title of titles) {
        await expect(card(page, title), title).toHaveCount(1);
        await expect(card(page, title).locator(FALLBACK_ICON), title).toHaveCount(0);
      }
    });

    test('Wiki-Links passen zur Karte', async ({ page }) => {
      await page.goto(`/${lang}/features/`);
      const expected: [string, string][] = [
        [dict.featureList.groups[1].features[2].title, `/${lang}/wiki/dokumentation/welcome/`],
        [dict.featureList.groups[1].features[3].title, `/${lang}/wiki/guides/auto-roles/`],
        [dict.featureList.groups[1].features[4].title, `/${lang}/wiki/dokumentation/boost/`],
        [dict.featureList.groups[1].features[5].title, `/${lang}/wiki/dokumentation/giveaways/`],
        [dict.featureList.groups[2].features[3].title, `/${lang}/wiki/guides/twitch-schedule-discord-events/`],
      ];
      for (const [title, href] of expected) {
        await expect(card(page, title).getByRole('link'), title).toHaveAttribute('href', href);
      }
      await expect(page.locator('a[href*="/wiki/dokumentation/streamplan/"]')).toHaveCount(0);   // gibt es nicht (404)
    });

    test('Auto-Rollen als Karte und in der Premium-Tabelle', async ({ page }) => {
      const autoRoles = dict.featureList.groups[1].features[3];
      expect(autoRoles.title).toBe(lang === 'de' ? 'Auto-Rollen' : 'Auto Roles');
      await page.goto(`/${lang}/features/`);
      await expect(card(page, autoRoles.title)).toContainText(autoRoles.description);

      await page.goto(`/${lang}/premium/`);
      const row = page.locator('tr').filter({ hasText: lang === 'de' ? 'Auto-Rollen' : 'Auto roles' });
      await expect(row).toHaveCount(1);
      await expect(row).toContainText(lang === 'de' ? '2 je Liste' : '2 per list');
      await expect(row).toContainText(lang === 'de' ? '5 je Liste' : '5 per list');
    });
  });
}
