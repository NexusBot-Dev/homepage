import { expect, test, type APIRequestContext } from '@playwright/test';

// Rechtstexte (Impressum, Datenschutz, AGB) gibt es nur auf Deutsch und Englisch (src/i18n/config.ts, LEGAL_LANGS).
// Weitere Sprachen leiten dauerhaft auf die englische Fassung weiter.

const LEGAL = ['imprint', 'privacy', 'terms'];

async function redirectOf(request: APIRequestContext, path: string, acceptLanguage?: string) {
  const response = await request.get(path, {
    maxRedirects: 0,
    headers: acceptLanguage === undefined ? {} : { 'Accept-Language': acceptLanguage },
  });
  return { status: response.status(), location: response.headers()['location'] };
}

for (const lang of ['es', 'pt']) {
  test(`/${lang}/ legal pages redirect permanently to English`, async ({ request }) => {
    for (const page of LEGAL) {
      // Unabhängig von der Browsersprache: es gibt keine spanische/portugiesische Fassung
      expect(await redirectOf(request, `/${lang}/${page}/`, 'de')).toEqual({ status: 301, location: `/en/${page}/` });
    }
    expect(await redirectOf(request, `/${lang}/imprint/?ref=discord`)).toEqual({ status: 301, location: '/en/imprint/?ref=discord' });
  });

  test(`/${lang}/imprint without trailing slash ends on the English imprint`, async ({ request }) => {
    // Den Schrägstrich hängt Astro erst im Build per Weiterleitung an; der Dev-Server antwortet vorher mit 404
    const probe = await request.get('/de/privacy', { maxRedirects: 0 });
    test.skip(probe.status() === 404, 'only in the production build (npm run test:e2e:build)');
    const response = await request.get(`/${lang}/imprint`);
    expect(response.status()).toBe(200);
    expect(new URL(response.url()).pathname).toBe('/en/imprint/');
  });

  test(`/${lang}/ other pages stay in their language`, async ({ request }) => {
    for (const page of ['features/', 'changelog/', 'wiki/']) {
      expect((await request.get(`/${lang}/${page}`, { maxRedirects: 0 })).status(), page).toBe(200);
    }
  });

  test(`/${lang}/ footer links straight to the English legal pages`, async ({ page }) => {
    await page.goto(`/${lang}/`);
    for (const name of LEGAL) {
      await expect(page.locator(`footer a[href="/en/${name}/"]`)).toHaveCount(1);
      await expect(page.locator(`footer a[href="/${lang}/${name}/"]`)).toHaveCount(0);
    }
  });
}

test('old legal paths go straight to English for Spanish/Portuguese browsers', async ({ request }) => {
  expect(await redirectOf(request, '/imprint/', 'es-ES,es;q=0.9')).toEqual({ status: 301, location: '/en/imprint/' });
  expect(await redirectOf(request, '/privacy/', 'pt-BR')).toEqual({ status: 301, location: '/en/privacy/' });
  expect(await redirectOf(request, '/terms/', 'de-DE')).toEqual({ status: 301, location: '/de/terms/' });
});

for (const lang of ['de', 'en']) {
  test(`/${lang}/ legal pages exist and only point to de/en`, async ({ page }) => {
    for (const name of LEGAL) {
      const response = await page.goto(`/${lang}/${name}/`);
      expect(response?.status(), name).toBe(200);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'index, follow');
      const hreflangs = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((links) =>
        links.map((link) => `${link.getAttribute('hreflang')} ${link.getAttribute('href')}`));
      expect(hreflangs.sort()).toEqual([
        `de https://trynexus.de/de/${name}/`,
        `en https://trynexus.de/en/${name}/`,
        `x-default https://trynexus.de/en/${name}/`,
      ]);
      await expect(page.locator(`footer a[href="/${lang}/${name}/"]`)).toHaveCount(1);
    }
  });
}

test('sitemap lists legal pages only in German and English', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const name of LEGAL) {
    expect(sitemap).toContain(`https://trynexus.de/de/${name}/`);
    expect(sitemap).toContain(`https://trynexus.de/en/${name}/`);
    expect(sitemap).not.toContain(`https://trynexus.de/es/${name}/`);
    expect(sitemap).not.toContain(`https://trynexus.de/pt/${name}/`);
  }
  // Andere Seiten weiter in allen Sprachen
  expect(sitemap).toContain('https://trynexus.de/es/changelog/');
  expect(sitemap).toContain('https://trynexus.de/pt/features/');
});
