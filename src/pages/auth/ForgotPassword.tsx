import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell, { FieldError, isEmail } from './AuthShell';
import { Spinner } from '../../components/Feedback';
import { REQUIRE_PHONE_VERIFICATION, supabase, SITE_URL } from '../../lib/supabase';
import { useI18n } from '../../contexts/I18nContext';
import { normalizeDigits, toE164Egypt } from '../../utils/phone';
import { errorKey } from '../../utils/errors';

export default function ForgotPassword() {
  return REQUIRE_PHONE_VERIFICATION ? <ForgotPasswordFlow /> : <ForgotPasswordContact />;
}

/** Without SMS (or a real email on the account) there is no self-service reset: users contact the team. */
function ForgotPasswordContact() {
  const { t } = useI18n();
  return (
    <AuthShell title={t('auth.forgotTitle')} subtitle={t('auth.forgotNoSms')}>
      <div className="stack">
        <Link to="/page/contact" className="btn btn-primary btn-block">{t('pages.contact')}</Link>
        <Link to="/login" className="btn btn-ghost btn-block">{t('nav.login')}</Link>
      </div>
    </AuthShell>
  );
}

function ForgotPasswordFlow() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [method, setMethod] = useState<'phone' | 'email'>('phone');
  const [value, setValue] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'request' | 'code' | 'emailSent'>('request');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const request = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (method === 'email') {
      if (!isEmail(value)) return setError(t('validation.email'));
      setBusy(true);
      const { error: err } = await supabase.auth.resetPasswordForEmail(value.trim(), { redirectTo: `${SITE_URL}/reset-password` });
      setBusy(false);
      if (err) return setError(t(errorKey(err)));
      setStage('emailSent');
    } else {
      const phone = toE164Egypt(value);
      if (!phone) return setError(t('validation.phone'));
      setBusy(true);
      // One-time SMS sign-in code for an existing account; then the user sets a new password.
      const { error: err } = await supabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
      setBusy(false);
      if (err) return setError(t(errorKey(err)));
      setStage('code');
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const token = normalizeDigits(code).replace(/\D/g, '');
    if (token.length !== 6) return setError(t('validation.code'));
    setBusy(true);
    const { error: err } = await supabase.auth.verifyOtp({ phone: toE164Egypt(value)!, token, type: 'sms' });
    setBusy(false);
    if (err) return setError(t(errorKey(err)));
    navigate('/reset-password', { replace: true });
  };

  return (
    <AuthShell title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')}>
      {stage === 'emailSent' ? (
        <div className="alert alert-success">{t('auth.resetEmailSent')}</div>
      ) : stage === 'code' ? (
        <form className="stack" onSubmit={verify}>
          <div className="field">
            <label htmlFor="code">{t('auth.code')}</label>
            <input id="code" className="input otp-input" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
          </div>
          <FieldError msg={error} />
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? <Spinner small /> : t('auth.verifyButton')}</button>
        </form>
      ) : (
        <form className="stack" onSubmit={request} noValidate>
          <div className="segmented" role="group">
            <button type="button" aria-pressed={method === 'phone'} onClick={() => { setMethod('phone'); setValue(''); }}>{t('auth.byPhone')}</button>
            <button type="button" aria-pressed={method === 'email'} onClick={() => { setMethod('email'); setValue(''); }}>{t('auth.byEmail')}</button>
          </div>
          <div className="field">
            <label htmlFor="v">{method === 'phone' ? t('auth.phone') : t('auth.email')}</label>
            <input id="v" className="input" dir="ltr" type={method === 'phone' ? 'tel' : 'email'} value={value} onChange={(e) => setValue(e.target.value)} placeholder={method === 'phone' ? '01012345678' : 'name@example.com'} />
          </div>
          <FieldError msg={error} />
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? <Spinner small /> : method === 'phone' ? t('auth.sendCode') : t('auth.sendResetLink')}</button>
        </form>
      )}
    </AuthShell>
  );
}
