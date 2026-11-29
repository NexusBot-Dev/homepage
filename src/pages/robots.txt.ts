import type { APIRoute } from 'astro';
import { SITE_URL } from '../config';

export const GET: APIRoute = () => {
  const sitemapURL = new URL('/sitemap.xml', SITE_URL);

  // Content-Signals (contentsignals.org): Suche und KI-Antworten mit Quelle ja, KI-Training nein
  return new Response(`User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Sitemap: ${sitemapURL.href}
`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
