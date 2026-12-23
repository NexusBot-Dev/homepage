import { expect, test, type Page } from '@playwright/test';
import { legalLang, SUPPORTED_LANGS } from '../../src/i18n/config';
import { useTranslations } from '../../src/i18n';

// Fester Suchindex: Der echte kommt aus Directus und ist ohne Verbindung leer
const wiki = (title: string, content = '') => ({ title, description: '', content, slug: `/de/wiki/x/${encodeURIComponent(title)}/`, type: 'Wiki', lang: 'de' });
const index = [
  wiki('Allgemeine Befehle', 'Auch Tickets lassen sich so öffnen.'),
  wiki('Twitch-Live-Benachrichtigung', 'Der Alert erscheint sofort.'),
  wiki('AutoMod', 'Filter gegen Spam.'),
  wiki('Ticket System', 'Kategorien und Panels.'),
  wiki('Überblick', 'Alles Wichtige.'),
];

async function search(page: Page, query: string) {
  await page.locator('[data-command-palette-toggle]:visible').first().click();
  await page.locator('#search-input').fill(query);
}

const titles = (page: Page) => page.locator('#search-results [role="option"] p:first-child');

test.describe('Suche', () => {
  for (const [query, expected] of [
    ['alert twitch', ['Twitch-Live-Benachrichtigung']],       // Wörter in beliebiger Reihenfolge, über Titel und Text
    ['auto mod', ['AutoMod']],
    ['Auto-Mod', ['AutoMod']],
    ['ticketsystem', ['Ticket System']],
    ['uberblick', ['Überblick']],
    ['ticket', ['Ticket System', 'Allgemeine Befehle']],      // Titel vor Fließtext
  ] as const) {
    test(`„${query}“ findet ${expected.join(', ')}`, async ({ page }) => {
      await page.route('**/search-index.json', (route) => route.fulfill({ json: index }));
      await page.goto('/de/');
      await search(page, query);
      await expect(titles(page)).toHaveText([...expected]);
    });
  }

  test('meldet beim Laden nicht „Keine Treffer“', async ({ page }) => {
    const t = useTranslations('de').search;
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route('**/search-index.json', async (route) => { await held; await route.fulfill({ json: index }); });
    await page.goto('/de/');
    await search(page, 'ticket');
    await expect(page.locator('#search-results')).toHaveText(t.loading);
    release();
    await expect(titles(page).first()).toHaveText('Ticket System');
  });

  test('zeigt einen Ladefehler an und versucht es beim Tippen erneut', async ({ page }) => {
    const t = useTranslations('de').search;
    let broken = true;
    await page.route('**/search-index.json', (route) => (broken ? route.fulfill({ status: 503 }) : route.fulfill({ json: index })));
    await page.goto('/de/');
    await search(page, 'ticket');
    await expect(page.locator('#search-results')).toHaveText(t.loadError);
    broken = false;
    await page.locator('#search-input').fill('ticket s');
    await expect(titles(page).first()).toHaveText('Ticket System');
  });

  for (const lang of SUPPORTED_LANGS) {
    test(`Index enthält die festen Seiten auf ${lang}`, async ({ request }) => {
      const t = useTranslations(lang);
      const entries: { title: string; slug: string; type: string; lang: string }[] = await (await request.get('/search-index.json')).json();
      const pages = entries.filter((entry) => entry.type === 'Page' && entry.lang === lang);
      expect(pages.map((page) => page.slug)).toEqual([
        `/${lang}/features/`, `/${lang}/premium/`, `/${lang}/premium/compare/`, `/${lang}/wiki/`, `/${lang}/changelog/`,
        `/${legalLang(lang)}/imprint/`, `/${legalLang(lang)}/privacy/`, `/${legalLang(lang)}/terms/`,
      ]);
      expect(pages.map((page) => page.title)).toContain(t.footer.imprint);
      for (const page of pages) expect((await request.get(page.slug, { maxRedirects: 0 })).status(), page.slug).toBe(200);
    });
  }
});
