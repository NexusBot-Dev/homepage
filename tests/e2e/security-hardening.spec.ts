import { expect, test } from '@playwright/test';

// Härtung aus dem Security-Review: keine Bildumrechnung zur Laufzeit (/_image), keine Versionsangabe im HTML,
// Matomo übersteht ein „_paq“ aus dem DOM (DOM-Clobbering).

test('pages load the logo as static file, not through /_image', async ({ page }) => {
  await page.goto('/de/');
  expect(await page.content()).not.toContain('/_image');

  const logo = page.locator('header img[alt="Nexus Logo"]');
  await expect(logo).toHaveAttribute('src', /\.webp$/);
  await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(64);
});

test('/_image does not transform images any more', async ({ request }) => {
  // Passthrough-Service: kommt das Originalbild unverändert zurück, hat der Server nichts umgerechnet.
  // (In Produktion liefert nginx für /_image ohnehin 404.)
  const original = await (await request.get('/og-image.png')).body();
  const response = await request.get('/_image/?href=%2Fog-image.png&f=avif&q=100');
  expect(Buffer.compare(await response.body(), original)).toBe(0);
});

test('no generator meta tag with the Astro version', async ({ page }) => {
  await page.goto('/de/');
  await expect(page.locator('meta[name="generator"]')).toHaveCount(0);
});

test('Matomo queue survives an element named _paq', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('https://matomo.trynexus.de/**', (route) => route.abort());
  // Wie <h2 id="_paq"> im Inhalt: window._paq ist dann ein Element statt eines Arrays
  await page.addInitScript(() => { (window as any)._paq = document.createElement('h2'); });

  await page.goto('/de/');
  await expect.poll(() => page.evaluate(() => Array.isArray((window as any)._paq) && (window as any)._paq.length)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
