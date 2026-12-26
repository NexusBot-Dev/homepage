import { expect, test, type Page } from '@playwright/test';
import { de } from '../../src/i18n/de';
import { en } from '../../src/i18n/en';

async function useTheme(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
}

test.describe('theme and navigation regressions', () => {
  // Die Seite hat nur ein dunkles Design — auch bei hellem System und altem Wert aus dem früheren Umschalter
  for (const scheme of ['light', 'dark'] as const) {
    test(`always dark, even with system color scheme ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await useTheme(page, 'light');
      for (const path of ['/de/', '/de/premium/']) {
        await page.goto(path);
        const look = await page.evaluate(() => ({
          body: getComputedStyle(document.body).backgroundColor,
          scheme: getComputedStyle(document.documentElement).colorScheme,
        }));
        expect(look, path).toEqual({ body: 'rgb(9, 9, 11)', scheme: 'dark' });
      }
    });
  }
});

test.describe('search modal regressions', () => {
  // Fester Suchindex: Der echte kommt aus Directus und ist ohne Verbindung leer
  const index = [
    { title: 'Stream-Alerts einrichten', description: 'Twitch, YouTube und Kick', slug: '/de/wiki/stream/alerts/', type: 'Wiki', lang: 'de' },
    { title: 'Setting up stream alerts', description: 'Twitch, YouTube and Kick', slug: '/en/wiki/stream/alerts/', type: 'Wiki', lang: 'en' },
  ];

  test('search results stay sharp and readable over blurred backdrop', async ({ page }) => {
    await page.route('**/search-index.json', (route) => route.fulfill({ json: index }));
    await page.goto('/de/');
    await page.locator('[data-command-palette-toggle]:visible').first().click();
    await page.locator('#search-input').fill('stream');

    const palette = page.locator('#command-palette > div').nth(1);
    const backdrop = page.locator('[data-command-backdrop]');
    const results = page.locator('#search-results li');

    // Nur der Treffer in der Seitensprache
    await expect(results).toHaveCount(1);
    await expect(results.first()).toContainText('Stream-Alerts einrichten');
    await expect(results.first().locator('a')).toHaveAttribute('href', '/de/wiki/stream/alerts/');
    await expect(backdrop).toHaveCSS('backdrop-filter', /blur/);
    await expect(palette).toHaveCSS('filter', 'none');
  });
});

test.describe('seo regressions', () => {
  for (const lang of ['de', 'en'] as const) {
    test(`/${lang}/ exposes canonical, robots, open graph, and twitter metadata`, async ({ page }) => {
      await page.goto(`/${lang}/`);

      const url = `https://trynexus.de/${lang}/`;
      const image = lang === 'en' ? 'https://trynexus.de/og-image-en.png' : 'https://trynexus.de/og-image.png';   // Vorschaubild je Sprache
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
      await expect(page.locator('link[rel="sitemap"]')).toHaveAttribute('href', '/sitemap.xml');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', image);
      await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', lang === 'de' ? 'de_DE' : 'en_US');
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
      await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image);
    });
  }

  // Titel und Beschreibung (auch für Link-Vorschauen) kommen aus den Übersetzungen der Seitensprache
  const pages = {
    '': 'homeDescription',
    'features/': 'features',
    'premium/': 'premium',
    'premium/compare/': 'compare',
    'changelog/': 'changelog',
    'changelog/archive/': 'changelog',
    'wiki/': 'wiki',
    'privacy/': 'privacy',
    'terms/': 'terms',
    'imprint/': 'imprint',
  } as const;

  for (const [lang, dict] of Object.entries({ de, en })) {
    test(`/${lang}/ pages describe themselves in their own language`, async ({ page }) => {
      for (const [path, key] of Object.entries(pages)) {
        const text = dict.meta[key];
        await page.goto(`/${lang}/${path}`);
        for (const selector of ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]']) {
          await expect(page.locator(selector), `/${lang}/${path} ${selector}`).toHaveAttribute('content', text);
        }
      }

      await page.goto(`/${lang}/`);
      await expect(page).toHaveTitle(dict.meta.homeTitle);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', dict.meta.homeTitle);
      await expect(page.locator('footer')).toContainText(dict.meta.siteDescription);
    });

    // Suchbegriffe im Titel statt nur „Features“/„Premium“; je Seite genau eine H1
    test(`/${lang}/ features and premium have search-friendly titles and one h1`, async ({ page }) => {
      for (const [path, title] of [['features/', dict.meta.featuresTitle], ['premium/', dict.meta.premiumTitle]]) {
        await page.goto(`/${lang}/${path}`);
        await expect(page).toHaveTitle(`${title} | Nexus Bot`);
        await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', `${title} | Nexus Bot`);
        await expect(page.getByRole('heading', { level: 1 }), `/${lang}/${path}`).toHaveCount(1);
      }
      await expect(page.getByRole('heading', { level: 1 })).toContainText(dict.premium.headingHighlight);
      await page.goto(`/${lang}/premium/compare/`);
      await expect(page).toHaveTitle(`${dict.meta.compareTitle} | Nexus Bot`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await page.goto(`/${lang}/`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);   // Premium-Abschnitt dort bleibt H2
    });

    test(`/${lang}/ wiki and changelog have search-friendly titles`, async ({ page }) => {
      for (const [path, title, description] of [
        ['wiki/', dict.meta.wikiTitle, dict.meta.wiki],
        ['changelog/', dict.meta.changelogTitle, dict.meta.changelog],
      ]) {
        await page.goto(`/${lang}/${path}`);
        await expect(page).toHaveTitle(`${title} | Nexus Bot`);
        await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', description);
      }
    });

    test(`/${lang}/ homepage stays within search result lengths`, () => {
      expect(dict.meta.homeTitle.length).toBeLessThanOrEqual(60);
      expect(dict.meta.homeDescription.length).toBeLessThanOrEqual(160);
      expect(dict.meta.premium.length).toBeLessThanOrEqual(160);
      expect(dict.meta.compare.length).toBeLessThanOrEqual(160);
      // Google kürzt Titel ab ~60 Zeichen; „ | Nexus Bot“ kommt dazu
      for (const title of [dict.meta.featuresTitle, dict.meta.premiumTitle, dict.meta.compareTitle, dict.meta.wikiTitle, dict.meta.changelogTitle]) {
        expect(`${title} | Nexus Bot`.length, title).toBeLessThanOrEqual(62);
      }
      for (const description of [dict.meta.wiki, dict.meta.changelog]) {
        expect(description.length, description).toBeGreaterThanOrEqual(100);
        expect(description.length, description).toBeLessThanOrEqual(160);
      }
    });
  }

  // Überschriften ohne Sprünge: Mockup- und Footer-Titel sind keine Überschriften, jede H3 folgt einer H2
  for (const path of ['/de/', '/en/', '/de/features/', '/de/premium/', '/de/premium/compare/']) {
    test(`${path} heading levels do not skip`, async ({ page }) => {
      await page.goto(path);
      // querySelectorAll statt Locator: der würde auch ins Shadow-DOM der Astro-Dev-Toolbar schauen
      const levels = await page.evaluate(() =>
        [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((el) => Number(el.tagName[1]))
      );
      expect(levels[0]).toBe(1);
      levels.forEach((level, i) => {
        if (i > 0) expect(level, `Überschrift ${i}: h${levels[i - 1]} → h${level}`).toBeLessThanOrEqual(levels[i - 1] + 1);
      });
      await expect(page.locator('footer h1, footer h2, footer h3')).toHaveCount(0);
    });
  }

  test('German pages have no English FAQ heading', async ({ page }) => {
    for (const path of ['/de/', '/de/premium/']) {
      await page.goto(path);
      await expect(page.locator('body')).not.toContainText('Frequently Asked');
      await expect(page.getByRole('heading', { level: 2, name: `${de.faq.heading} ${de.faq.headingHighlight}` })).toBeVisible();
    }
  });

  test('translations differ between languages', () => {
    for (const key of Object.keys(de.meta) as (keyof typeof de.meta)[]) {
      expect(en.meta[key], key).not.toBe(de.meta[key]);
    }
    for (const key of Object.keys(de.notFound) as (keyof typeof de.notFound)[]) {
      expect(en.notFound[key], key).not.toBe(de.notFound[key]);
    }
  });

  test('only the homepage declares the bot as SoftwareApplication', async ({ page }) => {
    const types = async (path: string) => {
      await page.goto(path);
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      return blocks.map((block) => JSON.parse(block)['@type']);
    };
    for (const lang of ['de', 'en']) {
      expect(await types(`/${lang}/`), `/${lang}/`).toEqual(['WebSite', 'SoftwareApplication', 'Organization']);
      expect(await types(`/${lang}/features/`), `/${lang}/features/`).toEqual(['WebSite']);
    }
  });

  test('SoftwareApplication uses the homepage description', async ({ page }) => {
    for (const [lang, dict] of Object.entries({ de, en })) {
      await page.goto(`/${lang}/`);
      const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((b) => JSON.parse(b));
      expect(blocks.find((b) => b['@type'] === 'SoftwareApplication').description).toBe(dict.meta.homeDescription);
    }
  });

  test('homepage names Nexus as organization with logo and Discord server', async ({ page, request }) => {
    await page.goto('/de/');
    const blocks = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((b) => JSON.parse(b));
    const organization = blocks.find((b) => b['@type'] === 'Organization');
    expect(organization).toMatchObject({ '@id': 'https://trynexus.de/#organization', name: 'Nexus', logo: 'https://trynexus.de/logo.png' });
    expect(organization.sameAs).toContain('https://discord.gg/YFCrvBb6t3');
    expect(blocks.find((b) => b['@type'] === 'SoftwareApplication').publisher).toEqual({ '@id': organization['@id'] });

    const logo = await request.get('/logo.png');   // Google verlangt ein abrufbares Rasterbild ab 112 px
    expect(logo.status()).toBe(200);
    expect(logo.headers()['content-type']).toContain('image/png');
  });

  // Unbekannte Seiten: Sprache aus dem Pfad, ohne Sprachkürzel Deutsch
  for (const [path, dict, lang] of [
    ['/de/gibt-es-nicht/', de, 'de'],
    ['/en/does-not-exist/', en, 'en'],
    ['/gibt-es-nicht/', de, 'de'],
  ] as const) {
    test(`404 page speaks the language of ${path}`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page).toHaveTitle(`${dict.notFound.title} | Nexus Bot`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', dict.notFound.description);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(dict.notFound.heading);
      await expect(page.locator('main, body').first()).toContainText(dict.notFound.text);
      await expect(page.getByRole('link', { name: dict.notFound.homeButton })).toHaveAttribute('href', `/${lang}/`);
      await expect(page.getByRole('link', { name: dict.notFound.docsButton })).toHaveAttribute('href', `/${lang}/wiki/`);
    });
  }

  test('sitemap and robots are crawlable', async ({ page }) => {
    const sitemap = await page.goto('/sitemap.xml');
    expect(sitemap?.ok()).toBe(true);
    for (const lang of ['de', 'en', 'es', 'pt']) {
      for (const path of ['', 'features/', 'premium/', 'premium/compare/']) {
        await expect(page.locator('body')).toContainText(`https://trynexus.de/${lang}/${path}`);
      }
    }

    const robots = await page.goto('/robots.txt');
    expect(robots?.ok()).toBe(true);
    await expect(page.locator('body')).toContainText('User-agent: *');
    await expect(page.locator('body')).toContainText('Allow: /');
    await expect(page.locator('body')).toContainText('Content-Signal: search=yes, ai-input=yes, ai-train=no');
    await expect(page.locator('body')).toContainText('Sitemap: https://trynexus.de/sitemap.xml');
  });
});

