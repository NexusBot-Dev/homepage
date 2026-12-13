import sanitize from 'sanitize-html';
import { SITE_URL } from '../config';

// HTML aus dem Directus-WYSIWYG wird mit set:html ausgegeben. Damit ein kompromittierter Editor-Zugang oder ein
// manipulierter Eintrag kein Script, Formular oder Overlay einschleusen kann, bleibt nur Textauszeichnung übrig.
// Die CSP ist die zweite Verteidigungslinie, nicht die einzige.
//
// Absichtlich nicht erlaubt: script/style/iframe/form/input, Event-Handler (on…), javascript:/protokoll-relative Links
// und beliebige Klassen (mit Tailwind-Klassen wie „fixed inset-0 z-50“ ließe sich sonst die ganze Seite überdecken).
// Bilder nur von dieser Website (fremde Hosts wären Tracking-Pixel an Matomo vorbei), name-Attribute gar nicht und
// Überschriften-IDs nur mit Präfix (sonst überschreibt <h2 id="_paq"> globale Variablen: DOM-Clobbering).

const SITE_ORIGIN = new URL(SITE_URL).origin;

/** Präfix für IDs aus dem CMS: kann nie mit IDs oder globalen Variablen der Seite selbst zusammenfallen. */
export const CONTENT_ID_PREFIX = 'content-';

/** ID aus dem CMS mit Präfix; nur Buchstaben, Ziffern, „-“ und „_“, sonst keine ID. */
function contentId(value: string | undefined): string | undefined {
  const id = String(value ?? '').trim();
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return undefined;
  return id.startsWith(CONTENT_ID_PREFIX) ? id : `${CONTENT_ID_PREFIX}${id}`;
}

/**
 * Bild von dieser Website? Wird wie im Browser aufgelöst: „/\t/evil.example“ o. Ä. gilt dort als fremder Host
 * und muss es hier auch. Neue Bildquelle: hier zulassen UND img-src der nginx-CSP erweitern.
 */
function isOwnImage(src: string | undefined): boolean {
  if (!src) return false;
  try {
    return new URL(src, `${SITE_ORIGIN}/`).origin === SITE_ORIGIN;
  } catch {
    return false;
  }
}

const withContentId: sanitize.Transformer = (tagName, attribs) => {
  const { id, ...rest } = attribs;
  const safeId = contentId(id);
  return { tagName, attribs: safeId ? { ...rest, id: safeId } : rest };
};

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
    a: ['href', 'title', 'target', 'rel'],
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
  allowedSchemesByTag: { img: ['https'] },
  allowProtocolRelative: false,
  transformTags: {
    // Neues Fenster nur mit noopener; andere Ziele (_top, _parent, Fensternamen) gibt es nicht.
    // Sprungmarken (#setup) zeigen auf die Überschrift mit Präfix (#content-setup).
    a: (tagName, attribs) => {
      const { target, rel, ...result } = attribs;
      const anchor = result.href?.startsWith('#') ? contentId(result.href.slice(1)) : undefined;
      if (anchor) result.href = `#${anchor}`;
      if (target === '_blank') Object.assign(result, { target, rel: 'noopener noreferrer' });
      return { tagName, attribs: result };
    },
    h1: withContentId, h2: withContentId, h3: withContentId, h4: withContentId, h5: withContentId, h6: withContentId,
  },
  // Bilder fremder Hosts (und ohne src) ganz entfernen
  exclusiveFilter: (frame) => frame.tag === 'img' && !isOwnImage(frame.attribs.src),
};

export function sanitizeHtml(html: unknown): string {
  if (typeof html !== 'string' || !html) return '';
  return sanitize(html, OPTIONS);
}
