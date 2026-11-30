import { getLang, t, type Lang, type TKey } from '../i18n';

/** Exercise activities with MET values (averages from the Compendium of Physical Activities). */
export interface Activity {
  id: string;
  name: string;
  met: number;
  category: string;
}

type Row = [string, [string, string, string, string], number, string];

const ROWS: Row[] = [
  ['walk-slow', ['Walking (slow, 3 km/h)', 'Yürüyüş (yavaş, 3 km/s)', 'Caminar (lento, 3 km/h)', 'Gehen (langsam, 3 km/h)'], 2.8, 'walkrun'],
  ['walk-moderate', ['Walking (moderate, 5 km/h)', 'Yürüyüş (orta, 5 km/s)', 'Caminar (moderado, 5 km/h)', 'Gehen (mittel, 5 km/h)'], 3.5, 'walkrun'],
  ['walk-brisk', ['Walking (brisk, 6.5 km/h)', 'Yürüyüş (tempolu, 6,5 km/s)', 'Caminar (rápido, 6,5 km/h)', 'Gehen (zügig, 6,5 km/h)'], 5.0, 'walkrun'],
  ['hiking', ['Hiking', 'Doğa yürüyüşü', 'Senderismo', 'Wandern'], 6.0, 'walkrun'],
  ['stairs', ['Stair climbing', 'Merdiven çıkma', 'Subir escaleras', 'Treppensteigen'], 8.8, 'walkrun'],
  ['jog', ['Jogging (8 km/h)', 'Hafif koşu (8 km/s)', 'Trotar (8 km/h)', 'Joggen (8 km/h)'], 8.3, 'walkrun'],
  ['run-10', ['Running (10 km/h)', 'Koşu (10 km/s)', 'Correr (10 km/h)', 'Laufen (10 km/h)'], 9.8, 'walkrun'],
  ['run-12', ['Running (12 km/h)', 'Koşu (12 km/s)', 'Correr (12 km/h)', 'Laufen (12 km/h)'], 11.8, 'walkrun'],
  ['treadmill', ['Treadmill (moderate)', 'Koşu bandı (orta)', 'Cinta de correr (moderado)', 'Laufband (mittel)'], 7.0, 'walkrun'],
  ['cycle-leisure', ['Cycling (leisurely, <16 km/h)', 'Bisiklet (rahat, <16 km/s)', 'Ciclismo (paseo, <16 km/h)', 'Radfahren (gemütlich, <16 km/h)'], 4.0, 'cycling'],
  ['cycle-moderate', ['Cycling (moderate, 19–22 km/h)', 'Bisiklet (orta, 19-22 km/s)', 'Ciclismo (moderado, 19–22 km/h)', 'Radfahren (mittel, 19–22 km/h)'], 8.0, 'cycling'],
  ['cycle-fast', ['Cycling (fast, >25 km/h)', 'Bisiklet (hızlı, >25 km/s)', 'Ciclismo (rápido, >25 km/h)', 'Radfahren (schnell, >25 km/h)'], 10.0, 'cycling'],
  ['spin', ['Spinning / stationary bike (vigorous)', 'Spinning / Sabit bisiklet (yoğun)', 'Spinning / bicicleta estática (intenso)', 'Spinning / Heimtrainer (intensiv)'], 8.5, 'cycling'],
  ['swim-leisure', ['Swimming (leisurely)', 'Yüzme (rahat)', 'Natación (tranquila)', 'Schwimmen (gemütlich)'], 6.0, 'water'],
  ['swim-laps', ['Swimming laps (moderate)', 'Yüzme (kulaç, orta tempo)', 'Natación de largos (moderado)', 'Bahnenschwimmen (mittel)'], 8.3, 'water'],
  ['aqua', ['Water aerobics', 'Su aerobiği', 'Aquaeróbic', 'Wassergymnastik'], 5.5, 'water'],
  ['weights-light', ['Weight training (light)', 'Ağırlık antrenmanı (hafif)', 'Pesas (ligero)', 'Krafttraining (leicht)'], 3.5, 'fitness'],
  ['weights-vigorous', ['Weight training (vigorous)', 'Ağırlık antrenmanı (yoğun)', 'Pesas (intenso)', 'Krafttraining (intensiv)'], 6.0, 'fitness'],
  ['hiit', ['HIIT / circuit training', 'HIIT / Circuit', 'HIIT / circuito', 'HIIT / Zirkeltraining'], 8.0, 'fitness'],
  ['crossfit', ['CrossFit', 'CrossFit', 'CrossFit', 'CrossFit'], 8.0, 'fitness'],
  ['elliptical', ['Elliptical trainer', 'Eliptik bisiklet', 'Elíptica', 'Crosstrainer'], 5.0, 'fitness'],
  ['rowing', ['Rowing machine (moderate)', 'Kürek makinesi (orta)', 'Remo en máquina (moderado)', 'Rudergerät (mittel)'], 7.0, 'fitness'],
  ['calisthenics', ['Calisthenics (push-ups, sit-ups…)', 'Kalistenik (şınav, mekik vb.)', 'Calistenia (flexiones, abdominales…)', 'Calisthenics (Liegestütze, Sit-ups …)'], 3.8, 'fitness'],
  ['jump-rope', ['Jumping rope', 'İp atlama', 'Saltar a la comba', 'Seilspringen'], 11.0, 'fitness'],
  ['aerobics', ['Aerobics', 'Aerobik', 'Aeróbic', 'Aerobic'], 7.3, 'fitness'],
  ['zumba', ['Zumba / dance fitness', 'Zumba / Dans fitness', 'Zumba / baile fitness', 'Zumba / Dance-Fitness'], 6.5, 'fitness'],
  ['pilates', ['Pilates', 'Pilates', 'Pilates', 'Pilates'], 3.0, 'flex'],
  ['yoga', ['Yoga (Hatha)', 'Yoga (Hatha)', 'Yoga (Hatha)', 'Yoga (Hatha)'], 2.5, 'flex'],
  ['yoga-power', ['Yoga (Power/Vinyasa)', 'Yoga (Power/Vinyasa)', 'Yoga (Power/Vinyasa)', 'Yoga (Power/Vinyasa)'], 4.0, 'flex'],
  ['stretching', ['Stretching', 'Esneme', 'Estiramientos', 'Dehnen'], 2.3, 'flex'],
  ['football', ['Soccer', 'Futbol', 'Fútbol', 'Fußball'], 7.0, 'team'],
  ['basketball', ['Basketball', 'Basketbol', 'Baloncesto', 'Basketball'], 6.5, 'team'],
  ['volleyball', ['Volleyball', 'Voleybol', 'Voleibol', 'Volleyball'], 4.0, 'team'],
  ['tennis', ['Tennis (singles)', 'Tenis (tekler)', 'Tenis (individual)', 'Tennis (Einzel)'], 8.0, 'racket'],
  ['table-tennis', ['Table tennis', 'Masa tenisi', 'Tenis de mesa', 'Tischtennis'], 4.0, 'racket'],
  ['badminton', ['Badminton', 'Badminton', 'Bádminton', 'Badminton'], 5.5, 'racket'],
  ['boxing', ['Boxing (punching bag)', 'Boks (torba)', 'Boxeo (saco)', 'Boxen (Sandsack)'], 5.5, 'combat'],
  ['martial-arts', ['Martial arts', 'Dövüş sanatları', 'Artes marciales', 'Kampfkunst'], 10.3, 'combat'],
  ['dancing', ['Dancing (social)', 'Dans (sosyal)', 'Baile (social)', 'Tanzen (Gesellschaftstanz)'], 4.5, 'daily'],
  ['housework', ['Housework / cleaning', 'Ev temizliği', 'Limpieza del hogar', 'Hausputz'], 3.3, 'daily'],
  ['gardening', ['Gardening', 'Bahçe işleri', 'Jardinería', 'Gartenarbeit'], 3.8, 'daily'],
  ['playing-kids', ['Playing with kids (active)', 'Çocuklarla oyun (aktif)', 'Jugar con niños (activo)', 'Mit Kindern spielen (aktiv)'], 5.8, 'daily'],
  ['shopping', ['Shopping (walking)', 'Alışveriş (yürüyerek)', 'Ir de compras (caminando)', 'Einkaufen (zu Fuß)'], 2.3, 'daily'],
  ['ski', ['Downhill skiing', 'Kayak (alp disiplini)', 'Esquí alpino', 'Ski alpin'], 6.0, 'winter'],
  ['skating', ['Ice skating', 'Buz pateni', 'Patinaje sobre hielo', 'Eislaufen'], 7.0, 'winter'],
  ['climbing', ['Climbing', 'Tırmanış', 'Escalada', 'Klettern'], 8.0, 'other'],
];

const LANG_INDEX: Record<Lang, number> = { en: 0, tr: 1, es: 2, de: 3 };

export function activities(): Activity[] {
  const i = LANG_INDEX[getLang()];
  return ROWS.map(([id, names, met, category]) => ({ id, name: names[i], met, category }));
}

/** Localized name for a stored exercise entry; null for custom activities. */
export function activityName(id: string): string | null {
  const r = ROWS.find((x) => x[0] === id);
  return r ? r[1][LANG_INDEX[getLang()]] : null;
}

export function activitySearchText(id: string): string {
  return ROWS.find((x) => x[0] === id)?.[1].join(' ') ?? '';
}

export const ACTIVITY_CATEGORY_KEYS = Array.from(new Set(ROWS.map((r) => r[3])));

export function activityCategoryLabel(key: string): string {
  return t(('exc.' + key) as TKey);
}
