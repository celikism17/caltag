import { useEffect, useMemo, useState } from 'react';
import type { ExerciseEntry, Food, FoodEntry, MealType, Nutrients, Reminder } from '../types';
import { BUILTIN_IDS, builtinFood } from '../data/foods';
import { activityName } from '../data/exercises';
import { setLang, t, unitLabelsAllLangs, type TKey } from '../i18n';
import { calorieGoal, emptyNutrients, macroGoals, sumNutrients } from './nutrition';
import { currentWeightKg, useStore, type AppState } from './store';
import { computeAccess, type AccessState } from './subscription';
import { todayISO } from './format';

/** Subscribes the component to language changes and returns the translator. */
export function useT() {
  const lang = useStore((s) => s.profile.language);
  setLang(lang);
  return t;
}

export function mealLabel(m: MealType): string {
  return t(('meal.' + m) as TKey);
}

/** Built-in foods are shown in the current language even if logged in another one. */
export function entryName(e: Pick<FoodEntry, 'food_id' | 'food_name'>): string {
  if (BUILTIN_IDS.has(e.food_id)) return builtinFood(e.food_id)?.name ?? e.food_name;
  return e.food_name;
}

/**
 * Re-localizes a stored serving label that starts with a known unit phrase in any language
 * (e.g. "1 serving (35 g)" → "1 Portion (35 g)"). Free-text labels are returned unchanged.
 */
export function localizeServingLabel(label: string): string {
  for (const [key, variants] of unitLabelsAllLangs()) {
    for (const v of variants) {
      if (label === v || label.startsWith(v + ' (')) return t(key) + label.slice(v.length);
    }
  }
  return label;
}

export function entryServing(e: Pick<FoodEntry, 'food_id' | 'serving_label' | 'serving_grams'>): string {
  if (BUILTIN_IDS.has(e.food_id)) {
    const s = builtinFood(e.food_id)?.servings.find((x) => x.grams === e.serving_grams);
    if (s) return s.label;
  }
  if (e.food_id === 'quick') return t('common.servingWord');
  return localizeServingLabel(e.serving_label);
}

export function exerciseName(e: Pick<ExerciseEntry, 'activity_id' | 'name'>): string {
  return activityName(e.activity_id) ?? e.name;
}

export function reminderLabel(r: Reminder): string {
  const key = ('rem.' + r.id) as TKey;
  const v = t(key);
  return v === key ? r.label : v;
}

export function useAccess(): AccessState {
  const cloud = useStore((s) => s.cloud);
  const localTrial = useStore((s) => s.localTrialStartedAt);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return useMemo(
    () => computeAccess(cloud?.trialStartedAt ?? localTrial, cloud?.subscription ?? null, now),
    [cloud, localTrial, now],
  );
}

export function useDayEntries(date: string): FoodEntry[] {
  const entries = useStore((s) => s.entries);
  return useMemo(
    () => Object.values(entries).filter((e) => e.date === date).sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [entries, date],
  );
}

export function dayTotals(s: AppState, date: string) {
  const foods = Object.values(s.entries).filter((e) => e.date === date);
  const food = foods.length ? sumNutrients(foods.map((e) => e.nutrients)) : emptyNutrients();
  const exercise = Object.values(s.exercises).filter((e) => e.date === date).reduce((a, e) => a + e.calories, 0);
  return { food, exercise, count: foods.length };
}

export function useGoals(date: string = todayISO()) {
  const profile = useStore((s) => s.profile);
  const weights = useStore((s) => s.weights);
  return useMemo(() => {
    const w = currentWeightKg({ weights, profile } as AppState, date);
    const calories = calorieGoal(profile, w);
    return { calories, macros: macroGoals(calories, profile.macro_pct), weightKg: w, water: profile.water_goal_ml };
  }, [profile, weights, date]);
}

/** Finds a food by id: built-in, custom, recipe, favorite or online cache. */
export function findFood(s: AppState, id: string): Food | undefined {
  if (id.startsWith('b-')) return builtinFood(id);
  if (s.customFoods[id]) return s.customFoods[id];
  if (id.startsWith('r-')) {
    const r = s.recipes[id.slice(2)];
    if (r) return recipeToFood(r);
  }
  if (s.favorites[id]) return s.favorites[id].food;
  if (s.foodCache[id]) return s.foodCache[id];
  return undefined;
}

export function recipeToFood(r: AppState['recipes'][string]): Food {
  const totalGrams = r.ingredients.reduce((a, i) => a + i.serving_grams * i.quantity, 0);
  const total: Nutrients = sumNutrients(
    r.ingredients.map((i) => {
      const f = (i.serving_grams * i.quantity) / 100;
      const n: Nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0 };
      for (const [k, v] of Object.entries(i.food.per100)) if (typeof v === 'number') (n as unknown as Record<string, number>)[k] = v * f;
      return n;
    }),
  );
  const per100: Nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  if (totalGrams > 0) {
    for (const [k, v] of Object.entries(total)) if (typeof v === 'number') (per100 as unknown as Record<string, number>)[k] = Math.round((v / totalGrams) * 100 * 100) / 100;
  }
  const servingGrams = r.servings > 0 ? Math.round((totalGrams / r.servings) * 10) / 10 : totalGrams;
  return {
    id: 'r-' + r.id,
    name: r.name,
    source: 'recipe',
    per100,
    servings: [
      { label: t('rc.srvOne'), grams: servingGrams || 100 },
      { label: t('rc.srvAll'), grams: totalGrams || 100 },
      { label: '100 g', grams: 100 },
    ],
  };
}

export function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
