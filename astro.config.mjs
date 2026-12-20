// @ts-check
import { defineConfig, envField, passthroughImageService } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';
import mdx from '@astrojs/mdx';

// https://astro.build/config
export default defineConfig({
  output: 'server',
  adapter: node({
    mode: 'standalone'
  }),

  site: 'https://trynexus.de',
  base: '/',
  trailingSlash: 'always',

  build: {
    // CSS immer als Datei unter /_astro/ statt als <style> ins HTML: dann reicht in der CSP `style-src 'self'` ohne
    // 'unsafe-inline' (nginx kennt keine Hashes), und der Browser cacht das CSS über alle Seiten hinweg
    inlineStylesheets: 'never'
  },

  // Keine Bildumrechnung zur Laufzeit: über /_image konnte jeder beliebige Formate und Qualitäten anfordern, eine einzige
  // AVIF-Anfrage kostete Sekunden CPU (DoS ohne Login). Bilder liegen fertig verkleinert in src/assets bzw. public/.
  // nginx liefert für /_image zusätzlich 404.
  image: {
    service: passthroughImageService()
  },

  // Strikte CSP für Scripts: Astro schickt sie bei SSR als HTTP-Header (Hashes für eventuelle Inline-Scripts).
  // Inline-Event-Handler (onclick=…) und eingeschleuste Scripts laufen damit nicht mehr.
  // Gilt zusätzlich zur CSP aus nginx (beide müssen erfüllt sein). Abschalten: csp-Block entfernen.
  // Lesetoken für Directus (src/lib/directus.ts). access: 'secret' → wird erst beim Start aus process.env gelesen und
  // nie ins Build geschrieben, auch wenn er beim Bauen gesetzt ist. Optional: ohne Token liest die Seite als Public.
  env: {
    schema: {
      DIRECTUS_TOKEN: envField.string({ context: 'server', access: 'secret', optional: true })
    }
  },

  security: {
    csp: {
      scriptDirective: {
        resources: ["'self'", 'https://matomo.trynexus.de']
      },
      styleDirective: {
        // Nur CSS-Dateien von hier: keine <style>-Blöcke und keine style="…"-Attribute im HTML (auch nicht aus
        // Directus, siehe src/lib/sanitize.ts). Gestaltung immer über Klassen.
        resources: ["'self'"]
      }
    }
  },

  vite: {
    build: {
      // Scripts immer als eigene Datei unter /_astro/ statt inline ins HTML – dann reicht in der
      // nginx-CSP `script-src 'self'` ohne 'unsafe-inline' (nginx kennt Astros Hashes nicht)
      assetsInlineLimit: 0
    },
    server: {
      allowedHosts: ['trynexus.de', 'www.trynexus.de']
    },
    preview: {
      allowedHosts: ['trynexus.de', 'www.trynexus.de']
    },
    plugins: [tailwindcss()]
  },

  // Kein Markdown im Projekt (Codeblöcke kommen fertig aus Directus). Shiki färbt per style="…", das die CSP blockiert:
  // abgeschaltet, sonst warnt der Build bei jedem Lauf. Wird Markdown mit Codeblöcken gebraucht: 'prism' (Klassen).
  markdown: {
    syntaxHighlight: false
  },

  // Es gibt keine .mdx-Dateien, die Integration muss trotzdem bleiben: ohne sie bündelt Vite @astrojs/internal-helpers
  // nicht in den Server, und node dist/server/entry.mjs bricht beim Start ab („does not provide an export named
  // 'matchOrigin'“, Stand Astro 7.4 / @astrojs/node 11.1). Erst entfernen, wenn Build und Start ohne sie klappen.
  integrations: [mdx()]
});
