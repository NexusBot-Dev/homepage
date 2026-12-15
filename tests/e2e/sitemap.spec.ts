import { expect, test } from '@playwright/test';
import { newestReleaseDate, wikiSitemapEntries } from '../../src/lib/sitemap';

// Sitemap-Einträge aus Directus-Inhalten (src/lib/sitemap.ts). Directus läuft in den Tests nicht — deshalb direkt
// an den Funktionen geprüft.

const categories = [{ id: 1, slug: 'dokumentation' }, { id: 2, slug: ' guides ' }];
const text = { title: 'Titel', content: '<p>Text</p>' };

const iso = (entries: ReturnType<typeof wikiSitemapEntries>) =>
  Object.fromEntries(entries.map((entry) => [entry.path, entry.lastmod?.toISOString() ?? null]));

test('Wiki: jede übersetzte Sprache mit dem Datum ihres eigenen Texts', () => {
  const entries = wikiSitemapEntries(categories, [{
    slug: 'general',
    category: 1,
    date_updated: '2026-12-15T19:30:09Z',
    translations: [
      { languages_code: 'en-US', date_updated: '2026-12-15T19:21:44Z', ...text },
      { languages_code: 'es-ES', date_updated: '2026-12-10T08:00:00Z', ...text },
      { languages_code: 'pt-BR', date_updated: null, ...text },
    ],
  }]);
  expect(iso(entries)).toEqual({
    '/de/wiki/dokumentation/general/': '2026-12-15T19:30:09.000Z',
    '/en/wiki/dokumentation/general/': '2026-12-15T19:21:44.000Z',
    '/es/wiki/dokumentation/general/': '2026-12-10T08:00:00.000Z',
    '/pt/wiki/dokumentation/general/': '2026-12-15T19:30:09.000Z',
  });
});

test('Wiki: Sprachen ohne fertige Übersetzung und Artikel ohne Slug oder Kategorie fehlen', () => {
  const entries = wikiSitemapEntries(categories, [
    { slug: 'nur-deutsch', category: { id: 2 }, translations: [{ languages_code: 'en-US', title: 'Nur Titel', content: '<p></p>' }] },
    { slug: '', category: 1 },
    { slug: 'ohne-kategorie', category: 99 },
  ]);
  expect(iso(entries)).toEqual({ '/de/wiki/guides/nur-deutsch/': null });
});

test('Changelog: Datum des neuesten Releases, ungültige Daten zählen nicht', () => {
  expect(newestReleaseDate([
    { release_date: '2026-11-27' },
    { release_date: '2026-12-15' },
    { release_date: 'kaputt' },
    {},
  ])?.toISOString()).toBe('2026-12-15T00:00:00.000Z');
  expect(newestReleaseDate([])).toBeUndefined();
  expect(newestReleaseDate([{ release_date: null }])).toBeUndefined();
});
