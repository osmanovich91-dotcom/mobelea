import { Link } from 'react-router-dom';
import { Heart, MapPin, Clock, Sofa } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useFavorites } from '../contexts/FavoritesContext';
import { useLocalized } from '../hooks/useLocalized';
import { adImageUrl } from '../utils/storage';
import { adPath, formatPrice, formatRelative } from '../utils/format';
import type { AdCardData } from '../types/models';

export function FavoriteButton({ adId, className = 'fav-btn' }: { adId: string; className?: string }) {
  const { t } = useI18n();
  const { isFavorite, toggle } = useFavorites();
  const on = isFavorite(adId);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={on}
      aria-label={on ? t('ad.removeFavorite') : t('ad.addFavorite')}
      title={on ? t('ad.removeFavorite') : t('ad.addFavorite')}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void toggle(adId);
      }}
    >
      <Heart size={18} />
    </button>
  );
}

export default function AdCard({ ad }: { ad: AdCardData }) {
  const { t, lang } = useI18n();
  const { locationName } = useLocalized();
  const img = adImageUrl(ad.main_image, 480);
  const sold = ad.status === 'sold';
  return (
    <article className={`ad-card${sold ? ' is-sold' : ''}`}>
      <div className="ad-card-media">
        {img ? <img src={img} alt={ad.title} loading="lazy" decoding="async" /> : <div className="placeholder"><Sofa size={56} strokeWidth={1.2} /></div>}
        <div className="ad-card-badges">
          <span className={`pill ${ad.condition === 'new' ? 'pill-new' : 'pill-used'}`}>
            {ad.condition === 'used' && ad.used_condition ? t(`ad.usedConditions.${ad.used_condition}`) : t(`ad.conditions.${ad.condition}`)}
          </span>
          {sold && <span className="pill pill-status-sold">{t('ad.statuses.sold')}</span>}
          {ad.is_featured && !sold && <span className="pill pill-gold">{t('ad.featured')}</span>}
        </div>
        <div className="ad-card-fav">
          <FavoriteButton adId={ad.id} />
        </div>
      </div>
      <div className="ad-card-body">
        <div className="ad-card-price">{formatPrice(ad.price, lang)}</div>
        <Link to={adPath(ad)} className="ad-card-link ad-card-title">
          {ad.title}
        </Link>
        <div className="ad-card-meta">
          <span><MapPin size={13} /> {locationName(ad.governorate_id, ad.city_id)}</span>
          {ad.published_at && <span><Clock size={13} /> {formatRelative(ad.published_at, lang)}</span>}
        </div>
      </div>
    </article>
  );
}

export function AdGrid({ ads, compact }: { ads: AdCardData[]; compact?: boolean }) {
  return (
    <div className={`ad-grid${compact ? ' compact' : ''}`}>
      {ads.map((ad) => (
        <AdCard key={ad.id} ad={ad} />
      ))}
    </div>
  );
}
