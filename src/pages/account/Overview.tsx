import { Link } from 'react-router-dom';
import { Plus, ShieldCheck, Smartphone } from 'lucide-react';
import { REQUIRE_PHONE_VERIFICATION } from '../../lib/supabase';
import Seo from '../../components/Seo';
import Avatar from '../../components/Avatar';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useCounts } from '../../contexts/CountsContext';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useAsync } from '../../hooks/useAsync';
import { listMyAds } from '../../services/ads';
import { formatEgyptPhone } from '../../utils/phone';

export default function Overview() {
  const { t } = useI18n();
  const { user, profile, phoneVerified, accountPhone } = useAuth();
  const { unreadMessages } = useCounts();
  const { count: favCount } = useFavorites();
  const { data: ads } = useAsync(() => listMyAds(user!.id), [user?.id]);
  const by = (s: string) => ads?.filter((a) => a.status === s).length ?? 0;
  return (
    <div className="stack">
      <Seo title={t('account.title')} noindex />
      <div className="card row" style={{ gap: 18 }}>
        <Avatar name={profile?.full_name} url={profile?.avatar_url} size="md" />
        <div className="grow">
          <h1 style={{ fontSize: '1.5rem', marginBottom: 2 }}>{t('account.hello', { name: profile?.full_name || '' })}</h1>
          <span className="muted small" dir="ltr">{formatEgyptPhone(accountPhone) || user?.email}</span>
        </div>
        <Link to="/sell" className="btn btn-gold"><Plus size={18} /> {t('nav.sell')}</Link>
      </div>
      {!REQUIRE_PHONE_VERIFICATION ? null : phoneVerified ? (
        <div className="alert alert-success"><ShieldCheck size={18} /> {t('auth.verified')}</div>
      ) : (
        <div className="alert alert-warning row-between">
          <span className="row"><Smartphone size={18} /> {t('auth.verifyRequiredBody')}</span>
          <Link to="/verify-phone" className="btn btn-primary btn-sm">{t('auth.verifyNow')}</Link>
        </div>
      )}
      {profile?.is_suspended && <div className="alert alert-danger">{t('auth.suspended')}</div>}
      <div className="stat-grid">
        <Link to="/account/ads?status=active" className="stat"><div className="value">{by('active')}</div><div className="label">{t('account.stats.active')}</div></Link>
        <Link to="/account/ads?status=pending" className="stat"><div className="value">{by('pending')}</div><div className="label">{t('account.stats.pending')}</div></Link>
        <Link to="/account/ads?status=sold" className="stat"><div className="value">{by('sold')}</div><div className="label">{t('account.stats.sold')}</div></Link>
        <Link to="/account/favorites" className="stat"><div className="value">{favCount}</div><div className="label">{t('account.stats.favorites')}</div></Link>
        <Link to="/account/messages" className={`stat${unreadMessages ? ' attention' : ''}`}><div className="value">{unreadMessages}</div><div className="label">{t('account.stats.unread')}</div></Link>
      </div>
    </div>
  );
}
