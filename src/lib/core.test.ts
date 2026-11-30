import { describe, expect, it } from 'vitest';
import { builtinFoods } from '../data/foods';
import { activities } from '../data/exercises';
import { setLang } from '../i18n';

const BUILTIN_FOODS = builtinFoods();
const ACTIVITIES = activities();
import { addDays, cmToFtIn, ftInToCm, normalize, toISODate, weightIn, weightOut } from './format';
import {
  ageFromBirthDate, bmi, bmiCategory, bmr, exerciseCalories, foodGrade, macroCaloriePct, macroGoals,
  recommendedCalories, scaleNutrients, sumNutrients,
} from './nutrition';
import { mapOFFProduct } from './openfoodfacts';
import { computeAccess, trialEnd } from './subscription';

describe('beslenme hesapları', () => {
  it('Mifflin-St Jeor BMR doğru hesaplanır', () => {
    // 30 yaş, 80 kg, 180 cm erkek: 10*80 + 6.25*180 - 5*30 + 5 = 1780
    expect(bmr('male', 80, 180, 30)).toBe(1780);
    // 30 yaş, 60 kg, 165 cm kadın: 600 + 1031.25 - 150 - 161 = 1320.25
    expect(bmr('female', 60, 165, 30)).toBeCloseTo(1320.25);
  });

  it('kilo verme hedefinde açık oluşturur ve alt sınırı korur', () => {
    const base = { sex: 'male' as const, birth_date: '1996-01-01', height_cm: 180, activity: 'moderate' as const, weekly_rate_kg: 0.5 };
    const maintain = recommendedCalories({ ...base, goal: 'maintain' }, 80);
    const lose = recommendedCalories({ ...base, goal: 'lose' }, 80);
    const gain = recommendedCalories({ ...base, goal: 'gain' }, 80);
    expect(maintain - lose).toBeGreaterThanOrEqual(540);
    expect(maintain - lose).toBeLessThanOrEqual(560);
    expect(gain).toBeGreaterThan(maintain);
    const tiny = recommendedCalories({ sex: 'female', birth_date: '1950-01-01', height_cm: 150, activity: 'sedentary', goal: 'lose', weekly_rate_kg: 1 }, 45);
    expect(tiny).toBe(1200);
  });

  it('makro hedefleri kaloriyle tutarlı', () => {
    const m = macroGoals(2000, { carbs: 50, protein: 20, fat: 30 });
    expect(m).toEqual({ carbs: 250, protein: 100, fat: 67 });
    expect(m.carbs * 4 + m.protein * 4 + m.fat * 9).toBeGreaterThan(1990);
  });

  it('porsiyon ölçekleme ve toplama', () => {
    const egg = BUILTIN_FOODS.find((f) => f.id === 'b-yumurta-haslanmis')!;
    const n = scaleNutrients(egg.per100, 50);
    expect(n.calories).toBeCloseTo(77.5);
    expect(n.protein).toBeCloseTo(6.3);
    const s = sumNutrients([n, n]);
    expect(s.calories).toBeCloseTo(155);
    expect(s.fiber).toBe(0);
  });

  it('makro yüzdeleri 100 eder', () => {
    const p = macroCaloriePct({ calories: 0, carbs: 50, protein: 25, fat: 10 });
    expect(p.carbs + p.protein + p.fat).toBeGreaterThanOrEqual(99);
    expect(p.carbs + p.protein + p.fat).toBeLessThanOrEqual(101);
  });

  it('VKİ ve kategori', () => {
    expect(bmi(70, 175)).toBe(22.9);
    expect(bmiCategory(22.9)).toBe('Normal');
    expect(bmiCategory(31)).toBe('Obese (Class I)');
    setLang('tr');
    expect(bmiCategory(31)).toBe('Obez (Sınıf I)');
    setLang('en');
  });

  it('MET egzersiz kalorisi', () => {
    expect(exerciseCalories(8, 70, 30)).toBe(280);
  });

  it('yaş hesaplama doğum gününe duyarlı', () => {
    expect(ageFromBirthDate('2000-06-15', new Date(2026, 5, 14))).toBe(25);
    expect(ageFromBirthDate('2000-06-15', new Date(2026, 5, 15))).toBe(26);
  });

  it('besin notu sağlıklıyı sağlıksızdan ayırır', () => {
    const broccoli = BUILTIN_FOODS.find((f) => f.name === 'Broccoli')!;
    const chips = BUILTIN_FOODS.find((f) => f.name === 'Potato chips')!;
    expect(['A', 'B']).toContain(foodGrade(broccoli.per100));
    expect(['D', 'E']).toContain(foodGrade(chips.per100));
  });
});

