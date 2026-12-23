// Darstellung des Changelogs. Die Releases selbst kommen aus src/lib/content.ts (getReleases).

import { DEFAULT_LANG, isSupportedLang, LANG_META } from '../i18n/config';

// Anzahl Releases auf der Changelog-Hauptseite, ältere stehen nur im Archiv
export const CHANGELOG_PAGE_SIZE = 10;

const locale = (lang: string) => LANG_META[isSupportedLang(lang) ? lang : DEFAULT_LANG].locale;

export const formatDate = (dateStr: string, lang: string) =>
  new Date(dateStr).toLocaleDateString(locale(lang), {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

/** Sprungmarke eines Release: „Version 1.8“ → version-1-8 (Links aus der Suche, zum Teilen) */
export const releaseAnchor = (version: unknown): string =>
  String(version ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Releases nach Monat gruppieren, Reihenfolge der Eingabe bleibt erhalten
export const groupByMonth = (releases: any[], lang: string) => {
  const groups: { label: string; releases: any[] }[] = [];
  for (const item of releases) {
    const label = item.release_date
      ? new Date(item.release_date).toLocaleDateString(locale(lang), { month: 'long', year: 'numeric' })
      : '—';
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.releases.push(item);
    } else {
      groups.push({ label, releases: [item] });
    }
  }
  return groups;
};

// Nur nicht-leere Texte: eine Zahl oder ein Objekt im Feld darf die Seite nicht mit einem TypeError abstürzen lassen
const onlyText = (values: unknown[]): string[] =>
  values.filter((value): value is string => typeof value === 'string').map((value) => value.trim()).filter(Boolean);

// Badges sauber in eine Liste aufteilen (Directus liefert je nach Feldtyp Liste, JSON-Text oder Komma-Liste)
export const parseBadges = (badgeField: unknown): string[] => {
  if (Array.isArray(badgeField)) return onlyText(badgeField);
  if (typeof badgeField === 'string' && badgeField.trim().length > 0) {
    try {
      const parsed: unknown = JSON.parse(badgeField);
      if (Array.isArray(parsed)) return onlyText(parsed);
    } catch {}
    return onlyText(badgeField.split(','));
  }
  return [];
};

type BadgeStyle = { label: string; class: string };

export const badgeConfig: Record<string, BadgeStyle> = {
  feature: {
    label: "🚀 Feature",
    class: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
  },
  fix: {
    label: "🛠️ Bugfix",
    class: "bg-amber-500/10 text-amber-400 border-amber-500/30"
  },
  security: {
    label: "🛡️ Security",
    class: "bg-rose-500/10 text-rose-400 border-rose-500/30"
  },
  major: {
    label: "🌟 Major",
    class: "bg-purple-500/10 text-purple-400 border-purple-500/30"
  }
};

/** Darstellung eines Badges; unbekannte (auch „constructor“, „__proto__“ …) als neutrales Badge mit eigenem Text. */
export function badgeStyle(key: string): BadgeStyle {
  const known = key.toLowerCase();
  return Object.hasOwn(badgeConfig, known)
    ? badgeConfig[known]
    : { label: key, class: 'bg-slate-800 text-slate-300 border-slate-700' };
}
