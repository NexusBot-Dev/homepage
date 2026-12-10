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

// Badges sauber in eine Liste aufteilen
export const parseBadges = (badgeField: any): string[] => {
  if (Array.isArray(badgeField)) return badgeField;
  if (typeof badgeField === 'string' && badgeField.trim().length > 0) {
    try {
      const parsed = JSON.parse(badgeField);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
    return badgeField.split(',').map((b) => b.trim());
  }
  return [];
};

export const badgeConfig: Record<string, { label: string; class: string }> = {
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
