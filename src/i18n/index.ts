import { de } from './de';
import { en } from './en';
import { es } from './es';
import { pt } from './pt';
import type { Dictionary } from './types';
import { type Lang, DEFAULT_LANG, isSupportedLang } from './config';

const dictionaries: Record<Lang, Dictionary> = { de, en, es, pt };

export function useTranslations(lang: string | undefined): Dictionary {
  return isSupportedLang(lang) ? dictionaries[lang] : dictionaries[DEFAULT_LANG];
}

export * from './config';
export type { Dictionary };