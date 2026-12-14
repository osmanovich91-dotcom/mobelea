import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import AuthShell, { FieldError, PENDING_EMAIL_KEY } from './AuthShell';
import { Spinner } from '../../components/Feedback';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatEgyptPhone, normalizeDigits, toE164Egypt } from '../../utils/phone';
import { errorKey } from '../../utils/errors';

/**
 * Two flows, both verified by Supabase Auth (no simulated success):
 *  - mode=signup: a just-registered phone account confirms its number (verifyOtp type "sms").
 *  - signed-in user adds / changes their number (updateUser → verifyOtp type "phone_change").
 */
export default function VerifyPhone() {
  const { t } = useI18n();
  const { user, phoneVerified, refreshProfile } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const next = sp.get('next') || '/account';
  const signupMode = sp.get('mode') === 'signup';
  const [phone, setPhone] = useState(sp.get('phone') ?? '');
  const [codeSent, setCodeSent] = useState(signupMode && !!sp.get('phone'));
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(signupMode ? 60 : 0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  if (!signupMode && !user) return <Navigate to={`/login?next=${encodeURIComponent('/verify-phone')}`} replace />;
  if (!signupMode && phoneVerified && !sp.get('change')) {
    return (
      <AuthShell title={t('auth.verifyTitle')}>
        <div className="alert alert-success"><CheckCircle2 size={18} /> {t('auth.verified')}</div>
        <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => navigate(next)}>{t('common.next')}</button>
      </AuthShell>
    );
  }

  const e164 = toE164Egypt(phone);

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    setError('');
    if (!e164) return setError(t('validation.phone'));
    setBusy(true);
    const { error: err } = signupMode
      ? await supabase.auth.resend({ type: 'sms', phone: e164 })
      : await supabase.auth.updateUser({ phone: e164 });
    setBusy(false);
    if (err) return setError(t(errorKey(err)));
    setCodeSent(true);
    setCooldown(60);
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const token = normalizeDigits(code).replace(/\D/g, '');
    if (token.length !== 6) return setError(t('validation.code'));
    if (!e164) return setError(t('validation.phone'));
    setBusy(true);
    const { error: err } = await supabase.auth.verifyOtp({ phone: e164, token, type: signupMode ? 'sms' : 'phone_change' });
    if (err) {
      setBusy(false);
      return setError(t(errorKey(err)));
    }
    const pendingEmail = sessionStorage.getItem(PENDING_EMAIL_KEY);
    if (pendingEmail) {
      sessionStorage.removeItem(PENDING_EMAIL_KEY);
      const { error: emailErr } = await supabase.auth.updateUser({ email: pendingEmail });
      if (!emailErr) notify(t('account.emailPending'), 'info');
    }
    await refreshProfile();
    setBusy(false);
    notify(t('auth.verified'));
    navigate(next, { replace: true });
  };

  return (
    <AuthShell title={t('auth.verifyTitle')} subtitle={codeSent ? t('auth.verifySubtitle', { phone: formatEgyptPhone(e164) }) : t('auth.verifyNeedPhone')}>
      {!codeSent ? (
        <form className="stack" onSubmit={sendCode} noValidate>
          <div className="field">
            <label htmlFor="phone">{t('auth.phone')}</label>
            <input id="phone" className="input" dir="ltr" type="tel" inputMode="tel" placeholder="01012345678" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <span className="hint">{t('auth.phoneHint')}</span>
          </div>
          <FieldError msg={error} />
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? <Spinner small /> : t('auth.sendCode')}</button>
        </form>
      ) : (
        <form className="stack" onSubmit={verify} noValidate>
          <div className="field">
            <label htmlFor="code">{t('auth.code')}</label>
            <input id="code" className="input otp-input" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
          </div>
          <FieldError msg={error} />
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? <Spinner small /> : t('auth.verifyButton')}</button>
          <button type="button" className="btn btn-ghost" disabled={cooldown > 0 || busy} onClick={() => void sendCode()}>
            {cooldown > 0 ? t('auth.resendIn', { s: cooldown }) : t('auth.resend')}
          </button>
          {!signupMode && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setCodeSent(false); setCode(''); }}>{t('common.edit')} {t('auth.phone')}</button>}
        </form>
      )}
    </AuthShell>
  );
}
