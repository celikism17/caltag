import { useSyncExternalStore } from 'react';
import type {
  CollectionName, ExerciseEntry, Fast, Favorite, Food, FoodEntry, JournalEntry, Profile, Recipe,
  SavedMeal, WaterEntry, WeightEntry,
} from '../types';
import { nowISO, todayISO, uid } from './format';
import type { SubStatus } from './subscription';
import { supabase } from './supabase';
import { DEFAULT_LANG, isLang, setLang } from '../i18n';

export interface CollectionsState {
  entries: Record<string, FoodEntry>;
  exercises: Record<string, ExerciseEntry>;
  weights: Record<string, WeightEntry>;
  water: Record<string, WaterEntry>;
  journal: Record<string, JournalEntry>;
  recipes: Record<string, Recipe>;
  savedMeals: Record<string, SavedMeal>;
  customFoods: Record<string, Food>;
  fasts: Record<string, Fast>;
  favorites: Record<string, Favorite>;
}

export interface CloudState {
  userId: string;
  email: string;
  trialStartedAt: string;
  subscription: { status: SubStatus; current_period_end: string | null } | null;
}

export interface AppState extends CollectionsState {
  profile: Profile;
  /** Yerel mod için deneme başlangıcı (bulut modunda sunucudaki değer kullanılır) */
  localTrialStartedAt: string;
  /** Çevrimiçi aramadan/barkoddan gelen ürünlerin önbelleği */
  foodCache: Record<string, Food>;
  /** Silinen kayıtlar (senkronizasyon için): "koleksiyon:id" -> zaman */
  tombstones: Record<string, string>;
  cloud: CloudState | null;
  syncing: boolean;
  lastSyncAt: string | null;
}

const STORAGE_KEY = 'caltag:v1';
const QUEUE_KEY = 'caltag:sync-queue:v1';

export const COLLECTIONS: CollectionName[] = [
  'entries', 'exercises', 'weights', 'water', 'journal', 'recipes', 'savedMeals', 'customFoods', 'fasts', 'favorites',
];

export function defaultProfile(): Profile {
  return {
    name: '',
    sex: 'female',
    birth_date: '1990-01-01',
    height_cm: 165,
    start_weight_kg: 70,
    goal_weight_kg: 65,
    activity: 'light',
    goal: 'lose',
    weekly_rate_kg: 0.5,
    custom_calorie_goal: null,
    macro_pct: { carbs: 50, protein: 20, fat: 30 },
    water_goal_ml: 2500,
    glass_ml: 250,
    language: DEFAULT_LANG,
    units: { weight: 'kg', energy: 'kcal', height: 'cm' },
    add_exercise_calories: true,
    reminders: [
      { id: 'r-breakfast', label: 'Log your breakfast', time: '09:00', enabled: false },
      { id: 'r-lunch', label: 'Log your lunch', time: '13:00', enabled: false },
      { id: 'r-snack', label: 'Log your snack', time: '16:00', enabled: false },
      { id: 'r-dinner', label: 'Log your dinner', time: '19:30', enabled: false },
      { id: 'r-weight', label: 'Weigh yourself', time: '08:00', enabled: false },
      { id: 'r-water', label: 'Don’t forget to drink water', time: '15:00', enabled: false },
    ],
    onboarded: false,
    theme: 'system',
    updated_at: nowISO(),
  };
}

/** Eski sürümlerden gelen veya eksik alanlı profilleri tamamlar */
export function normalizeProfile(p: Partial<Profile> | undefined | null): Profile {
  const base = defaultProfile();
  const merged: Profile = { ...base, ...(p ?? {}), units: { ...base.units, ...(p?.units ?? {}) } };
  if (!isLang(merged.language)) merged.language = DEFAULT_LANG;
  if (!(merged.glass_ml > 0)) merged.glass_ml = 250;
  // Yeni eklenen varsayılan hatırlatıcıları mevcut listeye kat
  const ids = new Set(merged.reminders.map((r) => r.id));
  merged.reminders = [...merged.reminders, ...base.reminders.filter((r) => !ids.has(r.id))];
  return merged;
}

function emptyCollections(): CollectionsState {
  return {
    entries: {}, exercises: {}, weights: {}, water: {}, journal: {}, recipes: {}, savedMeals: {},
    customFoods: {}, fasts: {}, favorites: {},
  };
}

function initialState(): AppState {
  return {
    ...emptyCollections(),
    profile: defaultProfile(),
    localTrialStartedAt: nowISO(),
    foodCache: {},
    tombstones: {},
    cloud: null,
    syncing: false,
    lastSyncAt: null,
  };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = initialState();
    return {
      ...base,
      ...parsed,
      profile: normalizeProfile(parsed.profile),
      cloud: null, // oturum her açılışta Supabase'den tazelenir
      syncing: false,
    };
  } catch {
    return initialState();
  }
}

