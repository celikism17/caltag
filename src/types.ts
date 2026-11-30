import type { Lang } from './i18n';

/** Ana öğünler + 3 ara öğün. 'snack' eski kayıtlarla uyum için ikindi ara öğünüdür. */
export type MealType = 'breakfast' | 'snack_am' | 'lunch' | 'snack' | 'dinner' | 'snack_pm';

export const MEALS: { key: MealType; icon: string; isSnack: boolean }[] = [
  { key: 'breakfast', icon: '🌅', isSnack: false },
  { key: 'snack_am', icon: '🍏', isSnack: true },
  { key: 'lunch', icon: '☀️', isSnack: false },
  { key: 'snack', icon: '🍪', isSnack: true },
  { key: 'dinner', icon: '🌙', isSnack: false },
  { key: 'snack_pm', icon: '🥛', isSnack: true },
];

export function isMealType(v: unknown): v is MealType {
  return MEALS.some((m) => m.key === v);
}

/** Besin değerleri. Enerji kcal, makrolar gram, sodyum/kolesterol/potasyum/kalsiyum/demir mg. */
export interface Nutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  sugar?: number;
  sat_fat?: number;
  trans_fat?: number;
  mono_fat?: number;
  poly_fat?: number;
  sodium?: number;
  cholesterol?: number;
  potassium?: number;
  calcium?: number;
  iron?: number;
}

export interface Serving {
  label: string;
  /** Yerleşik besinlerde çeviri için birim anahtarı */
  unit?: string;
  /** Bu porsiyonun gram (veya ml) karşılığı */
  grams: number;
}

export type FoodSource = 'builtin' | 'off' | 'custom' | 'recipe';

export interface Food {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  category?: string;
  /** 100 g (veya 100 ml) için besin değerleri */
  per100: Nutrients;
  servings: Serving[];
  source: FoodSource;
  updated_at?: string;
}

export interface FoodEntry {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealType;
  food_id: string;
  food_name: string;
  brand?: string;
  serving_label: string;
  serving_grams: number;
  quantity: number;
  /** Bu kaydın toplam besin değeri (porsiyon × miktar) */
  nutrients: Nutrients;
  created_at: string;
  updated_at: string;
}

export interface ExerciseEntry {
  id: string;
  date: string;
  activity_id: string;
  name: string;
  minutes: number;
  calories: number;
  created_at: string;
  updated_at: string;
}

export interface WeightEntry {
  id: string; // tarih ile aynı (günde bir kayıt)
  date: string;
  weight_kg: number;
  note?: string;
  updated_at: string;
}

export interface WaterEntry {
  id: string; // tarih
  date: string;
  ml: number;
  updated_at: string;
}

export interface JournalEntry {
  id: string;
  date: string;
  text: string;
  mood?: string;
  created_at: string;
  updated_at: string;
}

export interface RecipeIngredient {
  food: Food;
  serving_label: string;
  serving_grams: number;
  quantity: number;
}

export interface Recipe {
  id: string;
  name: string;
  servings: number;
  ingredients: RecipeIngredient[];
  instructions?: string;
  prep_minutes?: number;
  created_at: string;
  updated_at: string;
}

export interface SavedMealItem {
  food_id: string;
  food_name: string;
  brand?: string;
  serving_label: string;
  serving_grams: number;
  quantity: number;
  nutrients: Nutrients;
}

export interface SavedMeal {
  id: string;
  name: string;
  items: SavedMealItem[];
  created_at: string;
  updated_at: string;
}

export interface Fast {
  id: string;
  start: string; // ISO
  end?: string; // ISO
  target_hours: number;
  updated_at: string;
}

export type Sex = 'male' | 'female';
export type Goal = 'lose' | 'maintain' | 'gain';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export interface Reminder {
  id: string;
  label: string;
  time: string; // HH:MM
  enabled: boolean;
}

export interface Profile {
  name: string;
  sex: Sex;
  birth_date: string;
  height_cm: number;
  start_weight_kg: number;
  goal_weight_kg: number;
  activity: Activity;
  goal: Goal;
  /** haftalık hedeflenen değişim (kg). Kilo vermede pozitif sayı girilir. */
  weekly_rate_kg: number;
  /** null ise otomatik hesaplanır */
  custom_calorie_goal: number | null;
  macro_pct: { carbs: number; protein: number; fat: number };
  water_goal_ml: number;
  /** Su takibinde bir bardağın hacmi (ml) */
  glass_ml: number;
  /** Arayüz dili */
  language: Lang;
  units: { weight: 'kg' | 'lb'; energy: 'kcal' | 'kJ'; height: 'cm' | 'ft' };
  /** Exercise kalorilerini kalan hesaba ekle */
  add_exercise_calories: boolean;
  reminders: Reminder[];
  onboarded: boolean;
  theme: 'system' | 'light' | 'dark';
  updated_at: string;
}

export interface CommunityPost {
  id: string;
  user_id: string;
  author: string;
  text: string;
  created_at: string;
}

/** Senkronize edilen koleksiyonlar */
export type CollectionName =
  | 'entries'
  | 'exercises'
  | 'weights'
  | 'water'
  | 'journal'
  | 'recipes'
  | 'savedMeals'
  | 'customFoods'
  | 'fasts'
  | 'favorites';

export interface Favorite {
  id: string; // food id
  food: Food;
  updated_at: string;
}
