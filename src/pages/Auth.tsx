import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Seg, toast } from '../components/ui';
import { LanguagePicker } from '../components/LanguagePicker';
import { sendPasswordReset, signIn, signUp, updatePassword } from '../lib/auth';
import { useT } from '../lib/hooks';
import { PRICE_LABEL, TRIAL_DAYS } from '../lib/subscription';
import { t as tr } from '../i18n';

type Mode = 'login' | 'register' | 'forgot';

function authError(msg: string): string {
  if (/invalid login/i.test(msg)) return tr('au.invalid');
  if (/already registered/i.test(msg)) return tr('au.exists');
  if (/email not confirmed/i.test(msg)) return tr('au.notConfirmed');
  if (/password should be/i.test(msg)) return tr('au.pwShort');
  if (/rate limit/i.test(msg)) return tr('au.rate');
  return msg;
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
        const r = await signUp(email.trim(), password, name.trim());
        if (r.needsConfirmation) setInfo(t('au.created'));
      } else if (mode === 'login') {
        await signIn(email.trim(), password);
      } else {
        await sendPasswordReset(email.trim());
        setInfo(t('au.resetSent'));
      }
    } catch (e) {
      setErr(authError((e as Error).message));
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

export function ResetPassword() {
  const t = useT();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  return (
    <div className="onb">
      <h1>{t('au.newPw')}</h1>
      <form onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await updatePassword(pw);
          toast(t('au.pwUpdated'));
          nav('/', { replace: true });
        } catch (er) {
          toast(authError((er as Error).message));
        } finally {
          setBusy(false);
        }
      }}>
        <label className="field"><span>{t('au.newPwLabel')}</span><input className="input" type="password" minLength={6} required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <button className="btn block" disabled={busy}>{t('common.save')}</button>
      </form>
    </div>
  );
}
