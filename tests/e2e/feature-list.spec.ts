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
        [dict.featureList.groups[3].features[0].title, `/${lang}/wiki/dokumentation/tickets/`],
        [dict.featureList.groups[3].features[1].title, `/${lang}/wiki/dokumentation/tickets/`],
        [dict.featureList.groups[3].features[3].title, `/${lang}/wiki/dokumentation/general/`],
      ];
      for (const [title, href] of expected) {
        await expect(card(page, title).getByRole('link'), title).toHaveAttribute('href', href);
      }
      await expect(card(page, dict.featureList.groups[3].features[2].title).getByRole('link')).toHaveCount(0);   // Dashboard
      await expect(page.locator('a[href*="/wiki/dokumentation/streamplan/"]')).toHaveCount(0);   // gibt es nicht (404)
    });

    test('Auto-Rollen als Karte und in der Premium-Tabelle', async ({ page }) => {
      const autoRoles = dict.featureList.groups[1].features[3];
      expect(autoRoles.title).toBe(lang === 'de' ? 'Auto-Rollen' : 'Auto Roles');
      await page.goto(`/${lang}/features/`);
      await expect(card(page, autoRoles.title)).toContainText(autoRoles.description);

      await page.goto(`/${lang}/premium/compare/`);
      const row = page.locator('tr').filter({ hasText: lang === 'de' ? 'Auto-Rollen' : 'Auto roles' });
      await expect(row).toHaveCount(1);
      await expect(row).toContainText(lang === 'de' ? '2 je Liste' : '2 per list');
      await expect(row).toContainText(lang === 'de' ? '5 je Liste' : '5 per list');
    });

    test('Tickets: Panels und Formulare als Karten, Limits getrennt in der Premium-Tabelle', async ({ page }) => {
      const [tickets, forms] = dict.featureList.groups[3].features;
      expect(tickets.title).toBe(lang === 'de' ? 'Ticket-System' : 'Ticket System');
      expect(forms.title).toBe(lang === 'de' ? 'Ticket-Formulare' : 'Ticket Forms');
      await page.goto(`/${lang}/features/`);
      await expect(card(page, tickets.title)).toContainText(lang === 'de' ? 'Mehrere Ticket-Panels' : 'Multiple ticket panels');
      await expect(card(page, forms.title)).toContainText(forms.description);

      await page.goto(`/${lang}/premium/compare/`);
      const rows: [string, string, string][] = lang === 'de'
        ? [['Ticket-Kategorien', 'Bis zu 2', 'Bis zu 10'], ['Ticket-Panels', 'Bis zu 1', 'Bis zu 5'], ['Ticket-Formulare', 'Bis zu 1', 'Bis zu 10']]
        : [['Ticket categories', 'Up to 2', 'Up to 10'], ['Ticket panels', 'Up to 1', 'Up to 5'], ['Ticket forms', 'Up to 1', 'Up to 10']];
      for (const [name, free, premium] of rows) {
        const cells = page.locator('tr').filter({ has: page.getByRole('cell', { name, exact: true }) }).getByRole('cell');
        await expect(cells, name).toHaveText([name, free, premium]);
      }
      await expect(page.locator('tr').filter({ hasText: /Kategorien \/ Panels|categories \/ panels/ })).toHaveCount(0);
    });
  });
}
