import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, Smartphone } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { REQUIRE_PHONE_VERIFICATION } from '../lib/supabase';
import { LoadingBlock } from './Feedback';

/** Route guard. UI convenience only: the database enforces every rule with RLS. */
export default function RequireAuth({ children, verified, staff, admin }: { children: ReactNode; verified?: boolean; staff?: boolean; admin?: boolean }) {
  const { user, loading, phoneVerified, isStaff, isAdmin, profile } = useAuth();
  const { t } = useI18n();
  const location = useLocation();
  if (loading) return <LoadingBlock />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if ((staff && !isStaff) || (admin && !isAdmin)) {
    return (
      <div className="container section">
        <div className="empty-state"><ShieldAlert size={44} /><h3>{t('admin.accessDenied')}</h3></div>
      </div>
    );
  }
  if (profile?.is_suspended && verified) {
    return <div className="container section"><div className="alert alert-danger">{t('auth.suspended')}</div></div>;
  }
  if (verified && REQUIRE_PHONE_VERIFICATION && !phoneVerified) {
    return (
      <div className="container section">
        <div className="empty-state">
          <Smartphone size={44} />
          <h3>{t('auth.verifyRequired')}</h3>
          <p className="muted">{t('auth.verifyRequiredBody')}</p>
          <Link className="btn btn-primary" to={`/verify-phone?next=${encodeURIComponent(location.pathname)}`}>{t('auth.verifyNow')}</Link>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
