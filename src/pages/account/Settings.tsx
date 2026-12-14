import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck, ShieldAlert } from 'lucide-react';
import Seo from '../../components/Seo';
import { FieldError, isEmail, isStrongPassword } from '../auth/AuthShell';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { REQUIRE_PHONE_VERIFICATION, supabase, SITE_URL } from '../../lib/supabase';
import { updateProfile } from '../../services/profiles';
import { formatEgyptPhone } from '../../utils/phone';
import { errorKey } from '../../utils/errors';
import type { Lang } from '../../types/models';

export default function Settings() {
  const { t, lang, setLang } = useI18n();
  const { user, phoneVerified, accountPhone, signOut } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState(user?.email ?? '');
  const [emailErr, setEmailErr] = useState('');
  const [pw, setPw] = useState({ password: '', confirm: '' });
  const [pwErr, setPwErr] = useState<{ password?: string; confirm?: string }>({});
  const [busy, setBusy] = useState<'' | 'email' | 'password'>('');

  if (!user) return null;

  const changeLang = async (l: Lang) => {
    setLang(l);
    await updateProfile(user.id, { preferred_language: l }).catch(() => undefined);
  };

  const onEmail = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!isEmail(value)) { setEmailErr(t('validation.email')); return; }
    setEmailErr('');
    if (value === user.email) return;
    setBusy('email');
    const { error } = await supabase.auth.updateUser({ email: value }, { emailRedirectTo: `${SITE_URL}/account/settings` });
    setBusy('');
    if (error) notify(t(errorKey(error)), 'error');
    else notify(t('account.emailPending'));
  };

  const onPassword = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof pwErr = {};
    if (!isStrongPassword(pw.password)) errs.password = t('validation.password');
    if (pw.password !== pw.confirm) errs.confirm = t('validation.passwordMatch');
    setPwErr(errs);
    if (Object.keys(errs).length) return;
    setBusy('password');
    const { error } = await supabase.auth.updateUser({ password: pw.password });
    setBusy('');
    if (error) notify(t(errorKey(error)), 'error');
    else { notify(t('auth.passwordUpdated')); setPw({ password: '', confirm: '' }); }
  };

  const logout = async () => {
    await signOut();
    notify(t('auth.loggedOut'));
    navigate('/');
  };

  const phone = formatEgyptPhone(accountPhone);

  return (
    <div className="stack">
      <Seo title={t('account.settings')} noindex />
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('account.settings')}</h1>

      <section className="card stack">
        <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{t('account.language')}</h2>
        <div className="segmented" role="group" aria-label={t('account.language')}>
          <button type="button" aria-pressed={lang === 'ar'} onClick={() => changeLang('ar')}>العربية</button>
          <button type="button" aria-pressed={lang === 'en'} onClick={() => changeLang('en')}>English</button>
        </div>
      </section>

      <section className="card stack">
        <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{t('account.changePhone')}</h2>
        <div className="row-between">
          <span className="row" style={{ gap: 8 }}>
            {REQUIRE_PHONE_VERIFICATION && (phoneVerified ? <ShieldCheck size={18} color="var(--green)" /> : <ShieldAlert size={18} color="var(--gold)" />)}
            <span dir="ltr">{phone || '—'}</span>
            {REQUIRE_PHONE_VERIFICATION && <span className="small muted">{phoneVerified ? t('common.verified') : t('common.notVerified')}</span>}
          </span>
          {REQUIRE_PHONE_VERIFICATION && (
            <Link to={phoneVerified ? '/verify-phone?change=1' : '/verify-phone'} className="btn btn-outline btn-sm">
              {phoneVerified ? t('common.edit') : t('auth.verifyNow')}
            </Link>
          )}
        </div>
      </section>

      {/* The login email of phone-number accounts must not change, so email editing is only offered with SMS verification on. */}
      {REQUIRE_PHONE_VERIFICATION && <form className="card stack" onSubmit={onEmail} noValidate>
        <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{t('account.changeEmail')}</h2>
        <div className="field">
          <label htmlFor="set-email">{t('auth.email')}</label>
          <input id="set-email" className="input" type="email" dir="ltr" autoComplete="email" value={email} aria-invalid={!!emailErr} onChange={(e) => setEmail(e.target.value)} />
          {user.new_email && <span className="hint">{t('account.emailPending')} ({user.new_email})</span>}
          <FieldError msg={emailErr} />
        </div>
        <div><button className="btn btn-primary btn-sm" disabled={busy === 'email'}>{busy === 'email' ? t('common.saving') : t('common.save')}</button></div>
      </form>}

      <form className="card stack" onSubmit={onPassword} noValidate>
        <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{t('account.changePassword')}</h2>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="set-pw">{t('auth.newPassword')}</label>
            <input id="set-pw" className="input" type="password" autoComplete="new-password" value={pw.password} aria-invalid={!!pwErr.password}
              onChange={(e) => setPw({ ...pw, password: e.target.value })} />
            <span className="hint">{t('auth.passwordHint')}</span>
            <FieldError msg={pwErr.password} />
          </div>
          <div className="field">
            <label htmlFor="set-pw2">{t('auth.confirmPassword')}</label>
            <input id="set-pw2" className="input" type="password" autoComplete="new-password" value={pw.confirm} aria-invalid={!!pwErr.confirm}
              onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            <FieldError msg={pwErr.confirm} />
          </div>
        </div>
        <div><button className="btn btn-primary btn-sm" disabled={busy === 'password'}>{busy === 'password' ? t('common.saving') : t('auth.updatePassword')}</button></div>
      </form>

      <section className="card row-between">
        <strong>{t('account.dangerZone')}</strong>
        <button className="btn btn-danger-outline btn-sm" onClick={logout}><LogOut size={16} /> {t('nav.logout')}</button>
      </section>
    </div>
  );
}
