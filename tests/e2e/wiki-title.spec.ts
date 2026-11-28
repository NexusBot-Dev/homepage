import { expect, test } from '@playwright/test';
import { localizeArticle, wikiPageTitle } from '../../src/lib/wiki';

// Titel von Wiki-Artikeln für Browser-Tab und Suchmaschinen (src/lib/wiki.ts). Directus-Feld seo_title ist optional:
// Seitenleiste und Überschrift behalten den kurzen Titel, nur <title>/og:title nehmen den SEO-Titel.

const article = {
  title: 'Stream Alerts',
  description: 'Deutsche Beschreibung',
  seo_title: 'Twitch-, YouTube- & Kick-Benachrichtigungen in Discord einrichten',
  translations: [
    { languages_code: { code: 'en-US' }, title: 'Stream Alerts', description: 'English description', seo_title: 'Set Up Twitch, YouTube & Kick Notifications in Discord' },
  ],
};

test('German page uses the German SEO title', () => {
  const de = localizeArticle(article, 'de')!;
  expect(de.title).toBe('Stream Alerts');   // kurz für Seitenleiste und Überschrift
  expect(wikiPageTitle(de)).toBe('Twitch-, YouTube- & Kick-Benachrichtigungen in Discord einrichten | Nexus Wiki');
});

test('English page uses the English SEO title and description', () => {
  const en = localizeArticle(article, 'en')!;
  expect(wikiPageTitle(en)).toBe('Set Up Twitch, YouTube & Kick Notifications in Discord | Nexus Wiki');
  expect(en.description).toBe('English description');
});

test('without SEO title: the normal title', () => {
  const plain = { ...article, seo_title: null, translations: [{ ...article.translations[0], seo_title: '' }] };
  expect(wikiPageTitle(localizeArticle(plain, 'de')!)).toBe('Stream Alerts | Nexus Wiki');
  expect(wikiPageTitle(localizeArticle(plain, 'en')!)).toBe('Stream Alerts | Nexus Wiki');
});

test('English page never falls back to the German SEO title', () => {
  const onlyGerman = { ...article, translations: [{ ...article.translations[0], title: 'Stream alerts', seo_title: null }] };
  expect(wikiPageTitle(localizeArticle(onlyGerman, 'en')!)).toBe('Stream alerts | Nexus Wiki');
});

test('whitespace-only SEO title counts as empty', () => {
  expect(wikiPageTitle({ title: 'Tickets', seo_title: '   ' })).toBe('Tickets | Nexus Wiki');
});

test('language codes as plain strings and as objects', () => {
  const stringCode = { ...article, translations: [{ ...article.translations[0], languages_code: 'en-US' }] };
  expect(localizeArticle(stringCode, 'en')!.seo_title).toBe(article.translations[0].seo_title);
  expect(localizeArticle(null, 'de')).toBeNull();
});
