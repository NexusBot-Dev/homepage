import { expect, test } from '@playwright/test';
import { enhanceArticle } from '../../src/lib/article';
import { toPlainText } from '../../src/lib/text';

// Aufbereitung der Wiki-Artikel (src/lib/article.ts). Directus läuft in den Tests nicht, deshalb direkt an der Funktion.

test.describe('Überschriften und Inhaltsverzeichnis', () => {
  test('H2 und H3 bekommen eine ID mit Präfix, nur H2 stehen im Verzeichnis', () => {
    const { html, toc } = enhanceArticle('<h2>Rollen-Pings für Größere</h2><p>Text</p><h3 class="p-2">Über das <strong>Dashboard</strong></h3>');
    expect(html).toBe('<h2 id="content-rollen-pings-fur-grossere">Rollen-Pings für Größere</h2><p>Text</p>'
      + '<h3 class="p-2" id="content-uber-das-dashboard">Über das <strong>Dashboard</strong></h3>');
    expect(toc).toEqual([{ id: 'content-rollen-pings-fur-grossere', text: 'Rollen-Pings für Größere' }]);
  });

  test('gleiche Überschriften bleiben eindeutig, vorhandene IDs bestehen', () => {
    const { toc } = enhanceArticle('<h2 id="content-limits">Limits</h2><h2>Limits</h2><h2>Limits</h2><h2>🎉</h2>');
    expect(toc.map((entry) => entry.id)).toEqual(['content-limits', 'content-limits-2', 'content-limits-3', 'content-abschnitt']);
  });

  test('Sonderzeichen stehen als Text im Verzeichnis, leere Überschriften fehlen', () => {
    const { toc } = enhanceArticle('<h2>Schließen &amp; Löschen</h2><h2></h2><h2>&lt;b&gt;</h2>');
    expect(toc.map((entry) => entry.text)).toEqual(['Schließen & Löschen', '<b>']);
  });

  test('leerer Artikel', () => {
    for (const empty of ['', null, undefined]) expect(enhanceArticle(empty)).toEqual({ html: '', toc: [] });
  });
});

test.describe('Tabellen', () => {
  const head = '<tr><th colspan="1"><p>Befehl</p></th><th><p>Rechte &amp; "Rollen"</p></th></tr>';

  test('Zellen bekommen den Namen ihrer Spalte', () => {
    const { html } = enhanceArticle(`<table class="w-full"><tbody>${head}<tr><td class="p-4"><p>/rank</p></td><td><p>keine</p></td></tr></tbody></table>`);
    expect(html).toBe(`<table data-cards class="w-full"><tbody>${head}`
      + '<tr><td data-label="Befehl" class="p-4"><p>/rank</p></td><td data-label="Rechte &amp; &quot;Rollen&quot;"><p>keine</p></td></tr></tbody></table>');
  });

  test('ohne Kopfzeile, mit verbundenen Zellen oder Lücken bleibt die Tabelle, wie sie ist', () => {
    for (const rows of [
      '<tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr>',
      `${head}<tr><td colspan="2">über beide Spalten</td></tr>`,
      `${head}<tr><td>nur eine Zelle</td></tr>`,
      head,
    ]) {
      const table = `<table><tbody>${rows}</tbody></table>`;
      expect(enhanceArticle(table).html, rows).toBe(table);
    }
  });
});

test('Text aus HTML: Entitäten werden genau einmal aufgelöst', () => {
  expect(toPlainText('<p>A&nbsp;&amp; B</p><p>&amp;lt;c&gt;</p>')).toBe('A & B &lt;c>');
});
