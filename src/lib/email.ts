// E-Mail-Adressen aus dem CMS nicht im Klartext ausliefern: Spam-Crawler lesen das HTML, führen aber kaum JavaScript aus.
// Server: protectEmails() ersetzt mailto-Links und Adressen im Text durch <span data-mail="…"> mit kodierter Adresse und
// lesbarem Ersatztext („info [at] example [dot] com“). Browser: revealEmails() (src/scripts/reveal-emails.ts) macht
// daraus wieder klickbare mailto-Links. Ohne JavaScript bleibt der Ersatztext lesbar (Impressum: Kontakt muss möglich sein).
//
// Läuft NACH sanitizeHtml(): die data-Attribute erzeugen wir selbst, der Sanitizer würde sie entfernen.

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/** Umgedreht und Base64: trivial für uns, aber kein Muster, nach dem Crawler suchen. */
export function encodeMail(value: string): string {
  return Buffer.from([...value].reverse().join(''), 'utf8').toString('base64');
}

/** Lesbarer Ersatz ohne @ und Punkte: „info [at] example [dot] com“. */
function fallback(address: string): string {
  return address.replace('@', ' [at] ').replace(/\./g, ' [dot] ');
}

const unescapeAttr = (value: string) =>
  value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function protectEmails(html: string): string {
  if (!html || !html.includes('@')) return html;

  // 1. <a href="mailto:…">Text</a> → <span data-mail="…" data-mail-link>Text</span> (Text wird in Schritt 2 behandelt)
  const withoutLinks = html.replace(
    /<a\b[^>]*?\bhref="mailto:([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
    (_, target: string, inner: string) => `<span data-mail="${encodeMail(unescapeAttr(target))}" data-mail-link>${inner}</span>`,
  );

  // 2. Adressen im Text (nur außerhalb von Tags, Attribute bleiben unberührt)
  return withoutLinks
    .split(/(<[^>]*>)/)
    .map((part) => part.startsWith('<')
      ? part
      : part.replace(EMAIL, (address) => `<span data-mail="${encodeMail(address)}">${fallback(address)}</span>`))
    .join('');
}