describe('veri bütünlüğü', () => {
  it('yerleşik besinler benzersiz ve geçerli', () => {
    const ids = new Set(BUILTIN_FOODS.map((f) => f.id));
    expect(ids.size).toBe(BUILTIN_FOODS.length);
    expect(BUILTIN_FOODS.length).toBeGreaterThan(150);
    for (const f of BUILTIN_FOODS) {
      expect(f.servings.length).toBeGreaterThan(0);
      for (const s of f.servings) expect(s.grams).toBeGreaterThan(0);
      const { calories, protein, carbs, fat } = f.per100;
      expect(calories).toBeGreaterThanOrEqual(0);
      // Atwater kontrolü: makrolardan hesaplanan enerji beyan edilenle makul ölçüde uyuşmalı (alkol hariç)
      if (!['Beer', 'Red wine', 'Rakı (anise spirit)'].includes(f.name) && calories > 40) {
        const atwater = protein * 4 + carbs * 4 + fat * 9;
        expect(Math.abs(atwater - calories) / calories, f.name).toBeLessThan(0.2);
      }
    }
  });

  it('aktiviteler benzersiz', () => {
    expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(ACTIVITIES.length);
  });
});

describe('biçimlendirme', () => {
  it('tarih aritmetiği ay/yıl geçişlerinde doğru', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
  it('birim dönüşümleri', () => {
    expect(weightOut(100, { units: { weight: 'lb', energy: 'kcal', height: 'cm' } })).toBe(220.5);
    expect(weightIn(220.462, { units: { weight: 'lb', energy: 'kcal', height: 'cm' } })).toBeCloseTo(100, 1);
    expect(cmToFtIn(180)).toEqual({ ft: 5, inch: 11 });
    expect(ftInToCm(5, 11)).toBe(180);
  });
  it('Türkçe karakter normalleştirme', () => {
    expect(normalize('Çiğ Köfte')).toBe('cig kofte');
    expect(normalize('IŞIK')).toBe('isik');
  });
});

describe('abonelik / deneme süresi', () => {
  const start = '2026-01-01T00:00:00.000Z';
  it('deneme süresi 90 gün', () => {
    expect(trialEnd(start).toISOString()).toBe('2026-04-01T00:00:00.000Z');
  });
  it('deneme içinde erişim var', () => {
    const a = computeAccess(start, null, new Date('2026-03-31T12:00:00Z'));
    expect(a.hasAccess).toBe(true);
    expect(a.inTrial).toBe(true);
    expect(a.daysLeft).toBe(1);
  });
  it('deneme bitince abonelik yoksa erişim yok', () => {
    const a = computeAccess(start, null, new Date('2026-04-01T00:00:01Z'));
    expect(a.hasAccess).toBe(false);
    expect(a.daysLeft).toBe(0);
  });
  it('aktif abonelik erişim verir', () => {
    const a = computeAccess(start, { status: 'active', current_period_end: '2026-05-01T00:00:00Z' }, new Date('2026-04-15T00:00:00Z'));
    expect(a.hasAccess).toBe(true);
    expect(a.isPremium).toBe(true);
  });
  it('iptal edilen abonelik dönem sonuna kadar erişim verir, sonra kapanır', () => {
    const sub = { status: 'canceled' as const, current_period_end: '2026-05-01T00:00:00Z' };
    expect(computeAccess(start, sub, new Date('2026-04-20T00:00:00Z')).hasAccess).toBe(true);
    expect(computeAccess(start, sub, new Date('2026-05-02T00:00:00Z')).hasAccess).toBe(false);
  });
  it('ödenmemiş abonelik erişim vermez', () => {
    const a = computeAccess(start, { status: 'unpaid', current_period_end: '2026-05-01T00:00:00Z' }, new Date('2026-04-15T00:00:00Z'));
    expect(a.hasAccess).toBe(false);
  });
});

describe('Open Food Facts eşleme', () => {
  it('ürünü besine çevirir, kJ ve tuzdan dönüştürür', () => {
    const f = mapOFFProduct({
      code: '8690000000001', product_name: 'Test Bisküvi', brands: 'Marka A, Marka B',
      nutriments: { energy_100g: 2092, proteins_100g: 7, carbohydrates_100g: 70, fat_100g: 20, salt_100g: 1 },
      serving_quantity: 30, serving_size: '30 g',
    })!;
    expect(f.per100.calories).toBe(500);
    expect(f.per100.sodium).toBe(400);
    expect(f.brand).toBe('Marka A');
    expect(f.servings[0]).toEqual({ label: '1 serving (30 g)', grams: 30, unit: 'serving_off' });
  });
  it('enerji veya ad yoksa null döner', () => {
    expect(mapOFFProduct({ code: '1', product_name: 'X', nutriments: {} })).toBeNull();
    expect(mapOFFProduct({ code: '1', nutriments: { 'energy-kcal_100g': 100 } })).toBeNull();
  });
});
