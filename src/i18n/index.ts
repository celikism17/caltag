import { de } from './de';
import { en, type Dict, type TKey } from './en';
import { es } from './es';
import { tr } from './tr';

export type Lang = 'en' | 'tr' | 'es' | 'de';
export type { TKey };

export const LANGS: { code: Lang; label: string; flag: string }[] = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'tr', label: 'Türkçe', flag: '🇹🇷' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
];

export const DEFAULT_LANG: Lang = 'en';

const DICTS: Record<Lang, Dict> = { en, tr, es, de };
const LOCALES: Record<Lang, string> = { en: 'en-US', tr: 'tr-TR', es: 'es-ES', de: 'de-DE' };

let current: Lang = DEFAULT_LANG;

export function isLang(v: unknown): v is Lang {
  return v === 'en' || v === 'tr' || v === 'es' || v === 'de';
}

export function setLang(l: Lang | undefined) {
  current = isLang(l) ? l : DEFAULT_LANG;
  if (typeof document !== 'undefined') document.documentElement.lang = current;
}

export function getLang(): Lang {
  return current;
}

export function locale(): string {
  return LOCALES[current];
}

/** Çeviri: {değişken} yer tutucularını doldurur. Eksik anahtarda İngilizceye düşer. */
export function t(key: TKey, vars?: Record<string, string | number>): string {
  let s = DICTS[current][key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

let unitCache: [TKey, string[]][] | null = null;
/** Every serving-unit phrase in every language, longest first (used to re-localize stored labels). */
export function unitLabelsAllLangs(): [TKey, string[]][] {
  if (!unitCache) {
    const keys = (Object.keys(en) as TKey[]).filter((k) => k.startsWith('unit.') && k !== 'unit.g100' && k !== 'unit.g1');
    unitCache = keys
      .map((k): [TKey, string[]] => [k, Array.from(new Set(Object.values(DICTS).map((d) => d[k])))])
      .sort((a, b) => Math.max(...b[1].map((x) => x.length)) - Math.max(...a[1].map((x) => x.length)));
  }
  return unitCache;
}

/** Belirli bir dilde çeviri (ör. dil seçicide) */
export function tIn(lang: Lang, key: TKey): string {
  return DICTS[lang][key] ?? en[key];
}
