import { expect, test } from '@playwright/test';

// Suchergebnisse kommen aus Directus (search-index.json). Titel und Beschreibung dürfen nur als Text erscheinen,
// Adressen nur auf diese Website zeigen — sonst ließe sich über einen Wiki-Titel Markup in die Seite schleusen.

const maliciousIndex = [
  {
    title: '<img src=x id="injected-img"><a id="injected-link" href="https://evil.example">Login</a>',
    description: '<b id="injected-bold">fett</b>',
    content: 'xss-probe',
    slug: '/de/wiki/guides/sicher/',
    type: 'Wiki',
    lang: 'de',
  },
  { title: 'xss-probe extern', description: '', slug: '//evil.example/', type: 'Wiki', lang: 'de' },
  { title: 'xss-probe script', description: '', slug: 'javascript:alert(1)', type: 'Wiki', lang: 'de' },
  // Browser entfernen Tab/CR/LF aus Adressen: daraus würde //evil.example
  { title: 'xss-probe tab', description: '', slug: '/\t/evil.example/', type: 'Wiki', lang: 'de' },
  { title: 'xss-probe newline', description: '', slug: '/\n/evil.example/', type: 'Wiki', lang: 'de' },
  { title: 'xss-probe backslash', description: '', slug: '/\\evil.example/', type: 'Wiki', lang: 'de' },
];

test('search results render CMS text as text and drop foreign links', async ({ page }) => {
  await page.route('**/search-index.json', (route) => route.fulfill({ json: maliciousIndex }));
  await page.goto('/de/');

  await page.locator('[data-command-palette-toggle]:visible').first().click();
  await page.locator('#search-input').fill('xss-probe');

  const results = page.locator('#search-results [role="option"]');
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText('<img src=x id="injected-img">');
  await expect(results.first().locator('a')).toHaveAttribute('href', '/de/wiki/guides/sicher/');

  await expect(page.locator('#injected-img, #injected-link, #injected-bold')).toHaveCount(0);
  await expect(page.locator('#search-results a[href*="evil.example"], #search-results a[href^="javascript:"]')).toHaveCount(0);
});
