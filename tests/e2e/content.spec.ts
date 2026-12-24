import { expect, test } from '@playwright/test';
import { cached, clearCache } from '../../src/lib/cache';
import { readFileSync } from 'node:fs';
import { CMS_CLASSES, sanitizeHtml } from '../../src/lib/sanitize';
import { badgeStyle, parseBadges, releaseAnchor } from '../../src/lib/changelog';
import { localize } from '../../src/lib/translation';
import { parseServerCount, roundedServerCount } from '../../src/lib/server-count';

// Datenschicht ohne Directus: Bereinigung des WYSIWYG-HTML (src/lib/sanitize.ts), Cache (src/lib/cache.ts)
// und Übersetzungen (src/lib/translation.ts).

test.describe('sanitizeHtml', () => {
  test('keeps normal formatting', () => {
    const html = '<h2>Setup</h2><p class="text-center">Text mit <strong>fett</strong> und '
      + '<a href="https://discord.com/">Link</a></p><ul><li>Eins</li></ul><pre><code class="language-js">x</code></pre>';
    expect(sanitizeHtml(html)).toBe(html);
  });

  test('heading IDs get a prefix, anchors follow, name attributes are dropped (no DOM clobbering)', () => {
    expect(sanitizeHtml('<h2 id="setup">Setup</h2><a href="#setup">Zum Setup</a>'))
      .toBe('<h2 id="content-setup">Setup</h2><a href="#content-setup">Zum Setup</a>');
    expect(sanitizeHtml('<h2 id="_paq">x</h2>')).toBe('<h2 id="content-_paq">x</h2>');
    expect(sanitizeHtml('<h3 id="a b&quot;c">x</h3>')).toBe('<h3>x</h3>');
    expect(sanitizeHtml('<a name="_paq" href="#">x</a>')).toBe('<a href="#">x</a>');
  });

  test('images only from this website', () => {
    expect(sanitizeHtml('<img src="/dashboard.png" alt="a">')).toBe('<img src="/dashboard.png" alt="a" />');
    expect(sanitizeHtml('<img src="https://trynexus.de/welcome.png">')).toBe('<img src="https://trynexus.de/welcome.png" />');
    for (const src of [
      'https://tracker.example/pixel.gif',
      'http://trynexus.de/a.png',
      '//evil.example/a.png',
      '/\t/evil.example/a.png',
      'data:image/svg+xml;base64,PHN2Zz4=',
    ]) {
      expect(sanitizeHtml(`<p>a<img src="${src}">b</p>`), src).toBe('<p>ab</p>');
    }
    expect(sanitizeHtml('<img alt="ohne src">')).toBe('');
  });

  test('removes scripts, event handlers, forms and iframes', () => {
    const html = '<p onclick="alert(1)">Hallo</p><script>alert(1)</script><img src="x" onerror="alert(1)">'
      + '<form action="https://evil.example"><input name="password"></form><iframe src="https://evil.example"></iframe>';
    const clean = sanitizeHtml(html);
    expect(clean).toBe('<p>Hallo</p><img src="x" />');
    expect(clean).not.toMatch(/script|onclick|onerror|form|input|iframe/);
  });

  test('removes dangerous and protocol-relative links', () => {
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizeHtml('<a href="//evil.example/">x</a>')).toBe('<a>x</a>');
    expect(sanitizeHtml('<a href="/de/wiki/">x</a>')).toBe('<a href="/de/wiki/">x</a>');
  });

  test('drops classes and styles that could cover the page', () => {
    expect(sanitizeHtml('<div class="fixed inset-0 z-[100]" style="position:fixed">x</div>')).toBe('<div>x</div>');
  });

  // Die CSP erlaubt keine style-Attribute (style-src 'self'): Ausrichtung aus dem WYSIWYG wird zur Klasse
  test('text-align becomes a class, no style attribute survives', () => {
    expect(sanitizeHtml('<p style="text-align: center;">x</p>')).toBe('<p class="text-center">x</p>');
    expect(sanitizeHtml('<p style="text-align:justify">x</p>')).toBe('<p class="text-justify">x</p>');
    expect(sanitizeHtml('<th style="color:red; TEXT-ALIGN: Right">x</th>')).toBe('<th class="text-right">x</th>');
    expect(sanitizeHtml('<td class="p-2 fixed" style="text-align:left;position:fixed">x</td>')).toBe('<td class="p-2 text-left">x</td>');
    for (const style of ['color:red', 'text-align:start', 'text-align:center !important', 'background:url(x)']) {
      expect(sanitizeHtml(`<p style="${style}">x</p>`), style).toBe('<p>x</p>');
    }
    expect(sanitizeHtml('<h2 style="text-align:center">x</h2><div style="text-align:center">y</div>')).toBe('<h2>x</h2><div>y</div>');
  });

  test('wiki tables keep their Tailwind classes (permission column green / yellow / red)', () => {
    const html = '<table class="w-full text-left border-collapse font-sans text-sm"><tbody><tr>'
      + '<th class="p-4"><p>Command</p></th>'
      + '<td class="p-4 text-xs font-mono text-slate-300"><p>[category]</p></td>'
      + '<td class="p-4 text-xs font-mono text-emerald-400"><p>Manage Server</p></td>'
      + '<td class="p-4 text-xs font-mono text-amber-400"><p>Manage Messages</p></td>'
      + '<td class="p-4 text-xs font-mono text-red-400"><p>Administrator</p></td>'
      + '</tr></tbody></table>';
    expect(sanitizeHtml(html)).toBe(html);
  });

  test('only allowed classes survive, layout-breaking ones are dropped', () => {
    expect(sanitizeHtml('<td class="p-4 fixed inset-0 z-50 text-yellow-400 bg-[url(x)]">x</td>'))
      .toBe('<td class="p-4 text-yellow-400">x</td>');
    expect(sanitizeHtml('<code class="language-js text-xs evil">y</code>')).toBe('<code class="language-js text-xs">y</code>');
  });

  test('Tailwind always generates the allowed classes (same list in global.css)', () => {
    const css = readFileSync(new URL('../../src/styles/global.css', import.meta.url), 'utf8');
    const inline = css.match(/@source inline\("([^"]+)"\)/)?.[1] ?? '';
    expect(inline.split(/\s+/).sort()).toEqual([...CMS_CLASSES].sort());
  });

  test('links opening a new tab get rel="noopener noreferrer"', () => {
    expect(sanitizeHtml('<a href="https://discord.com/" target="_blank">x</a>'))
      .toBe('<a href="https://discord.com/" target="_blank" rel="noopener noreferrer">x</a>');
    expect(sanitizeHtml('<a href="https://discord.com/" target="_top">x</a>')).toBe('<a href="https://discord.com/">x</a>');
  });

  test('empty or non-text input', () => {
    expect(sanitizeHtml(null)).toBe('');
    expect(sanitizeHtml(undefined)).toBe('');
    expect(sanitizeHtml(42)).toBe('');
  });
});

