import { expect, test, type Page } from '@playwright/test';
import { SUPPORTED_LANGS } from '../../src/i18n/config';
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

  test('zeigt die Wiki-Kategorie und findet auch über sie', async ({ page }) => {
    const twin = (category: string, slug: string) => ({ ...wiki('Stream Alerts'), category, slug });
    await page.route('**/search-index.json', (route) => route.fulfill({ json: [
      twin('Befehle', '/de/wiki/dokumentation/stream-alerts/'), twin('Einrichtung', '/de/wiki/configuration/stream-alerts/'),
    ] }));
    await page.goto('/de/');
    await search(page, 'stream alerts');
    await expect(titles(page)).toHaveText(['Stream Alerts · Befehle', 'Stream Alerts · Einrichtung']);
    await page.locator('#search-input').fill('stream einrichtung');
    await expect(titles(page)).toHaveText(['Stream Alerts · Einrichtung']);
  });

  test('ein Treffer auf der aktuellen Seite schließt die Suche', async ({ page }) => {
    await page.route('**/search-index.json', (route) => route.fulfill({ json: [
      { title: 'Version 1.7', description: '', slug: '/de/changelog/#version-1-7', type: 'Changelog', lang: 'de' },
    ] }));
    await page.goto('/de/changelog/');
    await search(page, 'version');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/de\/changelog\/#version-1-7$/);
    await expect(page.locator('#command-palette')).toBeHidden();
    await expect(page.locator('main')).toHaveJSProperty('inert', false);
  });

  test.describe('Tastatur', () => {
    const option = (page: Page) => page.locator('#search-results [role="option"][aria-selected="true"]');

    test.beforeEach(async ({ page }) => {
      await page.route('**/search-index.json', (route) => route.fulfill({ json: [
        ...index, { title: 'Ticket Premium', description: '', slug: '/de/premium/', type: 'Page', lang: 'de' },
      ] }));
      await page.goto('/de/');
      await search(page, 'ticket');
      await expect(option(page)).toContainText('Ticket System');   // bester Treffer ist vorgewählt
    });

    test('Pfeiltasten wählen, Enter öffnet', async ({ page }) => {
      const input = page.locator('#search-input');
      await page.keyboard.press('ArrowDown');
      await expect(option(page)).toContainText('Ticket Premium');
      await expect(input).toHaveAttribute('aria-activedescendant', (await option(page).getAttribute('id'))!);
      await expect(input).toBeFocused();
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');   // vom ersten zum letzten
      await expect(option(page)).toContainText('Allgemeine Befehle');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/\/de\/premium\/$/);
    });

    test('Enter ohne Treffer und ohne Eingabe bleibt auf der Seite', async ({ page }) => {
      for (const query of ['gibtesnicht', '']) {
        await page.locator('#search-input').fill(query);
        await page.keyboard.press('Enter');
        await expect(option(page)).toHaveCount(0);
      }
      await expect(page).toHaveURL(/\/de\/$/);
    });

    test('Tab bleibt in der Suche, Escape gibt den Fokus zurück', async ({ page }) => {
      const close = page.locator('[data-command-close]');
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      for (let i = 0; i < 3; i += 1) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => !!document.activeElement?.closest('header, main, footer'))).toBe(false);
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('#command-palette')).toBeHidden();
      await expect(page.locator('[data-command-palette-toggle]:visible')).toBeFocused();
    });
  });

  test('der Schließen-Knopf schließt und gibt die Seite wieder frei', async ({ page }) => {
    await page.goto('/de/');
    await search(page, '');
    await expect(page.locator('main')).toHaveJSProperty('inert', true);
    await page.getByRole('button', { name: useTranslations('de').search.close }).click();
    await expect(page.locator('#command-palette')).toBeHidden();
    await expect(page.locator('main')).toHaveJSProperty('inert', false);
  });

  for (const lang of SUPPORTED_LANGS) {
    test(`Index enthält die festen Seiten auf ${lang}`, async ({ request }) => {
      const t = useTranslations(lang);
      const entries: { title: string; slug: string; type: string; lang: string }[] = await (await request.get('/search-index.json')).json();
      const pages = entries.filter((entry) => entry.type === 'Page' && entry.lang === lang);
      expect(pages.map((page) => page.slug)).toEqual([
        `/${lang}/features/`, `/${lang}/premium/`, `/${lang}/premium/compare/`, `/${lang}/wiki/`, `/${lang}/changelog/`,
        `/${lang}/imprint/`, `/${lang}/privacy/`, `/${lang}/terms/`,
      ]);
      expect(pages.map((page) => page.title)).toContain(t.footer.imprint);
      for (const page of pages) expect((await request.get(page.slug, { maxRedirects: 0 })).status(), page.slug).toBe(200);
    });
  }
});