let state: AppState = typeof localStorage !== 'undefined' ? load() : initialState();
setLang(state.profile.language);
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const { cloud: _c, syncing: _s, ...rest } = state;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rest));
    } catch {
      /* depolama dolu veya erişilemiyor */
    }
  }, 150);
}

export function getState(): AppState {
  return state;
}

export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  if (p.profile) setLang(state.profile.language);
  persist();
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}

/* ------------------------------------------------------------------ */
/* Senkronizasyon kuyruğu                                              */
/* ------------------------------------------------------------------ */

interface QueueItem {
  collection: CollectionName | 'profile';
  id: string;
  data: unknown | null;
  deleted: boolean;
  updated_at: string;
}

function readQueue(): QueueItem[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]') as QueueItem[];
  } catch {
    return [];
  }
}

function writeQueue(q: QueueItem[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {
    /* yoksay */
  }
}

function enqueue(item: QueueItem) {
  if (!supabase) return;
  const q = readQueue().filter((x) => !(x.collection === item.collection && x.id === item.id));
  q.push(item);
  writeQueue(q);
  void flushQueue();
}

let flushing = false;
export async function flushQueue(): Promise<void> {
  if (!supabase || !state.cloud || flushing) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const q = readQueue();
  if (q.length === 0) return;
  flushing = true;
  try {
    const rows = q.map((i) => ({
      user_id: state.cloud!.userId,
      collection: i.collection,
      id: i.id,
      data: i.data,
      deleted: i.deleted,
      updated_at: i.updated_at,
    }));
    const { error } = await supabase.from('user_records').upsert(rows, { onConflict: 'user_id,collection,id' });
    if (!error) {
      // Gönderim sırasında eklenenleri koru
      const sent = new Set(q.map((i) => `${i.collection}:${i.id}:${i.updated_at}`));
      writeQueue(readQueue().filter((i) => !sent.has(`${i.collection}:${i.id}:${i.updated_at}`)));
      setState({ lastSyncAt: nowISO() });
    } else {
      console.warn('[Caltag] Sync error', error.message);
    }
  } finally {
    flushing = false;
  }
}

/** Buluttaki tüm kayıtları çeker ve yerel verilerle birleştirir (en yeni kazanır). */
export async function pullAndMerge(): Promise<void> {
  if (!supabase || !state.cloud) return;
  setState({ syncing: true });
  try {
    const all: { collection: string; id: string; data: unknown; deleted: boolean; updated_at: string }[] = [];
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from('user_records')
        .select('collection,id,data,deleted,updated_at')
        .eq('user_id', state.cloud.userId)
        .range(from, from + pageSize - 1);
      if (error) throw error;
      all.push(...(data ?? []));
      if (!data || data.length < pageSize) break;
    }

    const next: AppState = { ...state };
    const localNewer: QueueItem[] = [];
    const seen = new Set<string>();

    for (const row of all) {
      const key = `${row.collection}:${row.id}`;
      seen.add(key);
      if (row.collection === 'profile') {
        const remote = row.data as Profile | null;
        if (remote && (!next.profile.onboarded || remote.updated_at > next.profile.updated_at)) {
          next.profile = normalizeProfile(remote);
        } else if (next.profile.onboarded && remote && next.profile.updated_at > remote.updated_at) {
          localNewer.push({ collection: 'profile', id: 'me', data: next.profile, deleted: false, updated_at: next.profile.updated_at });
        }
        continue;
      }
      const col = row.collection as CollectionName;
      if (!COLLECTIONS.includes(col)) continue;
      const map = { ...(next[col] as Record<string, { updated_at: string }>) };
      const local = map[row.id];
      const tomb = next.tombstones[key];
      const localTime = local?.updated_at ?? tomb ?? '';
      if (row.updated_at >= localTime) {
        if (row.deleted) delete map[row.id];
        else map[row.id] = row.data as { updated_at: string };
      } else if (local) {
        localNewer.push({ collection: col, id: row.id, data: local, deleted: false, updated_at: local.updated_at });
      } else if (tomb) {
        localNewer.push({ collection: col, id: row.id, data: null, deleted: true, updated_at: tomb });
      }
      (next as unknown as Record<string, unknown>)[col] = map;
    }

    // Sadece yerelde olan kayıtları da gönder (ör. giriş yapmadan önce girilen veriler)
    for (const col of COLLECTIONS) {
      for (const [id, item] of Object.entries(next[col] as Record<string, { updated_at: string }>)) {
        if (!seen.has(`${col}:${id}`)) localNewer.push({ collection: col, id, data: item, deleted: false, updated_at: item.updated_at });
      }
    }
    if (!seen.has('profile:me') && next.profile.onboarded) {
      localNewer.push({ collection: 'profile', id: 'me', data: next.profile, deleted: false, updated_at: next.profile.updated_at });
    }

    setState({ ...next, syncing: false, lastSyncAt: nowISO() });
    if (localNewer.length) {
      const q = readQueue();
      writeQueue([...q, ...localNewer]);
      await flushQueue();
    }
  } catch (e) {
    console.warn('[Caltag] Pull error', e);
    setState({ syncing: false });
  }
}