test.describe('layout regressions', () => {
  test('homepage highlights keep a side margin', async ({ page }) => {
    await page.goto('/de/');
    for (const width of [360, 820, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const box = (await page.locator('#highlights .glass-panel').first().boundingBox())!;
      expect(box.x, `${width}px`).toBeGreaterThanOrEqual(16);
    }
  });

  // WCAG AA für große, fette Schrift: 3:1, für normale 4,5:1
  test('final invite button is readable', async ({ page }) => {
    await page.goto('/de/');
    const ratio = await page.locator('main section').last().getByRole('link', { name: de.cta.inviteButton }).evaluate((el) => {
      const context = document.createElement('canvas').getContext('2d')!;
      const luminance = (color: string) => {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
          const c = value / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const style = getComputedStyle(el);
      const [low, high] = [luminance(style.color), luminance(style.backgroundColor)].sort((a, b) => a - b);
      return (high + 0.05) / (low + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  test('feature cards do not clip their text', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Feature clipping check targets tablet/desktop grid behavior.');

    await page.goto('/');

    for (const card of await page.locator('#features .glass-panel').all()) {
      const clipped = await card.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
      expect(clipped).toBe(false);
    }
  });

  test('homepage feature cards do not overlap at iPad width', async ({ page, isMobile }) => {
    test.skip(isMobile, 'iPad layout check targets tablet/desktop grid behavior.');

    await page.goto('/');

    const cards = await page.locator('#features .glass-panel').all();
    const boxes = [];
    for (const card of cards) {
      const box = await card.boundingBox();
      expect(box).not.toBeNull();
      boxes.push(box!);
    }

    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
        const overlapY = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
        expect(overlapX * overlapY).toBe(0);
      }
    }
  });
});

// Nachgebaute Discord-Nachrichten: Nexus mit Logo und der Kennzeichnung „✓ APP“ (früher „BOT“)
test('Discord mockups show Nexus with its logo and the app tag', async ({ page }) => {
  await page.goto('/de/');

  const avatar = page.locator('#highlights [data-bento-bot-avatar]');
  await avatar.scrollIntoViewIfNeeded();
  await expect.poll(() => avatar.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(80);
  await expect(page.locator('#highlights [data-app-tag]')).toBeVisible();

  const tags = page.locator('[data-app-tag]');
  await expect(tags).toHaveCount(12); // 11 im Hero (10 im Chat, 1 in der Mitgliederliste), 1 im Bento Grid
  for (const tag of await tags.all()) {
    await expect(tag).toHaveText('App');
    await expect(tag.locator('svg')).toHaveCount(1);
  }
});
