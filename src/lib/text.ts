/** Reiner Text aus (bereinigtem) HTML: für Suche, Inhaltsverzeichnis und Tabellen-Beschriftungen. */
export const toPlainText = (html: string): string =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')   // zuletzt, sonst würde aus „&amp;lt;“ ein „<“
    .replace(/\s+/g, ' ')
    .trim();
