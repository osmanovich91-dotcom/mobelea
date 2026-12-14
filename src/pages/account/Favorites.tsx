import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import Seo from '../../components/Seo';
import AdCard, { FavoriteButton } from '../../components/AdCard';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useFavorites } from '../../contexts/FavoritesContext';
import { useAsync } from '../../hooks/useAsync';
import { listFavorites } from '../../services/favorites';
import { cardFromAd } from '../../services/ads';

export default function Favorites() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { isFavorite } = useFavorites();
  const { data, loading, error, reload } = useAsync(() => listFavorites(user!.id), [user?.id]);
  // Hide rows the user just un-saved
  const rows = (data ?? []).filter((r) => isFavorite(r.advertisement_id));
  return (
    <div className="stack">
      <Seo title={t('account.favorites')} noindex />
      <h1 style={{ fontSize: '1.6rem' }}>{t('account.favorites')}</h1>
      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : rows.length === 0 ? (
        <EmptyState icon={<Heart size={44} />} title={t('account.noFavorites')} action={<Link className="btn btn-primary" to="/search">{t('nav.browse')}</Link>} />
      ) : (
        <div className="ad-grid">
          {rows.map((r) => r.ad ? (
            <div key={r.id} style={{ position: 'relative' }}>
              <AdCard ad={cardFromAd(r.ad)} />
              {r.ad.status !== 'active' && r.ad.status !== 'sold' && <span className="pill" style={{ position: 'absolute', bottom: 70, insetInlineStart: 12, zIndex: 3 }}>{t('account.unavailable')}</span>}
            </div>
          ) : (
            <div key={r.id} className="card muted center row-between">{t('account.unavailable')} <FavoriteButton adId={r.advertisement_id} /></div>
          ))}
        </div>
      )}
    </div>
  );
}
