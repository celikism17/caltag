import { useState } from 'react';
import { Seg } from '../components/ui';
import { LanguagePicker } from '../components/LanguagePicker';
import { authErrorKey, sendPasswordReset, signIn, signUp } from '../lib/auth';
import { useT } from '../lib/hooks';
import { PRICE_LABEL, TRIAL_DAYS } from '../lib/subscription';
import { t as tr } from '../i18n';

type Mode = 'login' | 'register' | 'forgot';

function authError(e: unknown): string {
  const key = authErrorKey((e as { code?: string }).code);
  return key ? tr(key) : (e as Error).message;
}

export default function Auth() {
  const t = useT();
  const [mode, setMode] = useState<Mode>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setInfo(null); setBusy(true);
    try {
      if (mode === 'register') {
        await signUp(email.trim(), password, name.trim());
      } else if (mode === 'login') {
        await signIn(email.trim(), password);
      } else {
        await sendPasswordReset(email.trim());
        setInfo(t('au.resetSent'));
      }
    } catch (e) {
      setErr(authError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="onb">
      <div className="row between" style={{ margin: '24px 0 8px' }}>
        <div className="logo" style={{ fontSize: 40 }}>Cal<span>tag</span></div>
        <LanguagePicker compact />
      </div>
      <p className="lead">{t('au.lead', { n: Math.round(TRIAL_DAYS / 30), price: PRICE_LABEL, period: t('pr.period') })}</p>
      {mode !== 'forgot' && (
        <div className="mb">
          <Seg<Mode> value={mode} onChange={(m) => { setMode(m); setErr(null); setInfo(null); }} options={[{ value: 'register', label: t('au.register') }, { value: 'login', label: t('au.login') }]} />
        </div>
      )}
      <form onSubmit={submit}>
        {mode === 'register' && <label className="field"><span>{t('au.name')}</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>}
        <label className="field"><span>{t('au.email')}</span><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        {mode !== 'forgot' && (
          <label className="field"><span>{t('au.password')}</span><input className="input" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
        )}
        {err && <div className="banner warn">{err}</div>}
        {info && <div className="banner info">{info}</div>}
        <button className="btn block" disabled={busy} type="submit">
          {busy ? t('au.wait') : mode === 'register' ? t('au.startFree') : mode === 'login' ? t('au.login') : t('au.sendReset')}
        </button>
      </form>
      <div className="center mt">
        {mode === 'login' && <button className="link-btn" onClick={() => setMode('forgot')}>{t('au.forgot')}</button>}
        {mode === 'forgot' && <button className="link-btn" onClick={() => setMode('login')}>{t('au.backLogin')}</button>}
      </div>
      <div className="spacer" />
      <p className="small muted center">{t('au.terms')}</p>
    </div>
  );
}
