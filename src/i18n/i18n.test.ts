import { afterEach, describe, expect, it } from 'vitest';
import { en } from './en';
import { tr } from './tr';
import { es } from './es';
import { de } from './de';
import { setLang, t, type Lang } from './index';
import { builtinFoods, FOOD_CATEGORY_KEYS, categoryLabel } from '../data/foods';
import { activities, ACTIVITY_CATEGORY_KEYS, activityCategoryLabel } from '../data/exercises';
import { MEALS } from '../types';

const DICTS = { en, tr, es, de } as const;
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

afterEach(() => setLang('en'));

describe('dictionaries', () => {
  for (const [lang, dict] of Object.entries(DICTS)) {
    it(`${lang}: has every key, none empty, same placeholders as English`, () => {
      expect(Object.keys(dict).sort()).toEqual(Object.keys(en).sort());
      for (const [k, v] of Object.entries(dict)) {
        expect(v.trim().length, `${lang}:${k} is empty`).toBeGreaterThan(0);
        expect(placeholders(v), `${lang}:${k} placeholders`).toBe(placeholders(en[k as keyof typeof en]));
      }
    });
  }

  it('non-English dictionaries are actually translated (mostly differ from English)', () => {
    for (const lang of ['tr', 'es', 'de'] as const) {
      const keys = Object.keys(en) as (keyof typeof en)[];
      const same = keys.filter((k) => DICTS[lang][k] === en[k]).length;
      expect(same / keys.length, lang).toBeLessThan(0.12);
    }
  });

  it('interpolates variables', () => {
    setLang('en');
    expect(t('diary.copied', { n: 3 })).toBe('3 entries copied');
    setLang('de');
    expect(t('diary.copied', { n: 3 })).toBe('3 Einträge kopiert');
  });

  it('defaults to English and rejects unknown languages', () => {
    setLang('xx' as Lang);
    expect(t('nav.diary')).toBe('Diary');
  });
});

describe('localized data', () => {
  for (const lang of ['en', 'tr', 'es', 'de'] as Lang[]) {
    it(`${lang}: every food, serving, category, meal and activity has a translation`, () => {
      setLang(lang);
      for (const f of builtinFoods()) {
        expect(f.name.length).toBeGreaterThan(0);
        for (const s of f.servings) expect(s.label.startsWith('unit.'), `${f.id} ${s.label}`).toBe(false);
      }
      for (const c of FOOD_CATEGORY_KEYS) expect(categoryLabel(c).startsWith('cat.'), c).toBe(false);
      for (const c of ACTIVITY_CATEGORY_KEYS) expect(activityCategoryLabel(c).startsWith('exc.'), c).toBe(false);
      for (const m of MEALS) expect(t(('meal.' + m.key) as keyof typeof en).startsWith('meal.')).toBe(false);
      expect(activities().every((a) => a.name.length > 0)).toBe(true);
    });
  }

  it('food names change with the language but ids stay stable', () => {
    setLang('en');
    const enEgg = builtinFoods().find((f) => f.id === 'b-yumurta-haslanmis')!;
    setLang('es');
    const esEgg = builtinFoods().find((f) => f.id === 'b-yumurta-haslanmis')!;
    expect(enEgg.name).toBe('Egg (boiled)');
    expect(esEgg.name).toBe('Huevo (cocido)');
    expect(esEgg.servings[0].label).toBe('1 grande');
  });

  it('has 6 meals including 3 snack slots', () => {
    expect(MEALS.map((m) => m.key)).toEqual(['breakfast', 'snack_am', 'lunch', 'snack', 'dinner', 'snack_pm']);
    expect(MEALS.filter((m) => m.isSnack)).toHaveLength(3);
  });
});

describe('stored serving labels', () => {
  it('re-localizes unit phrases from any language and leaves free text alone', async () => {
    const { localizeServingLabel } = await import('../lib/hooks');
    setLang('de');
    expect(localizeServingLabel('1 serving (35 g)')).toBe('1 Portion (35 g)');
    expect(localizeServingLabel('1 porsiyon')).toBe('1 Portion');
    setLang('tr');
    expect(localizeServingLabel('1 large')).toBe('1 adet (büyük)');
    expect(localizeServingLabel('Grandma’s jar')).toBe('Grandma’s jar');
    expect(localizeServingLabel('100 g')).toBe('100 g');
  });
});
