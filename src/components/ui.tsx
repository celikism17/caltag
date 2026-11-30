import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, friendlyDate } from '../lib/format';
import { useT } from '../lib/hooks';

export function TopBar({ title, back, right, logo }: { title?: ReactNode; back?: boolean | string; right?: ReactNode; logo?: boolean }) {
  const nav = useNavigate();
  const t = useT();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={'topbar' + (scrolled ? ' scrolled' : '')}>
      {back && (
        <button className="icon-btn" aria-label={t('common.back')} onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}>
          ←
        </button>
      )}
      {logo ? (
        <div className="logo" style={{ flex: 1 }}>
          Cal<span>tag</span>
        </div>
      ) : (
        <h1>{title}</h1>
      )}
      {right}
    </header>
  );
}

export function Ring({ value, max, size = 120, stroke = 11, color = 'var(--brand)', children }: {
  value: number; max: number; size?: number; stroke?: number; color?: string; children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const over = max > 0 && value > max;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} role="img" aria-label={`${Math.round(pct * 100)}%`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={over ? 'var(--bad)' : color} strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .4s' }}
        />
      </svg>
      <div className="ring-label">{children}</div>
    </div>
  );
}

export function MacroBar({ name, value, goal, color, unit = 'g' }: { name: string; value: number; goal: number; color: string; unit?: string }) {
  const pct = goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  return (
    <div className="macro">
      <div className="name"><span>{name}</span></div>
      <div className="bar"><div style={{ width: pct + '%', background: value > goal ? 'var(--bad)' : color }} /></div>
      <div className="val">{Math.round(value)} / {goal}{unit}</div>
    </div>
  );
}

export function DateNav({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const t = useT();
  return (
    <div className="datenav">
      <button className="icon-btn" aria-label={t('common.prevDay')} onClick={() => onChange(addDays(date, -1))}>‹</button>
      <label className="label">
        📅 {friendlyDate(date)}
        <input type="date" value={date} aria-label={t('common.pickDate')} onChange={(e) => e.target.value && onChange(e.target.value)} />
      </label>
      <button className="icon-btn" aria-label={t('common.nextDay')} onClick={() => onChange(addDays(date, 1))}>›</button>
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label className="switch" aria-label={label}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span />
    </label>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <div className="empty">
      <div className="e">{icon}</div>
      {children}
    </div>
  );
}

let toastSetter: ((m: string | null) => void) | null = null;
export function toast(msg: string) {
  toastSetter?.(msg);
}
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    toastSetter = setMsg;
    return () => { toastSetter = null; };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2400);
    return () => clearTimeout(t);
  }, [msg]);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}

export function NumberInput({ value, onChange, step = 1, min, suffix, ariaLabel }: {
  value: number | ''; onChange: (v: number | '') => void; step?: number; min?: number; suffix?: string; ariaLabel?: string;
}) {
  return (
    <div className="input-group">
      <input
        className="input" type="number" inputMode="decimal" step={step} min={min} aria-label={ariaLabel}
        value={value} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
      />
      {suffix && <span className="suffix">{suffix}</span>}
    </div>
  );
}
