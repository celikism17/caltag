import { useEffect } from 'react';
import { pad, todayISO } from './format';
import { getState } from './store';
import { reminderLabel } from './hooks';

const FIRED_KEY = 'caltag:reminders-fired';

/**
 * Hatırlatıcılar: uygulama açıkken (veya PWA arka planda canlıyken) her dakika kontrol eder
 * ve zamanı gelen hatırlatıcı için bildirim gösterir. Her hatırlatıcı günde bir kez tetiklenir.
 */
export function useReminders() {
  useEffect(() => {
    const check = () => {
      const { profile } = getState();
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const now = new Date();
      const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      let fired: Record<string, string> = {};
      try {
        fired = JSON.parse(localStorage.getItem(FIRED_KEY) || '{}');
      } catch {
        fired = {};
      }
      const today = todayISO();
      for (const r of profile.reminders) {
        if (r.enabled && r.time <= hm && fired[r.id] !== today) {
          // Geç açılan uygulamada eski hatırlatıcıları yağdırmamak için 30 dk pencere
          const [h, m] = r.time.split(':').map(Number);
          const diff = now.getHours() * 60 + now.getMinutes() - (h * 60 + m);
          if (diff >= 0 && diff <= 30) {
            try {
              new Notification('Caltag', { body: reminderLabel(r), icon: './icon-192.png', tag: r.id });
            } catch {
              navigator.serviceWorker?.ready.then((reg) => reg.showNotification('Caltag', { body: reminderLabel(r), icon: './icon-192.png', tag: r.id }));
            }
          }
          fired[r.id] = today;
        }
      }
      try {
        localStorage.setItem(FIRED_KEY, JSON.stringify(fired));
      } catch {
        /* yoksay */
      }
    };
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, []);
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof Notification === 'undefined') return false;
  if (Notification.permission === 'granted') return true;
  const p = await Notification.requestPermission();
  return p === 'granted';
}
