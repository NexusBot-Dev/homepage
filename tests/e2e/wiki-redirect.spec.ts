import { expect, test } from '@playwright/test';
import { categoryIdOf, findWikiArticle } from '../../src/lib/wiki';

// Welcher Artikel zu /wiki/{kategorie}/{slug}/ gehört (src/lib/wiki.ts). Steht er in einer anderen Kategorie,
// leitet die Seite per 301 dorthin weiter — sonst wäre derselbe Artikel unter mehreren Adressen erreichbar.

const categories = [
  { id: 1, slug: 'dokumentation' },
  { id: 2, slug: 'configuration' },
  { id: 3, slug: 'guides' },
];
const articles = [
  { id: 10, slug: 'stream-alerts', category: 1 },                       // gleicher Slug in zwei Kategorien
  { id: 11, slug: 'stream-alerts', category: { id: 2 } },
  { id: 12, slug: 'kick-live-notifications-discord', category: [{ doc_categories_id: 3 }] },
  { id: 13, slug: 'ohne-kategorie', category: null },
  { id: 14, slug: ' mit-leerzeichen ', category: 3 },
];

test('article in the requested category: no redirect', () => {
  const found = findWikiArticle(categories, articles, 'configuration', 'stream-alerts')!;
  expect(found.article.id).toBe(11);
  expect(found.category.slug).toBe('configuration');
  expect(found.redirectCategory).toBeNull();
  expect(findWikiArticle(categories, articles, 'dokumentation', 'stream-alerts')!.article.id).toBe(10);
});

test('article in another category: redirect to the right one', () => {
  const found = findWikiArticle(categories, articles, 'configuration', 'kick-live-notifications-discord')!;
  expect(found.article.id).toBe(12);
  expect(found.redirectCategory).toBe('guides');
  expect(found.category.slug).toBe('guides');
});

test('unknown category in the address: redirect as well', () => {
  expect(findWikiArticle(categories, articles, 'gibt-es-nicht', 'kick-live-notifications-discord')!.redirectCategory)
    .toBe('guides');
});

test('same slug in several categories: the first one (Directus sort order)', () => {
  expect(findWikiArticle(categories, articles, 'guides', 'stream-alerts')!.redirectCategory).toBe('dokumentation');
});

test('unknown slug: nothing found (404)', () => {
  expect(findWikiArticle(categories, articles, 'guides', 'gibt-es-nicht')).toBeNull();
  expect(findWikiArticle(categories, [], 'guides', 'stream-alerts')).toBeNull();
});

test('article without a category is shown as before, without redirect', () => {
  const found = findWikiArticle(categories, articles, 'guides', 'ohne-kategorie')!;
  expect(found.article.id).toBe(13);
  expect(found.redirectCategory).toBeNull();
});

test('slugs with surrounding whitespace in Directus still match', () => {
  expect(findWikiArticle(categories, articles, 'guides', 'mit-leerzeichen')!.redirectCategory).toBeNull();
});

// Search Console: /en/wiki/configuration/Automod/ lief auf 404
test('upper case in the address: found and redirected to the lower-case address', () => {
  const articleCase = findWikiArticle(categories, articles, 'configuration', 'Stream-Alerts')!;
  expect(articleCase.article.id).toBe(11);
  expect(articleCase.redirectCategory).toBe('configuration');

  const categoryCase = findWikiArticle(categories, articles, 'Configuration', 'stream-alerts')!;
  expect(categoryCase.article.id).toBe(11);
  expect(categoryCase.redirectCategory).toBe('configuration');

  const both = findWikiArticle(categories, articles, 'GUIDES', 'Kick-Live-Notifications-Discord')!;
  expect(both.article.id).toBe(12);
  expect(both.redirectCategory).toBe('guides');
});

test('upper case in the address and the wrong category: redirect to the right one', () => {
  expect(findWikiArticle(categories, articles, 'Dokumentation', 'KICK-live-notifications-discord')!.redirectCategory)
    .toBe('guides');
});

test('category ids in every shape Directus returns', () => {
  expect(categoryIdOf(2)).toBe('2');
  expect(categoryIdOf({ id: 2 })).toBe('2');
  expect(categoryIdOf([{ doc_categories_id: 3 }])).toBe('3');
  expect(categoryIdOf([3])).toBe('3');
  expect(categoryIdOf(null)).toBeNull();
});
