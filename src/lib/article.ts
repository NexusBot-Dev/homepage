// Wiki-Artikel aus dem WYSIWYG beim Ausliefern lesbarer machen: Sprungmarken für Überschriften samt
// Inhaltsverzeichnis, Befehlstabellen als Karten auf dem Handy (CSS in global.css). Der Editor kann beides nicht.
//
// Eingabe ist immer bereinigtes HTML (src/lib/sanitize.ts): wohlgeformt, ohne Scripts. Deshalb reichen hier einfache
// Muster statt eines Parsers. Was nicht ins Muster passt, bleibt unverändert.

import { CONTENT_ID_PREFIX } from './sanitize';
import { toPlainText } from './text';

export type TocEntry = { id: string; text: string };

const escapeAttribute = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** „Rollen-Pings für Größere“ → rollen-pings-fur-grossere */
const slugify = (text: string) =>
  text.replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** H2 und H3 bekommen eine ID (mit dem Präfix für CMS-Inhalte), die H2 landen im Inhaltsverzeichnis. */
function addHeadingIds(html: string): { html: string; toc: TocEntry[] } {
  const toc: TocEntry[] = [];
  const used = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));

  const withIds = html.replace(/<h([23])\b([^>]*)>([\s\S]*?)<\/h\1>/g, (match, level: string, attributes: string, inner: string) => {
    const text = toPlainText(inner);
    if (!text) return match;
    let id = attributes.match(/\sid="([^"]+)"/)?.[1];
    if (!id) {
      const base = `${CONTENT_ID_PREFIX}${slugify(text) || 'abschnitt'}`;
      id = base;
      for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
      used.add(id);
      attributes += ` id="${id}"`;
    }
    if (level === '2') toc.push({ id, text });
    return `<h${level}${attributes}>${inner}</h${level}>`;
  });
  return { html: withIds, toc };
}

/**
 * Tabellen mit Kopfzeile: jede Zelle bekommt die Überschrift ihrer Spalte als data-label, die Tabelle data-cards.
 * Tabellen mit verbundenen Zellen oder unvollständigen Zeilen bleiben normale, seitlich scrollbare Tabellen.
 */
function labelTables(html: string): string {
  return html.replace(/<table\b([^>]*)>([\s\S]*?)<\/table>/g, (match, attributes: string, inner: string) => {
    if (/<table\b/.test(inner) || /(?:col|row)span="(?!1")/.test(inner)) return match;
    const rows = inner.match(/<tr\b[\s\S]*?<\/tr>/g) ?? [];
    const labels = [...(rows[0] ?? '').matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((cell) => toPlainText(cell[1]));
    const cellsOf = (row: string) => row.match(/<t[dh]\b/g)?.length ?? 0;
    if (labels.length < 2 || rows.length < 2 || rows.some((row) => cellsOf(row) !== labels.length)) return match;

    const labelled = inner.replace(/<tr\b[\s\S]*?<\/tr>/g, (row) => {
      let column = 0;
      return row.replace(/<(t[dh])\b/g, (_, tag: string) => {
        const label = labels[column++];
        return tag === 'td' ? `<td data-label="${escapeAttribute(label)}"` : `<${tag}`;
      });
    });
    return `<table data-cards${attributes}>${labelled}</table>`;
  });
}

export function enhanceArticle(html: unknown): { html: string; toc: TocEntry[] } {
  const { html: withIds, toc } = addHeadingIds(String(html ?? ''));
  return { html: labelTables(withIds), toc };
}
