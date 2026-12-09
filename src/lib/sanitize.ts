import sanitize from 'sanitize-html';

// HTML aus dem Directus-WYSIWYG wird mit set:html ausgegeben. Damit ein kompromittierter Editor-Zugang oder ein
// manipulierter Eintrag kein Script, Formular oder Overlay einschleusen kann, bleibt nur Textauszeichnung übrig.
// Die CSP ist die zweite Verteidigungslinie, nicht die einzige.
//
// Absichtlich nicht erlaubt: script/style/iframe/form/input, Event-Handler (on…), class (sonst ließe sich die Seite
// mit Tailwind-Klassen wie „fixed inset-0“ überdecken), javascript:/protokoll-relative Links.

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
    code: ['class'],
    td: ['colspan', 'rowspan', 'style'],
    th: ['colspan', 'rowspan', 'scope', 'style'],
    p: ['style'],
    ol: ['start', 'type'],
    time: ['datetime'],
    '*': ['lang', 'dir'],
  },
  // Nur Syntax-Hervorhebung (language-js usw.), keine beliebigen Klassen
  allowedClasses: { code: ['language-*'] },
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
