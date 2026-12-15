import { expect, test } from '@playwright/test';
import { lastModified, lastModifiedIn, parseDate, wikiArticleJsonLd } from '../../src/lib/seo';

// Strukturierte Daten der Wiki-Artikel (src/lib/seo.ts). Die Artikel kommen aus Directus, das in den Tests nicht
// läuft — deshalb direkt an den Funktionen geprüft.

const base = {
  lang: 'de',
  title: 'Stream Alerts',
  description: 'Twitch, YouTube und Kick in Discord.',
  url: 'https://trynexus.de/de/wiki/dokumentation/stream-alerts/',
  category: { title: 'Dokumentation', slug: 'dokumentation' },
  wikiLabel: 'Wiki',
};

test('Wiki-Artikel: TechArticle mit Daten und Verweis auf Nexus', () => {
  const [article] = wikiArticleJsonLd({
    ...base,
    published: new Date('2026-11-01T10:00:00Z'),
    modified: new Date('2026-12-07T12:00:00Z'),
  });
  expect(article).toMatchObject({
    '@type': 'TechArticle',
    headline: 'Stream Alerts',
    description: base.description,
    url: base.url,
    inLanguage: 'de',
    datePublished: '2026-11-01T10:00:00.000Z',
    dateModified: '2026-12-07T12:00:00.000Z',
    publisher: { '@type': 'Organization', '@id': 'https://trynexus.de/#organization', name: 'Nexus', logo: 'https://trynexus.de/logo.png' },
    author: { '@type': 'Organization', name: 'Nexus' },
  });
});

test('Wiki-Artikel ohne Daten: keine leeren Datumsfelder', () => {
  const [article] = wikiArticleJsonLd(base);
  expect(article).not.toHaveProperty('datePublished');
  expect(article).not.toHaveProperty('dateModified');

  const [onlyModified] = wikiArticleJsonLd({ ...base, modified: new Date('2026-12-07T12:00:00Z') });
  expect(onlyModified.datePublished).toBe('2026-12-07T12:00:00.000Z');
  expect(onlyModified.dateModified).toBe('2026-12-07T12:00:00.000Z');
});

test('Breadcrumb: Wiki › Kategorie › Artikel', () => {
  const [, breadcrumb] = wikiArticleJsonLd({ ...base, lang: 'en', url: 'https://trynexus.de/en/wiki/dokumentation/stream-alerts/' });
  expect(breadcrumb['@type']).toBe('BreadcrumbList');
  expect(breadcrumb.itemListElement).toEqual([
    { '@type': 'ListItem', position: 1, name: 'Wiki', item: 'https://trynexus.de/en/wiki/' },
    { '@type': 'ListItem', position: 2, name: 'Dokumentation', item: 'https://trynexus.de/en/wiki/#dokumentation' },
    { '@type': 'ListItem', position: 3, name: 'Stream Alerts', item: 'https://trynexus.de/en/wiki/dokumentation/stream-alerts/' },
  ]);
});

test('Breadcrumb ohne Kategorie: nur Wiki › Artikel', () => {
  const [, breadcrumb] = wikiArticleJsonLd({ ...base, category: null });
  expect((breadcrumb.itemListElement as unknown[]).length).toBe(2);
});

test('Änderungsdatum aus Directus: date_updated vor date_created, ungültige Werte zählen nicht', () => {
  expect(lastModified({ date_updated: '2026-12-07T12:00:00Z', date_created: '2026-11-01T10:00:00Z' })?.toISOString())
    .toBe('2026-12-07T12:00:00.000Z');
  expect(lastModified({ date_updated: null, date_created: '2026-11-01T10:00:00Z' })?.toISOString())
    .toBe('2026-11-01T10:00:00.000Z');
  expect(lastModified({ date_updated: 'kaputt' })).toBeUndefined();
  expect(lastModified({})).toBeUndefined();
  expect(lastModified(null)).toBeUndefined();
  expect(parseDate('  ')).toBeUndefined();
});

test('Änderungsdatum je Sprache: Deutsch aus dem Eintrag, sonst aus der Übersetzung', () => {
  const article = {
    date_updated: '2026-12-15T19:30:09Z',
    translations: [
      { languages_code: 'en-US', date_updated: '2026-12-15T19:21:44Z' },
      { languages_code: { code: 'es-ES' }, date_updated: '2026-12-10T08:00:00Z' },
      { languages_code: 'pt-BR', date_updated: null },
    ],
  };
  expect(lastModifiedIn(article, 'de')?.toISOString()).toBe('2026-12-15T19:30:09.000Z');
  expect(lastModifiedIn(article, 'en')?.toISOString()).toBe('2026-12-15T19:21:44.000Z');
  expect(lastModifiedIn(article, 'es')?.toISOString()).toBe('2026-12-10T08:00:00.000Z');
  // Übersetzung ohne Datum (vor Einführung des Felds) oder ganz ohne Übersetzung: Datum des Eintrags
  expect(lastModifiedIn(article, 'pt')?.toISOString()).toBe('2026-12-15T19:30:09.000Z');
  expect(lastModifiedIn({ date_updated: '2026-12-01T00:00:00Z' }, 'en')?.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  expect(lastModifiedIn({ translations: [{ languages_code: 'en-US', date_updated: null }] }, 'en')).toBeUndefined();
  expect(lastModifiedIn(null, 'de')).toBeUndefined();
});

test('Änderungsdatum: gibt es eine deutsche Übersetzung, zählt sie — wie beim angezeigten Text', () => {
  const article = {
    date_updated: '2026-12-01T00:00:00Z',
    translations: [{ languages_code: 'de-DE', date_updated: '2026-12-12T00:00:00Z' }],
  };
  expect(lastModifiedIn(article, 'de')?.toISOString()).toBe('2026-12-12T00:00:00.000Z');
});
