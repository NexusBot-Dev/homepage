import { expect, test, type APIRequestContext } from '@playwright/test';

// Weiterleitungen ohne Sprachkürzel (src/middleware.ts): nach der selbst gewählten Sprache (Cookie), dann nach
// Browsersprache, sonst Englisch (= hreflang x-default).
// Suchmaschinen senden meist keine Sprache → sie bekommen die englische Seite statt der deutschen.

async function redirectOf(request: APIRequestContext, path: string, acceptLanguage?: string, cookie?: string) {
  const response = await request.get(path, {
    maxRedirects: 0,
    headers: {
      ...(acceptLanguage !== undefined && { 'Accept-Language': acceptLanguage }),
      ...(cookie !== undefined && { Cookie: cookie }),
    },
  });
  return { status: response.status(), location: response.headers()['location'], vary: response.headers()['vary'] ?? '' };
}

for (const [acceptLanguage, target] of [
  ['de-DE,de;q=0.9,en;q=0.8', '/de/'],
  ['de', '/de/'],
  ['en-US,en;q=0.9', '/en/'],
  ['es-MX,es;q=0.9,en;q=0.8', '/es/'],
  ['pt-BR,pt;q=0.9,en;q=0.8', '/pt/'],
  ['pt-PT', '/pt/'],
  ['fr-FR,fr;q=0.9', '/en/'],                  // nicht unterstützt → Englisch
  ['fr-FR, de;q=0.8, en;q=0.5', '/de/'],       // erste unterstützte nach Gewicht
  ['en;q=0.5, de;q=0.9', '/de/'],              // Gewicht zählt, nicht die Reihenfolge
  ['de;q=0, fr', '/en/'],                      // q=0 heißt „nicht gewünscht“ → nicht Deutsch
  ['', '/en/'],
] as const) {
  test(`/ with Accept-Language "${acceptLanguage}" → ${target}`, async ({ request }) => {
    const { status, location, vary } = await redirectOf(request, '/', acceptLanguage);
    expect(status).toBe(302);
    expect(location).toBe(target);
    expect(vary).toContain('Accept-Language');
  });
}

test.describe('selbst gewählte Sprache', () => {
  test('geht vor Browsersprache, auch bei alten Adressen', async ({ request }) => {
    const home = await redirectOf(request, '/', 'de', 'lang=es');
    expect(home).toMatchObject({ status: 302, location: '/es/' });
    expect(home.vary).toContain('Cookie');
    expect(await redirectOf(request, '/privacy/', 'de', 'andere=1; lang=pt')).toMatchObject({ status: 301, location: '/pt/privacy/' });
  });

  for (const cookie of ['lang=fr', 'lang=', 'lang=%E0%A4%A', 'lang=//evil.com', 'lang=constructor']) {
    test(`ungültiger Wert „${cookie}“ → Browsersprache`, async ({ request }) => {
      expect(await redirectOf(request, '/', 'de', cookie)).toMatchObject({ status: 302, location: '/de/' });
    });
  }

  test('bloßes Aufrufen speichert nichts, erst der Umschalter', async ({ page, context }) => {
    const path = () => new URL(page.url()).pathname;
    await context.setExtraHTTPHeaders({ 'Accept-Language': 'en' });
    await page.goto('/privacy/');               // 301, merkt sich der Browser
    expect(path()).toBe('/en/privacy/');
    await page.goto('/pt/');
    expect(await context.cookies()).toEqual([]);

    await page.locator('#lang-switcher-btn').click();
    await page.locator('#lang-dropdown a[lang="es"]').click();
    await expect(page).toHaveURL(/\/es\/$/);
    const cookies = await context.cookies();
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toMatchObject({ name: 'lang', value: 'es', path: '/', sameSite: 'Lax' });
    const days = (cookies[0].expires - Date.now() / 1000) / 86_400;
    expect(days).toBeGreaterThan(364);
    expect(days).toBeLessThanOrEqual(365.1);

    await page.goto('/');
    expect(path()).toBe('/es/');
    await page.goto('/privacy/');
    expect(path()).toBe('/es/privacy/');
  });
});

test('/ keeps the query string', async ({ request }) => {
  const { location } = await redirectOf(request, '/?utm_source=topgg', 'de');
  expect(location).toBe('/de/?utm_source=topgg');
});

for (const path of ['features', 'premium', 'changelog', 'privacy', 'terms', 'imprint', 'wiki']) {
  test(`old /${path}/ redirects permanently to the language version`, async ({ request }) => {
    expect(await redirectOf(request, `/${path}/`)).toMatchObject({ status: 301, location: `/en/${path}/` });
    expect(await redirectOf(request, `/${path}/`, 'de-DE,de;q=0.9')).toMatchObject({ status: 301, location: `/de/${path}/` });
  });
}

test('old wiki articles keep their path', async ({ request }) => {
  expect(await redirectOf(request, '/wiki/configuration/leveling/', 'de'))
    .toMatchObject({ status: 301, location: '/de/wiki/configuration/leveling/' });
});

test('old paths without trailing slash end up on the language version', async ({ request }) => {
  // Den Schrägstrich hängt Astro erst im Build per Weiterleitung an; der Dev-Server antwortet vorher mit 404
  const probe = await request.get('/de/privacy', { maxRedirects: 0 });
  test.skip(probe.status() === 404, 'only in the production build (npm run test:e2e:build)');
  const response = await request.get('/privacy', { headers: { 'Accept-Language': 'en' } });
  expect(response.status()).toBe(200);
  expect(new URL(response.url()).pathname).toBe('/en/privacy/');
});

test('old /docs/… pages go to the new wiki', async ({ request }) => {
  expect(await redirectOf(request, '/docs/shelves/', 'de')).toMatchObject({ status: 301, location: '/de/wiki/' });
  expect(await redirectOf(request, '/docs/books/commands/')).toMatchObject({ status: 301, location: '/en/wiki/' });
});

test('redirect targets exist', async ({ request }) => {
  for (const path of ['/', '/privacy/', '/docs/shelves/']) {
    for (const lang of ['de', 'en', 'es', 'pt']) {
      const response = await request.get(path, { headers: { 'Accept-Language': lang } });
      expect(response.status(), `${path} (${lang})`).toBe(200);
    }
  }
});

test('unknown paths without language stay 404', async ({ request }) => {
  for (const path of ['/user/nexus/', '/login/', '/gibt-es-nicht/']) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
  }
});

test('a dot in the path does not skip the language check', async ({ request }) => {
  // Nur Dateien (Endung im letzten Teil, kein „/“ am Ende) laufen ohne Sprachkürzel durch — keine Seiten wie /evil.com/
  for (const path of ['/evil.com/', '/foo.bar/wiki/', '/%2F%2Fevil.com/wiki/configuration/leveling/', '/de.x/']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(404);
    expect(response.headers()['location'], path).toBeUndefined();
  }
});

test('files and generated files are still served', async ({ request }) => {
  // stream-preview.jpg kommt auf der Website nicht vor, ist aber auf der top.gg-Seite von Nexus eingebunden
  for (const path of [
    '/robots.txt', '/sitemap.xml', '/search-index.json', '/favicon.svg', '/og-image.png', '/flags/de.svg', '/stream-preview.jpg',
  ]) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
  }
});
