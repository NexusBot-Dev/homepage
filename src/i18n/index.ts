import { de } from './de';
import { en } from './en';
import type { Dictionary } from './types';
import { type Lang, DEFAULT_LANG, isSupportedLang } from './config';

const dictionaries: Record<Lang, Dictionary> = { de, en };

export function useTranslations(lang: string | undefined): Dictionary {
  return isSupportedLang(lang) ? dictionaries[lang] : dictionaries[DEFAULT_LANG];
}

export * from './config';
export type { Dictionary };