import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell, { FieldError, isEmail, isStrongPassword, PENDING_EMAIL_KEY } from './AuthShell';
import { Spinner } from '../../components/Feedback';
import { REQUIRE_PHONE_VERIFICATION, supabase } from '../../lib/supabase';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { phoneLoginEmail, toE164Egypt } from '../../utils/phone';
import { errorKey } from '../../utils/errors';

export default function Register() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const next = sp.get('next') || '/account';
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next} replace />;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const phone = toE164Egypt(form.phone);
    if (form.fullName.trim().length < 2) errs.fullName = t('validation.minLength', { n: 2 });
    if (!phone) errs.phone = t('validation.phone');
    if (form.email && !isEmail(form.email)) errs.email = t('validation.email');
    if (!isStrongPassword(form.password)) errs.password = t('validation.password');
    if (form.password !== form.confirm) errs.confirm = t('validation.passwordMatch');
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    if (!REQUIRE_PHONE_VERIFICATION) {
      // SMS verification is switched off: the phone number is the username (mapped to a login email, nothing is sent).
      const { data, error } = await supabase.auth.signUp({
        email: phoneLoginEmail(phone!),
        password: form.password,
        options: { data: { full_name: form.fullName.trim(), preferred_language: lang, contact_phone: phone } },
      });
      setBusy(false);
      if (error) return setFormError(t(/confirmation email/i.test(error.message) ? 'auth.confirmEmailOn' : errorKey(error)));
      // Supabase returns an obfuscated user without a session when the number is already registered,
      // or no session when "Confirm email" is still on in the dashboard.
      if (!data.session) return setFormError(t(data.user?.identities?.length === 0 ? 'errors.userExists' : 'auth.confirmEmailOn'));
      navigate(next, { replace: true });
      return;
    }
    // Phone + password sign-up. Supabase sends a real SMS OTP via the configured provider.
    const { error } = await supabase.auth.signUp({
      phone: phone!,
      password: form.password,
      options: { data: { full_name: form.fullName.trim(), preferred_language: lang } },
    });
    setBusy(false);
    if (error) return setFormError(t(errorKey(error)));
    if (form.email) sessionStorage.setItem(PENDING_EMAIL_KEY, form.email.trim());
    navigate(`/verify-phone?phone=${encodeURIComponent(phone!)}&mode=signup&next=${encodeURIComponent(next)}`);
  };

  return (
    <AuthShell title={t('auth.registerTitle')} subtitle={t(REQUIRE_PHONE_VERIFICATION ? 'auth.registerSubtitle' : 'auth.registerSubtitleNoSms')}>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="fullName">{t('auth.fullName')}</label>
          <input id="fullName" className="input" autoComplete="name" value={form.fullName} onChange={set('fullName')} aria-invalid={!!errors.fullName} maxLength={120} />
          <FieldError msg={errors.fullName} />
        </div>
        <div className="field">
          <label htmlFor="phone">{t('auth.phone')}</label>
          <input id="phone" className="input" dir="ltr" type="tel" inputMode="tel" autoComplete="tel" placeholder="01012345678" value={form.phone} onChange={set('phone')} aria-invalid={!!errors.phone} />
          <span className="hint">{t('auth.phoneHint')}</span>
          <FieldError msg={errors.phone} />
        </div>
        {REQUIRE_PHONE_VERIFICATION && (
          <div className="field">
            <label htmlFor="email">{t('auth.emailOptional')}</label>
            <input id="email" className="input" dir="ltr" type="email" autoComplete="email" value={form.email} onChange={set('email')} aria-invalid={!!errors.email} />
            <FieldError msg={errors.email} />
          </div>
        )}
        <div className="form-grid">
          <div className="field">
            <label htmlFor="password">{t('auth.password')}</label>
            <input id="password" className="input" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} aria-invalid={!!errors.password} />
            <FieldError msg={errors.password} />
          </div>
          <div className="field">
            <label htmlFor="confirm">{t('auth.confirmPassword')}</label>
            <input id="confirm" className="input" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} aria-invalid={!!errors.confirm} />
            <FieldError msg={errors.confirm} />
          </div>
        </div>
        <span className="hint small muted">{t('auth.passwordHint')}</span>
        <FieldError msg={formError} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? <Spinner small /> : t('auth.registerButton')}</button>
        <p className="small muted center mb-0">
          {t('auth.agree', { terms: t('auth.terms'), privacy: t('auth.privacy') })}{' '}
          <Link to="/page/terms">{t('auth.terms')}</Link> · <Link to="/page/privacy">{t('auth.privacy')}</Link>
        </p>
        <p className="center muted mb-0">{t('auth.haveAccount')} <Link to="/login" style={{ color: 'var(--green)', fontWeight: 600 }}>{t('nav.login')}</Link></p>
      </form>
    </AuthShell>
  );
}
