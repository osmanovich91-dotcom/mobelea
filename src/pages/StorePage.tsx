import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { BadgeCheck, Globe, Mail, MapPin, Phone } from 'lucide-react';
import Seo from '../components/Seo';
import { AdGrid } from '../components/AdCard';
import { EmptyState, ErrorState, LoadingBlock } from '../components/Feedback';
import Pagination from '../components/Pagination';
import NotFound from './NotFound';
import { StoreLogo } from './Stores';
import { ReviewsBlock } from './SellerProfile';
import { useI18n } from '../contexts/I18nContext';
import { useRefData } from '../contexts/ReferenceDataContext';
import { useLocalized } from '../hooks/useLocalized';
import { useAsync } from '../hooks/useAsync';
import { getStoreBySlug } from '../services/stores';
import { PAGE_SIZE, searchAds } from '../services/ads';
import { publicUrl } from '../utils/storage';
import { formatEgyptPhone, whatsappLink } from '../utils/phone';
import { truncate } from '../utils/format';

export default function StorePage() {
  const { slug = '' } = useParams();
  const { t, pick } = useI18n();
  const ref = useRefData();
  const { locationName } = useLocalized();
  const [page, setPage] = useState(1);
  const store = useAsync(() => getStoreBySlug(slug), [slug]);
  const ads = useAsync(() => (store.data ? searchAds({ store: store.data.id, page }) : Promise.resolve({ items: [], total: 0 })), [store.data?.id, page]);

  if (store.loading) return <LoadingBlock />;
  if (store.error) return <div className="container section"><ErrorState onRetry={store.reload} /></div>;
  if (!store.data) return <NotFound />;
  const s = store.data;
  const cover = publicUrl(s.cover_url, 'store-media');

  return (
    <div className="container" style={{ paddingTop: 24 }}>
      <Seo title={s.name} description={s.description ? truncate(s.description, 160) : undefined} path={`/store/${s.slug}`}
        image={publicUrl(s.cover_url ?? s.logo_url, 'store-media')}
        jsonLd={{ '@context': 'https://schema.org', '@type': 'FurnitureStore', name: s.name, description: s.description ?? undefined, image: publicUrl(s.logo_url, 'store-media') ?? undefined, address: s.address ?? undefined }} />
      <div className="store-hero">{cover && <img src={cover} alt="" />}</div>
      <div className="store-header">
        <StoreLogo store={s} />
        <div className="grow" style={{ paddingBottom: 6 }}>
          <h1 className="row" style={{ marginBottom: 4 }}>{s.name} {s.is_verified && <span className="pill pill-gold"><BadgeCheck size={14} /> {t('store.verified')}</span>}</h1>
          {s.governorate_id && <span className="muted row" style={{ gap: 4 }}><MapPin size={15} /> {[s.address, locationName(s.governorate_id, s.city_id)].filter(Boolean).join(' · ')}</span>}
        </div>
      </div>
      <div className="ad-layout" style={{ marginTop: 28 }}>
        <div>
          {s.description && <p className="description">{s.description}</p>}
          {s.category_ids.length > 0 && (
            <div className="chips" style={{ marginBottom: 20 }}>
              {s.category_ids.map((c) => ref.category(c)).filter(Boolean).map((c) => <span key={c!.id} className="chip">{pick(c)}</span>)}
            </div>
          )}
          <div className="section-head"><h2>{t('store.products')}</h2></div>
          {ads.loading ? <LoadingBlock /> : (ads.data?.items.length ?? 0) === 0 ? <EmptyState title={t('store.noProducts')} /> : (
            <>
              <AdGrid ads={ads.data!.items} compact />
              <Pagination page={page} total={ads.data!.total} pageSize={PAGE_SIZE} onChange={setPage} />
            </>
          )}
          <ReviewsBlock sellerId={s.owner_id} />
        </div>
        <aside className="ad-sidebar">
          <div className="card stack">
            <strong>{t('store.contact')}</strong>
            {s.whatsapp && <a className="btn btn-whatsapp btn-block" href={whatsappLink(s.whatsapp, s.name)} target="_blank" rel="noopener noreferrer"><Phone size={16} /> {t('ad.whatsappSeller')}</a>}
            {s.phone && <a className="row" href={`tel:${s.phone.replace(/\s/g, '')}`}><Phone size={16} /> <span dir="ltr">{formatEgyptPhone(s.phone) || s.phone}</span></a>}
            {s.email && <a className="row" href={`mailto:${s.email}`}><Mail size={16} /> {s.email}</a>}
            {s.website && <a className="row" href={s.website} target="_blank" rel="noopener noreferrer nofollow"><Globe size={16} /> {s.website.replace(/^https?:\/\//, '')}</a>}
          </div>
        </aside>
      </div>
    </div>
  );
}
