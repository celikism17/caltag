import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty, TopBar, toast } from '../components/ui';
import { longDate, nowISO, todayISO, uid } from '../lib/format';
import { put, remove, useStore } from '../lib/store';
import { useT } from '../lib/hooks';

const MOODS = ['😄', '🙂', '😐', '😕', '😢', '😴', '💪'];

export default function Journal() {
  const t = useT();
  const [params] = useSearchParams();
  const journal = useStore((s) => s.journal);
  const [date, setDate] = useState(params.get('date') || todayISO());
  const [text, setText] = useState('');
  const [mood, setMood] = useState<string | undefined>();
  const [editing, setEditing] = useState<string | null>(null);

  const list = useMemo(() => Object.values(journal).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)), [journal]);

  const save = () => {
    const now = nowISO();
    const prev = editing ? journal[editing] : undefined;
    put('journal', { id: editing ?? uid(), date, text: text.trim(), mood, created_at: prev?.created_at ?? now, updated_at: now });
    setText(''); setMood(undefined); setEditing(null);
    toast(t('jr.saved'));
  };

  return (
    <>
      <TopBar back title={t('jr.title')} />
      <main className="page no-nav">
        <div className="card">
          <label className="field"><span>{t('common.date')}</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <div className="field">
            <span>{t('jr.mood')}</span>
            <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
              {MOODS.map((m) => <button key={m} className={'tab' + (mood === m ? ' on' : '')} style={{ fontSize: 20 }} onClick={() => setMood(mood === m ? undefined : m)}>{m}</button>)}
            </div>
          </div>
          <label className="field"><span>{t('jr.note')}</span><textarea className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('jr.ph')} /></label>
          <div className="btn-row">
            {editing && <button className="btn ghost" onClick={() => { setEditing(null); setText(''); setMood(undefined); }}>{t('common.cancel')}</button>}
            <button className="btn" disabled={!text.trim()} onClick={save}>{editing ? t('jr.update') : t('common.save')}</button>
          </div>
        </div>
        <div className="card flush">
          {list.length === 0 ? <Empty icon="📝">{t('jr.empty')}</Empty> : (
            <ul className="list">
              {list.map((j) => (
                <li key={j.id} className="list-item" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                  <div className="grow">
                    <div className="sub" style={{ marginTop: 0 }}>{longDate(j.date)}</div>
                    <div style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>{j.mood} {j.text}</div>
                  </div>
                  <button className="icon-btn" aria-label={t('jr.edit')} onClick={() => { setEditing(j.id); setDate(j.date); setText(j.text); setMood(j.mood); window.scrollTo(0, 0); }}>✏️</button>
                  <button className="icon-btn" aria-label={t('jr.delete')} onClick={() => { remove('journal', j.id); toast(t('common.deleted')); }}>🗑️</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}
