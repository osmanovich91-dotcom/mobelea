import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell, { FieldError } from './AuthShell';
import { Spinner } from '../../components/Feedback';
import { REQUIRE_PHONE_VERIFICATION, supabase } from '../../lib/supabase';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { phoneLoginEmail, toE164Egypt } from '../../utils/phone';
import { errorKey } from '../../utils/errors';

export default function Login() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const next = sp.get('next') || '/account';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const isEmail = identifier.includes('@');
    const phone = isEmail ? null : toE164Egypt(identifier);
    if (!isEmail && !phone) return setError(t('validation.phone'));
    if (!password) return setError(t('validation.required'));
    setBusy(true);
    let { error: err } = isEmail
      ? await supabase.auth.signInWithPassword({ email: identifier.trim(), password })
      : await supabase.auth.signInWithPassword({ email: phoneLoginEmail(phone!), password });
    // Accounts created while SMS verification was on log in with the real phone identity.
    if (err && phone && REQUIRE_PHONE_VERIFICATION) {
      ({ error: err } = await supabase.auth.signInWithPassword({ phone, password }));
    }
    setBusy(false);
    if (err) {
      if (/phone not confirmed/i.test(err.message) && phone) {
        await supabase.auth.resend({ type: 'sms', phone });
        navigate(`/verify-phone?phone=${encodeURIComponent(phone)}&mode=signup&next=${encodeURIComponent(next)}`);
        return;
      }
      setError(t(errorKey(err)));
      return;
    }
    navigate(next, { replace: true });
  };

  return (
    <AuthShell title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="identifier">{t('auth.identifier')}</label>
          <input id="identifier" className="input" dir="ltr" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="01012345678" required />
        </div>
        <div className="field">
          <div className="row-between">
            <label htmlFor="password">{t('auth.password')}</label>
            <Link to="/forgot-password" className="small" style={{ color: 'var(--gold-600)' }}>{t('auth.forgot')}</Link>
          </div>
          <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <FieldError msg={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? <Spinner small /> : t('auth.loginButton')}</button>
        <p className="center muted mb-0">{t('auth.noAccount')} <Link to={`/register?next=${encodeURIComponent(next)}`} style={{ color: 'var(--green)', fontWeight: 600 }}>{t('nav.register')}</Link></p>
      </form>
    </AuthShell>
  );
}
