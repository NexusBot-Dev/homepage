import { defineMiddleware } from 'astro:middleware';
import { SUPPORTED_LANGS, isLegalPage, isSupportedLang, legalLang, type Lang } from './i18n/config';

const UNPREFIXED_PASSTHROUGH = ['404'];

// Seiten, die es früher ohne Sprachkürzel gab (/privacy/, /features/, …) — Google führt sie noch, teils weit oben.
// Dauerhaft auf die Sprachversion umleiten, statt 404 zu liefern.
const LEGACY_PAGES = ['features', 'premium', 'changelog', 'wiki', 'privacy', 'terms', 'imprint'];
// Das alte Wiki lag unter /docs/… — dessen Seiten gibt es nicht mehr, also aufs neue Wiki
const LEGACY_DOCS = 'docs';

// Ohne passende Browsersprache (auch Suchmaschinen, die keine senden): Englisch, wie hreflang x-default
const FALLBACK_LANG: Lang = 'en';

/** Bevorzugte unterstützte Sprache aus Accept-Language (z. B. "fr, de;q=0.8, en;q=0.5" → de). */
function preferredLang(header: string | null): Lang {
  if (!header) return FALLBACK_LANG;
  const ranked = header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const weight = q ? Number(q.slice(2)) : 1;
      return { lang: tag.trim().split('-')[0].toLowerCase(), weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((entry) => entry.weight > 0 && (SUPPORTED_LANGS as readonly string[]).includes(entry.lang))
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  return (ranked[0]?.lang as Lang | undefined) ?? FALLBACK_LANG;
}

/**
 * Abruf einer Datei (robots.txt, sitemap.xml, favicon.svg, flags/de.svg …): der letzte Teil hat eine Endung, und die
 * Adresse endet nicht auf „/“. Seiten enden bei uns immer auf „/“ (trailingSlash: 'always'). Ein Punkt weiter vorne
 * (/evil.com/, /foo.bar/wiki/) macht aus einer Seite keine Datei — die braucht weiter ein gültiges Sprachkürzel.
 */
function isFileRequest(pathname: string): boolean {
  if (pathname.endsWith('/')) return false;
  const last = pathname.slice(pathname.lastIndexOf('/') + 1);
  return last.includes('.');
}

/** Weiterleitung, die von der Browsersprache abhängt — Caches müssen das wissen (Vary). */
function languageRedirect(location: string, status: 301 | 302): Response {
  return new Response(null, { status, headers: { Location: location, Vary: 'Accept-Language' } });
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname, search } = context.url;

  // Startseite: nach Browsersprache. 302, weil das Ziel vom Besucher abhängt (so empfiehlt es Google).
  if (pathname === '/') {
    const lang = preferredLang(context.request.headers.get('accept-language'));
    return languageRedirect(`/${lang}/${search}`, 302);
  }

  if (isFileRequest(pathname) || pathname.startsWith('/_astro/') || pathname.startsWith('/_image')) {
    return next();
  }

  const segments = pathname.split('/').filter(Boolean);
  const first = segments[0];

  if (UNPREFIXED_PASSTHROUGH.includes(first)) {
    return next();
  }

  if (!isSupportedLang(first)) {
    if (LEGACY_PAGES.includes(first) || first === LEGACY_DOCS) {
      // Rechtstexte gleich in der Sprache, in der es sie gibt (sonst /es/imprint/ → /en/imprint/: zwei Sprünge)
      const preferred = preferredLang(context.request.headers.get('accept-language'));
      const lang = isLegalPage(first) ? legalLang(preferred) : preferred;
      const rest = first === LEGACY_DOCS ? 'wiki/' : `${segments.join('/')}/`;
      return languageRedirect(`/${lang}/${rest}${search}`, 301);
    }
    return context.rewrite('/404');
  }

  // Rechtstexte gibt es nur auf Deutsch und Englisch: /es/imprint/ → /en/imprint/ (dauerhaft, unabhängig vom Browser)
  if (segments.length === 2 && isLegalPage(segments[1]) && legalLang(first) !== first) {
    return new Response(null, { status: 301, headers: { Location: `/${legalLang(first)}/${segments[1]}/${search}` } });
  }

  context.locals.lang = first;
  return next();
});
