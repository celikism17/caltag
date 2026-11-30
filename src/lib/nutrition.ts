import type { Activity, Food, Goal, Nutrients, Profile, Sex } from '../types';
import { t, type TKey } from '../i18n';

export const NUTRIENT_KEYS: (keyof Nutrients)[] = [
  'calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sat_fat', 'trans_fat',
  'mono_fat', 'poly_fat', 'sodium', 'cholesterol', 'potassium', 'calcium', 'iron',
];

/** Birim ve günlük referans değeri (dv). Etiket metni dile göre nutrientLabel() ile alınır. */
export const NUTRIENT_LABELS: Record<keyof Nutrients, { unit: string; dv?: number }> = {
  calories: { unit: 'kcal', dv: 2000 },
  fat: { unit: 'g', dv: 78 },
  sat_fat: { unit: 'g', dv: 20 },
  trans_fat: { unit: 'g' },
  poly_fat: { unit: 'g' },
  mono_fat: { unit: 'g' },
  cholesterol: { unit: 'mg', dv: 300 },
  sodium: { unit: 'mg', dv: 2300 },
  potassium: { unit: 'mg', dv: 4700 },
  carbs: { unit: 'g', dv: 275 },
  fiber: { unit: 'g', dv: 28 },
  sugar: { unit: 'g' },
  protein: { unit: 'g', dv: 50 },
  calcium: { unit: 'mg', dv: 1300 },
  iron: { unit: 'mg', dv: 18 },
};

export function nutrientLabel(k: keyof Nutrients): string {
  return t(('nut.' + k) as TKey);
}

export function emptyNutrients(): Nutrients {
  return { calories: 0, protein: 0, carbs: 0, fat: 0 };
}

/** 100 g değerlerini verilen gram miktarına ölçekler */
export function scaleNutrients(per100: Nutrients, grams: number): Nutrients {
  const f = grams / 100;
  const out: Nutrients = emptyNutrients();
  for (const k of NUTRIENT_KEYS) {
    const v = per100[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = round(v * f, 2);
  }
  return out;
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  const out: Nutrients = { ...a };
  for (const k of NUTRIENT_KEYS) {
    const bv = b[k];
    if (typeof bv === 'number') out[k] = round((out[k] ?? 0) + bv, 2);
  }
  return out;
}

export function sumNutrients(list: Nutrients[]): Nutrients {
  return list.reduce(addNutrients, emptyNutrients());
}

export function round(n: number, d = 0): number {
  const p = Math.pow(10, d);
  return Math.round(n * p) / p;
}

export function nutrientsForFood(food: Food, servingGrams: number, quantity: number): Nutrients {
  return scaleNutrients(food.per100, servingGrams * quantity);
}

export function ageFromBirthDate(birth: string, today = new Date()): number {
  const b = new Date(birth + 'T00:00:00');
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age--;
  return Math.max(0, age);
}

/** Mifflin-St Jeor bazal metabolizma hızı (kcal/gün) */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export const ACTIVITY_FACTORS: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_KEYS = Object.keys(ACTIVITY_FACTORS) as Activity[];
export const GOAL_KEYS: Goal[] = ['lose', 'maintain', 'gain'];

export function activityLabel(a: Activity): string {
  return t(('act.' + a) as TKey);
}
export function activityDesc(a: Activity): string {
  return t(('act.' + a + '.d') as TKey);
}
export function goalLabel(g: Goal): string {
  return t(('goal.' + g) as TKey);
}

/** 1 kg yağ ≈ 7700 kcal */
export const KCAL_PER_KG = 7700;

export function tdee(sex: Sex, weightKg: number, heightCm: number, age: number, activity: Activity): number {
  return bmr(sex, weightKg, heightCm, age) * ACTIVITY_FACTORS[activity];
}

/** Günlük kalori hedefi. Güvenlik için alt sınır kadın 1200, erkek 1500 kcal. */
export function recommendedCalories(p: Pick<Profile, 'sex' | 'birth_date' | 'height_cm' | 'activity' | 'goal' | 'weekly_rate_kg'>, currentWeightKg: number): number {
  const age = ageFromBirthDate(p.birth_date);
  const maintenance = tdee(p.sex, currentWeightKg, p.height_cm, age, p.activity);
  const dailyDelta = (Math.abs(p.weekly_rate_kg) * KCAL_PER_KG) / 7;
  let target = maintenance;
  if (p.goal === 'lose') target = maintenance - dailyDelta;
  if (p.goal === 'gain') target = maintenance + dailyDelta;
  const floor = p.sex === 'male' ? 1500 : 1200;
  return Math.round(Math.max(floor, target) / 10) * 10;
}

export function calorieGoal(profile: Profile, currentWeightKg: number): number {
  if (profile.custom_calorie_goal && profile.custom_calorie_goal > 0) return profile.custom_calorie_goal;
  return recommendedCalories(profile, currentWeightKg);
}

/** Makro hedefleri (gram): karbonhidrat & protein 4 kcal/g, yağ 9 kcal/g */
export function macroGoals(calories: number, pct: Profile['macro_pct']) {
  return {
    carbs: Math.round((calories * pct.carbs) / 100 / 4),
    protein: Math.round((calories * pct.protein) / 100 / 4),
    fat: Math.round((calories * pct.fat) / 100 / 9),
  };
}

export function bmi(weightKg: number, heightCm: number): number {
  const h = heightCm / 100;
  return h > 0 ? round(weightKg / (h * h), 1) : 0;
}

export function bmiCategory(v: number): string {
  if (v <= 0) return '-';
  if (v < 18.5) return t('bmi.under');
  if (v < 25) return t('bmi.normal');
  if (v < 30) return t('bmi.over');
  if (v < 35) return t('bmi.ob1');
  if (v < 40) return t('bmi.ob2');
  return t('bmi.ob3');
}

/** MET tabanlı egzersiz kalorisi: kcal = MET × kg × saat */
export function exerciseCalories(met: number, weightKg: number, minutes: number): number {
  return Math.round(met * weightKg * (minutes / 60));
}

/** Makro yüzdeleri (kaloriye göre) */
export function macroCaloriePct(n: Nutrients) {
  const c = n.carbs * 4, p = n.protein * 4, f = n.fat * 9;
  const total = c + p + f;
  if (total === 0) return { carbs: 0, protein: 0, fat: 0 };
  return { carbs: Math.round((c / total) * 100), protein: Math.round((p / total) * 100), fat: Math.round((f / total) * 100) };
}

/** Basit besin kalitesi notu (A-E) — lif ve proteini ödüllendirir, şeker/doymuş yağ/sodyumu cezalandırır */
export function foodGrade(per100: Nutrients): 'A' | 'B' | 'C' | 'D' | 'E' {
  let s = 0;
  s += Math.min(10, per100.calories / 80);
  s += Math.min(10, (per100.sugar ?? 0) / 4.5);
  s += Math.min(10, (per100.sat_fat ?? 0) / 1);
  s += Math.min(10, (per100.sodium ?? 0) / 90);
  s -= Math.min(5, (per100.fiber ?? 0) / 0.9);
  s -= Math.min(5, per100.protein / 1.6);
  if (s <= -1) return 'A';
  if (s <= 2) return 'B';
  if (s <= 5) return 'C';
  if (s <= 10) return 'D';
  return 'E';
}