test.describe('cached', () => {
  test.beforeEach(() => clearCache());

  test('fresh value comes from memory, concurrent calls share one request', async () => {
    let calls = 0;
    const load = async () => ++calls;
    const [a, b] = await Promise.all([cached('k', load), cached('k', load)]);
    expect([a, b, calls]).toEqual([1, 1, 1]);
    expect(await cached('k', load)).toBe(1);
    expect(calls).toBe(1);
  });

  test('expired value is served at once and refreshed in the background', async () => {
    let calls = 0;
    const load = async () => ++calls;
    expect(await cached('k', load, { ttl: 0 })).toBe(1);
    expect(await cached('k', load, { ttl: 0 })).toBe(1);   // alter Stand, Erneuerung läuft
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await cached('k', load, { ttl: 60_000 })).toBe(2);
  });

  test('keeps the old value when the refresh fails', async () => {
    const failing = async (): Promise<string> => { throw new Error('down'); };
    expect(await cached('k', async () => 'alt', { ttl: 0 })).toBe('alt');
    expect(await cached('k', failing, { ttl: 0 })).toBe('alt');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await cached('k', failing, { ttl: 0 })).toBe('alt');
  });

  test('without an old value: fails, and does not retry during the back-off', async () => {
    let calls = 0;
    const failing = async () => { calls++; throw new Error('down'); };
    await expect(cached('k', failing, { errorBackoff: 60_000 })).rejects.toThrow('down');
    await expect(cached('k', failing, { errorBackoff: 60_000 })).rejects.toThrow('down');
    expect(calls).toBe(1);
    expect(await cached('k', async () => 'wieder da', { errorBackoff: 0 })).toBe('wieder da');
  });

  test('keeps the old value and does not hammer a failing source', async () => {
    let calls = 0;
    const failing = async (): Promise<string> => { calls += 1; throw new Error('down'); };
    await cached('k', async () => 'alt', { ttl: 0 });
    for (let i = 0; i < 3; i += 1) {
      expect(await cached('k', failing, { ttl: 0, errorBackoff: 60_000 })).toBe('alt');
      await new Promise((resolve) => { setTimeout(resolve, 5); });
    }
    expect(calls).toBe(1);
  });
});

