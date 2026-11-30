import { LANGS, type Lang } from '../i18n';
import { useT } from '../lib/hooks';
import { updateProfile, useStore } from '../lib/store';

/** Dil seçici. Seçim anında uygulanır ve profille birlikte senkronize edilir. */
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const lang = useStore((s) => s.profile.language);
  const select = (
    <select
      className="input"
      style={compact ? { width: 'auto', padding: '8px 10px', fontSize: 14 } : undefined}
      value={lang}
      aria-label={t('st.language')}
      onChange={(e) => updateProfile({ language: e.target.value as Lang })}
    >
      {LANGS.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.label}</option>)}
    </select>
  );
  if (compact) return select;
  return (
    <label className="field">
      <span>{t('st.language')}</span>
      {select}
    </label>
  );
}
