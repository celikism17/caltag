import type { Profile } from '../types';
import { locale, t } from '../i18n';

export const KJ_PER_KCAL = 4.184;
export const LB_PER_KG = 2.20462;

export function pad(n: number) {
  return String(n).padStart(2, '0');
}

/** Yerel saat dilimine göre YYYY-MM-DD */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, n: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86400000);
}

function dtf(iso: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale(), opts).format(parseISODate(iso));
}

export function friendlyDate(iso: string): string {
  const today = todayISO();
  if (iso === today) return t('common.today');
  if (iso === addDays(today, -1)) return t('common.yesterday');
  if (iso === addDays(today, 1)) return t('common.tomorrow');
  return dtf(iso, { weekday: 'long', day: 'numeric', month: 'long' });
}

export function longDate(iso: string): string {
  return dtf(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function shortDate(iso: string): string {
  return dtf(iso, { day: 'numeric', month: 'short' });
}

export function dayShort(iso: string): string {
  return dtf(iso, { weekday: 'short' });
}

export function fmtDate(d: Date): string {
  return d.toLocaleDateString(locale());
}

export function fmtDateTime(d: Date): string {
  return d.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
}

export function fmtNum(n: number, digits = 0): string {
  return n.toLocaleString(locale(), { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

export function energy(kcal: number, profile: Pick<Profile, 'units'>): number {
  return profile.units.energy === 'kJ' ? Math.round(kcal * KJ_PER_KCAL) : Math.round(kcal);
}

export function energyUnit(profile: Pick<Profile, 'units'>): string {
  return profile.units.energy === 'kJ' ? 'kJ' : 'kcal';
}

export function fmtEnergy(kcal: number, profile: Pick<Profile, 'units'>): string {
  return `${fmtNum(energy(kcal, profile))} ${energyUnit(profile)}`;
}

export function weightOut(kg: number, profile: Pick<Profile, 'units'>): number {
  return profile.units.weight === 'lb' ? Math.round(kg * LB_PER_KG * 10) / 10 : Math.round(kg * 10) / 10;
}

export function weightIn(v: number, profile: Pick<Profile, 'units'>): number {
  return profile.units.weight === 'lb' ? v / LB_PER_KG : v;
}

export function fmtWeight(kg: number, profile: Pick<Profile, 'units'>): string {
  return `${fmtNum(weightOut(kg, profile), 1)} ${profile.units.weight}`;
}

export function cmToFtIn(cm: number): { ft: number; inch: number } {
  const totalIn = cm / 2.54;
  let ft = Math.floor(totalIn / 12);
  let inch = Math.round(totalIn - ft * 12);
  if (inch === 12) { ft += 1; inch = 0; }
  return { ft, inch };
}

export function ftInToCm(ft: number, inch: number): number {
  return Math.round((ft * 12 + inch) * 2.54);
}

export function fmtHeight(cm: number, profile: Pick<Profile, 'units'>): string {
  if (profile.units.height === 'ft') {
    const { ft, inch } = cmToFtIn(cm);
    return `${ft}' ${inch}"`;
  }
  return `${cm} cm`;
}

export function fmtDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function nowISO(): string {
  return new Date().toISOString();
}

/** Türkçe karakterlere duyarsız arama için normalleştirme */
export function normalize(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .trim();
}
