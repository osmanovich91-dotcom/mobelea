import { Link } from 'react-router-dom';
import { BadgeCheck, MapPin, Store as StoreIcon } from 'lucide-react';
import Seo from '../components/Seo';
import { EmptyState, ErrorState, LoadingBlock } from '../components/Feedback';
import { useI18n } from '../contexts/I18nContext';
import { useLocalized } from '../hooks/useLocalized';
import { useAsync } from '../hooks/useAsync';
import { listStores } from '../services/stores';
import { publicUrl } from '../utils/storage';
import type { Store } from '../types/models';

export function StoreLogo({ store, className = 'store-logo' }: { store: Store; className?: string }) {
  const logo = publicUrl(store.logo_url, 'store-media');
  return logo ? <img className={className} src={logo} alt="" loading="lazy" /> : <span className={className}>{store.name.slice(0, 1)}</span>;
}

export function StoreCard({ store }: { store: Store }) {
  const { t } = useI18n();
  const { locationName } = useLocalized();
  const cover = publicUrl(store.cover_url, 'store-media');
  return (
    <Link to={`/store/${store.slug}`} className="store-card">
      <div className="store-card-cover">{cover && <img src={cover} alt="" loading="lazy" />}</div>
      <div className="store-card-body">
        <StoreLogo store={store} />
        <h3 style={{ marginTop: 10, marginBottom: 4 }} className="row">
          {store.name} {store.is_verified && <BadgeCheck size={18} color="var(--gold)" aria-label={t('store.verified')} />}
        </h3>
        {store.governorate_id && <p className="small muted mb-0"><MapPin size={13} /> {locationName(store.governorate_id, store.city_id)}</p>}
      </div>
    </Link>
  );
}

export default function Stores() {
  const { t } = useI18n();
  const { data, loading, error, reload } = useAsync(() => listStores(), []);
  return (
    <div className="container">
      <Seo title={t('store.title')} description={t('store.subtitle')} path="/stores" />
      <div className="page-head">
        <h1>{t('store.title')}</h1>
        <p className="muted">{t('store.subtitle')}</p>
      </div>
      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : data!.length === 0 ? (
        <EmptyState icon={<StoreIcon size={48} />} title={t('store.noStores')} action={<Link to="/account/store" className="btn btn-primary">{t('store.create')}</Link>} />
      ) : (
        <div className="store-grid">{data!.map((s) => <StoreCard key={s.id} store={s} />)}</div>
      )}
    </div>
  );
}
