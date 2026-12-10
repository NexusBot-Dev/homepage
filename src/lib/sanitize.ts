import sanitize from 'sanitize-html';

// HTML aus dem Directus-WYSIWYG wird mit set:html ausgegeben. Damit ein kompromittierter Editor-Zugang oder ein
// manipulierter Eintrag kein Script, Formular oder Overlay einschleusen kann, bleibt nur Textauszeichnung übrig.
// Die CSP ist die zweite Verteidigungslinie, nicht die einzige.
//
// Absichtlich nicht erlaubt: script/style/iframe/form/input, Event-Handler (on…), javascript:/protokoll-relative Links
// und beliebige Klassen (mit Tailwind-Klassen wie „fixed inset-0 z-50“ ließe sich sonst die ganze Seite überdecken).

/**
 * Tailwind-Klassen, die Inhalte aus Directus verwenden dürfen: nur Schrift, Farbe, Abstand und Tabellen-Layout.
 * Neue Klasse? Hier UND in src/styles/global.css (@source inline) eintragen — sonst erzeugt Tailwind kein CSS dafür,
 * wenn sie nirgends im Code steht. Ein Test prüft, dass beide Listen gleich sind.
 */
export const CMS_CLASSES = [
  // Tabellen
  'w-full', 'border-collapse', 'text-left', 'text-center', 'text-right',
  // Abstände in Zellen
  'p-2', 'p-3', 'p-4',
  // Schrift
  'font-sans', 'font-mono', 'font-semibold', 'font-bold', 'text-xs', 'text-sm',
  // Rechte-Spalte im Wiki: grün / gelb / rot
  'text-emerald-400', 'text-green-400', 'text-amber-400', 'text-yellow-400', 'text-red-400', 'text-rose-400',
  // Parameter, Nebentext
  'text-slate-200', 'text-slate-300', 'text-slate-400',
] as const;

const OPTIONS: sanitize.IOptions = {
  allowedTags: [
    ...sanitize.defaults.allowedTags,
    'img', 'details', 'summary',
  ],
  disallowedTagsMode: 'discard',
  allowedAttributes: {
    a: ['href', 'name', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    h1: ['id'], h2: ['id'], h3: ['id'], h4: ['id'], h5: ['id'], h6: ['id'],
    td: ['colspan', 'rowspan', 'style'],
    th: ['colspan', 'rowspan', 'scope', 'style'],
    p: ['style'],
    ol: ['start', 'type'],
    time: ['datetime'],
    '*': ['lang', 'dir'],
  },
  // Nur die Klassen aus CMS_CLASSES, bei code zusätzlich Syntax-Hervorhebung (language-js usw.)
  allowedClasses: { '*': [...CMS_CLASSES], code: ['language-*'] },
  allowedStyles: {
    '*': { 'text-align': [/^(left|right|center|justify)$/] },
  },
  allowedSchemes: ['https', 'http', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['https', 'data'] },
  allowProtocolRelative: false,
  transformTags: {
    // Neues Fenster nur mit noopener; andere Ziele (_top, _parent, Fensternamen) gibt es nicht
    a: (tagName, attribs) => {
      const { target, rel, ...rest } = attribs;
      return {
        tagName,
        attribs: target === '_blank' ? { ...rest, target, rel: 'noopener noreferrer' } : rest,
      };
    },
  },
};

export function sanitizeHtml(html: unknown): string {
  if (typeof html !== 'string' || !html) return '';
  return sanitize(html, OPTIONS);
}