test.describe('localize', () => {
  const item = {
    slug: 'faq',
    title: 'Titel',
    content: '<p>Deutsch</p>',
    translations: [{ languages_code: { code: 'en-US' }, title: 'Title', content: '' }],
  };

  test('picks the translation and falls back to the main field when it is empty', () => {
    const en = localize(item, 'en', ['title', 'content']);
    expect(en.title).toBe('Title');
    expect(en.content).toBe('<p>Deutsch</p>');
    expect(en.slug).toBe('faq');
  });

  test('main fields for German, empty text for missing fields', () => {
    const de = localize(item, 'de', ['title', 'description']);
    expect(de.title).toBe('Titel');
    expect(de.description).toBe('');
  });
});

test('changelog releases have an anchor for links from the search', () => {
  expect(releaseAnchor('Version 1.8')).toBe('version-1-8');
  expect(releaseAnchor(' 2.0 – Beta! ')).toBe('2-0-beta');
  expect(releaseAnchor(null)).toBe('');
});

test.describe('changelog badges', () => {
  test('only text badges, whatever Directus delivers', () => {
    expect(parseBadges(['feature', 1, null, { a: 1 }, ' fix '])).toEqual(['feature', 'fix']);
    expect(parseBadges('["security", 2]')).toEqual(['security']);
    expect(parseBadges('feature, ,fix')).toEqual(['feature', 'fix']);
    expect(parseBadges(42)).toEqual([]);
  });

  test('unknown keys, including prototype names, render as neutral badge', () => {
    expect(badgeStyle('Feature').label).toBe('🚀 Feature');
    for (const key of ['constructor', '__proto__', 'toString']) {
      expect(badgeStyle(key)).toEqual({ label: key, class: 'bg-slate-800 text-slate-300 border-slate-700' });
    }
  });
});

test.describe('server count from Discord', () => {
  test('"more than …" is always true, small numbers stay hidden', () => {
    for (const [count, shown] of [
      [0, null], [100, null], [101, 100], [150, 100], [151, 150], [550, 500], [551, 550], [568, 550],
      [1_000, 950], [1_001, 1_000], [1_240, 1_200], [10_001, 10_000], [25_500, 25_000],
    ] as const) {
      expect(roundedServerCount(count), String(count)).toBe(shown);
      if (shown !== null) expect(count).toBeGreaterThan(shown);
    }
  });

  test('unexpected answers are errors, not numbers', () => {
    expect(parseServerCount({ directory_entry: { guild_count: 568 } })).toBe(568);
    for (const data of [null, {}, { directory_entry: null }, { directory_entry: { guild_count: '568' } }, { directory_entry: { guild_count: -1 } }]) {
      expect(() => parseServerCount(data), JSON.stringify(data)).toThrow();
    }
  });
});