/* ------------------------------------------------------------------ */
/* Mutasyonlar                                                         */
/* ------------------------------------------------------------------ */

type ItemOf<C extends CollectionName> = AppState[C] extends Record<string, infer T> ? T : never;

export function put<C extends CollectionName>(collection: C, item: ItemOf<C>) {
  const withTime = { ...(item as object), updated_at: nowISO() } as ItemOf<C> & { id: string; updated_at: string };
  setState((s) => {
    const tomb = { ...s.tombstones };
    delete tomb[`${collection}:${withTime.id}`];
    return { [collection]: { ...(s[collection] as object), [withTime.id]: withTime }, tombstones: tomb } as Partial<AppState>;
  });
  enqueue({ collection, id: withTime.id, data: withTime, deleted: false, updated_at: withTime.updated_at });
  return withTime;
}

export function remove(collection: CollectionName, id: string) {
  const t = nowISO();
  setState((s) => {
    const map = { ...(s[collection] as Record<string, unknown>) };
    delete map[id];
    return { [collection]: map, tombstones: { ...s.tombstones, [`${collection}:${id}`]: t } } as Partial<AppState>;
  });
  enqueue({ collection, id, data: null, deleted: true, updated_at: t });
}

export function updateProfile(patch: Partial<Profile>) {
  const profile = { ...state.profile, ...patch, updated_at: nowISO() };
  setState({ profile });
  enqueue({ collection: 'profile', id: 'me', data: profile, deleted: false, updated_at: profile.updated_at });
}

export function cacheFood(food: Food) {
  if (food.source === 'builtin') return;
  setState((s) => ({ foodCache: { ...s.foodCache, [food.id]: food } }));
}

export function addFoodEntry(e: Omit<FoodEntry, 'id' | 'created_at' | 'updated_at'>) {
  const t = nowISO();
  return put('entries', { ...e, id: uid(), created_at: t, updated_at: t });
}

export function setWeight(date: string, weight_kg: number, note?: string) {
  put('weights', { id: date, date, weight_kg: Math.round(weight_kg * 100) / 100, note, updated_at: nowISO() });
}

export function addWater(date: string, deltaMl: number) {
  const cur = state.water[date]?.ml ?? 0;
  put('water', { id: date, date, ml: Math.max(0, cur + deltaMl), updated_at: nowISO() });
}

export function toggleFavorite(food: Food) {
  if (state.favorites[food.id]) remove('favorites', food.id);
  else put('favorites', { id: food.id, food, updated_at: nowISO() });
}

/** Bir günün öğününü başka bir güne kopyalar */
export function copyMeal(fromDate: string, fromMeal: FoodEntry['meal'], toDate: string, toMeal: FoodEntry['meal']) {
  const items = Object.values(state.entries).filter((e) => e.date === fromDate && e.meal === fromMeal);
  for (const it of items) {
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = it;
    addFoodEntry({ ...rest, date: toDate, meal: toMeal });
  }
  return items.length;
}

/** Son kullanılan / ağırlık. Mevcut en son kilo, yoksa başlangıç kilosu. */
export function currentWeightKg(s: AppState = state, onOrBefore: string = todayISO()): number {
  const ws = Object.values(s.weights).filter((w) => w.date <= onOrBefore).sort((a, b) => (a.date < b.date ? 1 : -1));
  return ws[0]?.weight_kg ?? s.profile.start_weight_kg;
}

export function resetAllLocalData() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(QUEUE_KEY);
  } catch {
    /* yoksay */
  }
  const cloud = state.cloud;
  // Dil ve tema tercihi silme işleminden sonra da korunur
  const { language, theme } = state.profile;
  state = { ...initialState(), cloud };
  state.profile = { ...state.profile, language, theme };
  listeners.forEach((l) => l());
}

/** Bulut tarafındaki tüm kullanıcı kayıtlarını siler (hesap verisi sıfırlama) */
export async function deleteCloudData(): Promise<void> {
  if (!supabase || !state.cloud) return;
  await supabase.from('user_records').delete().eq('user_id', state.cloud.userId);
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flushQueue());
}
