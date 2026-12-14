import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import AuthShell, { FieldError, isStrongPassword } from './AuthShell';
import { LoadingBlock, Spinner } from '../../components/Feedback';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { errorKey } from '../../utils/errors';

export default function ResetPassword() {
  const { t } = useI18n();
  const { user, loading } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <LoadingBlock />;
  if (!user) return <Navigate to="/forgot-password" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isStrongPassword(password)) return setError(t('validation.password'));
    if (password !== confirm) return setError(t('validation.passwordMatch'));
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(t(errorKey(err)));
    notify(t('auth.passwordUpdated'));
    navigate('/account', { replace: true });
  };

  return (
    <AuthShell title={t('auth.resetTitle')}>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="np">{t('auth.newPassword')}</label>
          <input id="np" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <span className="hint">{t('auth.passwordHint')}</span>
        </div>
        <div className="field">
          <label htmlFor="cp">{t('auth.confirmPassword')}</label>
          <input id="cp" className="input" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <FieldError msg={error} />
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? <Spinner small /> : t('auth.updatePassword')}</button>
      </form>
    </AuthShell>
  );
}
