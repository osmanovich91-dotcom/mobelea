import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, Calendar, Flag, MapPin, MessageCircle, Phone, Share2, ShieldCheck, Store as StoreIcon } from 'lucide-react';
import Seo from '../components/Seo';
import Gallery from '../components/Gallery';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import ReportDialog from '../components/ReportDialog';
import StatusPill from '../components/StatusPill';
import { AdGrid, FavoriteButton } from '../components/AdCard';
import { ErrorState, LoadingBlock } from '../components/Feedback';
import NotFound from './NotFound';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useRefData } from '../contexts/ReferenceDataContext';
import { useLocalized } from '../hooks/useLocalized';
import { useAsync } from '../hooks/useAsync';
import { getAd, getWhatsapp, hasWhatsapp, recordView, searchAds } from '../services/ads';
import { getProfile, sellerSummary } from '../services/profiles';
import { getStoreById } from '../services/stores';
import { startConversation } from '../services/messages';
import { SITE_URL } from '../lib/supabase';
import { adImageUrl } from '../utils/storage';
import { adPath, formatDate, formatPrice, truncate } from '../utils/format';
import { whatsappLink } from '../utils/phone';
import { errorKey } from '../utils/errors';
import { Stars } from '../components/StarRating';

export default function AdDetail() {
  const { id = '' } = useParams();
  const { t, lang, pick } = useI18n();
  const { user, canPublish } = useAuth();
  const { notify } = useToast();
  const ref = useRefData();
  const { locationName } = useLocalized();
  const navigate = useNavigate();
  const [contactOpen, setContactOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [waBusy, setWaBusy] = useState(false);

  const { data, loading, error, reload } = useAsync(async () => {
    const ad = await getAd(id);
    if (!ad) return null;
    const [seller, store, summary, wa, others] = await Promise.all([
      getProfile(ad.seller_id),
      ad.store_id ? getStoreById(ad.store_id) : Promise.resolve(null),
      sellerSummary(ad.seller_id),
      ad.status === 'active' ? hasWhatsapp(ad.id) : Promise.resolve(false),
      searchAds({ seller: ad.seller_id, limit: 5 }),
    ]);
    return { ad, seller, store, summary, wa, others: others.items.filter((o) => o.id !== ad.id).slice(0, 4) };
  }, [id]);

  useEffect(() => {
    if (id) recordView(id);
  }, [id]);
  useEffect(() => setMessage(t('ad.messagePlaceholder')), [t]);

  if (loading) return <LoadingBlock />;
  if (error) return <div className="container section"><ErrorState onRetry={reload} /></div>;
  if (!data) return <NotFound />;

  const { ad, seller, store, summary, wa, others } = data;
  const isOwner = user?.id === ad.seller_id;
  const images = ad.advertisement_images ?? [];
  const category = ref.category(ad.category_id);
  const url = SITE_URL + adPath(ad);
  const available = ad.status === 'active';

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: ad.title, url });
      else {
        await navigator.clipboard.writeText(url);
        notify(t('common.copied'));
      }
    } catch {
      /* user cancelled */
    }
  };

  const openContact = () => {
    if (!user) return navigate(`/login?next=${encodeURIComponent(adPath(ad))}`);
    if (!canPublish) return navigate(`/verify-phone?next=${encodeURIComponent(adPath(ad))}`);
    setContactOpen(true);
  };

  const send = async () => {
    setSending(true);
    try {
      const conv = await startConversation(ad.id, message);
      navigate(`/account/messages/${conv}`);
    } catch (e) {
      notify(t(errorKey(e)), 'error');
    } finally {
      setSending(false);
    }
  };

  const openWhatsapp = async () => {
    if (!user) return navigate(`/login?next=${encodeURIComponent(adPath(ad))}`);
    setWaBusy(true);
    try {
      const number = await getWhatsapp(ad.id);
      if (number) window.open(whatsappLink(number, t('ad.whatsappMessage', { title: ad.title, url })), '_blank', 'noopener');
      else notify(t('ad.noWhatsapp'), 'info');
    } catch (e) {
      notify(t(errorKey(e)), 'error');
    } finally {
      setWaBusy(false);
    }
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: ad.title,
    description: truncate(ad.description, 500),
    image: images.map((i) => adImageUrl(i.storage_path)),
    category: category?.name_en,
    brand: ad.brand ? { '@type': 'Brand', name: ad.brand } : undefined,
    itemCondition: ad.condition === 'new' ? 'https://schema.org/NewCondition' : 'https://schema.org/UsedCondition',
    offers: {
      '@type': 'Offer',
      price: ad.price,
      priceCurrency: 'EGP',
      availability: available ? 'https://schema.org/InStock' : ad.status === 'sold' ? 'https://schema.org/SoldOut' : 'https://schema.org/Discontinued',
      url,
      areaServed: ref.governorate(ad.governorate_id)?.name_en,
    },
  };

  const specs: [string, string | null | undefined][] = [
    [t('ad.condition'), ad.condition === 'used' && ad.used_condition ? `${t('ad.conditions.used')} – ${t(`ad.usedConditions.${ad.used_condition}`)}` : t(`ad.conditions.${ad.condition}`)],
    [t('ad.category'), [pick(category), pick(ref.subcategory(ad.subcategory_id))].filter(Boolean).join(' › ')],
    [t('ad.location'), [ad.area, locationName(ad.governorate_id, ad.city_id)].filter(Boolean).join(lang === 'ar' ? '، ' : ', ')],
    [t('ad.brand'), ad.brand],
    [t('ad.color'), ad.color],
    [t('ad.dimensions'), ad.dimensions],
    [t('ad.material'), ad.material],
    [t('ad.quantity'), ad.quantity > 1 ? String(ad.quantity) : null],
  ];

  return (
    <div className="container" style={{ paddingTop: 20 }}>
      <Seo
        title={`${ad.title} – ${formatPrice(ad.price, lang)}`}
        description={truncate(ad.description.replace(/\s+/g, ' '), 160)}
        path={adPath(ad)}
        image={adImageUrl(images[0]?.storage_path)}
        type="product"
        noindex={!available}
        jsonLd={jsonLd}
      />
      <nav className="breadcrumbs" aria-label="breadcrumb">
        <Link to="/">{t('nav.home')}</Link><span>/</span>
        {category && <><Link to={`/category/${category.slug}`}>{pick(category)}</Link><span>/</span></>}
        <span aria-current="page">{truncate(ad.title, 50)}</span>
      </nav>

      {ad.status === 'sold' && <div className="alert alert-info" style={{ marginBottom: 16 }}>{t('ad.soldBanner')}</div>}
      {isOwner && ad.status === 'pending' && <div className="alert alert-warning" style={{ marginBottom: 16 }}>{t('ad.pendingBanner')}</div>}
      {isOwner && ad.status === 'rejected' && <div className="alert alert-danger" style={{ marginBottom: 16 }}>{t('ad.rejectedBanner', { reason: ad.rejection_reason ?? '' })}</div>}
      {!['active', 'sold', 'pending', 'rejected'].includes(ad.status) && <div className="alert alert-warning" style={{ marginBottom: 16 }}>{t('ad.unavailableBanner')}</div>}

      <div className="ad-layout">
        <div className="stack">
          <Gallery images={images} title={ad.title} />
          <div className="card">
            <h2 style={{ fontSize: '1.3rem' }}>{t('ad.details')}</h2>
            <dl className="spec-list">
              {specs.filter(([, v]) => v).map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
            <h2 style={{ fontSize: '1.3rem', marginTop: 24 }}>{t('ad.description')}</h2>
            <p className="description">{ad.description}</p>
            {ad.notes && (<><h3>{t('ad.notes')}</h3><p className="description">{ad.notes}</p></>)}
          </div>
        </div>

        <aside className="ad-sidebar">
          <div className="card stack">
            <div className="row-between">
              <span className={`pill ${ad.condition === 'new' ? 'pill-new' : 'pill-used'}`}>{t(`ad.conditions.${ad.condition}`)}</span>
              {isOwner && <StatusPill status={ad.status} />}
            </div>
            <h1 style={{ fontSize: '1.55rem', margin: 0 }}>{ad.title}</h1>
            <div className="ad-price">{formatPrice(ad.price, lang)}</div>
            <div className="small muted stack-sm">
              <span className="row" style={{ gap: 6 }}><MapPin size={15} /> {locationName(ad.governorate_id, ad.city_id)}</span>
              {ad.published_at && <span className="row" style={{ gap: 6 }}><Calendar size={15} /> {t('ad.published')}: {formatDate(ad.published_at, lang)}</span>}
            </div>
            {isOwner ? (
              <>
                <div className="alert alert-info">{t('ad.ownAd')}</div>
                <Link className="btn btn-primary btn-block" to={`/account/ads/${ad.id}/edit`}>{t('ad.manage')}</Link>
              </>
            ) : available ? (
              <>
                <button className="btn btn-primary btn-block btn-lg" onClick={openContact}><MessageCircle size={20} /> {t('ad.contactSeller')}</button>
                {wa && <button className="btn btn-whatsapp btn-block" onClick={openWhatsapp} disabled={waBusy}><Phone size={18} /> {t('ad.whatsappSeller')}</button>}
                {!user && <p className="small muted center mb-0">{t('ad.loginToContact')}</p>}
                {user && !canPublish && <p className="small muted center mb-0">{t('ad.verifyToContact')}</p>}
              </>
            ) : null}
            <div className="row" style={{ justifyContent: 'center' }}>
              <FavoriteButton adId={ad.id} className="btn btn-light btn-sm" />
              <button className="btn btn-light btn-sm" onClick={share}><Share2 size={16} /> {t('ad.shareAd')}</button>
              {!isOwner && <button className="btn btn-light btn-sm" onClick={() => setReportOpen(true)}><Flag size={16} /> {t('common.report')}</button>}
            </div>
          </div>

          {seller && (
            <div className="card stack">
              <span className="label">{t('ad.seller')}</span>
              {store ? (
                <Link to={`/store/${store.slug}`} className="seller-card">
                  <StoreIcon size={36} color="var(--gold)" />
                  <div>
                    <strong className="row" style={{ gap: 6 }}>{store.name} {store.is_verified && <BadgeCheck size={16} color="var(--gold)" />}</strong>
                    <span className="small muted">{t('ad.storeSeller')}</span>
                  </div>
                </Link>
              ) : (
                <Link to={`/seller/${seller.id}`} className="seller-card">
                  <Avatar name={seller.full_name} url={seller.avatar_url} size="md" />
                  <div>
                    <strong>{seller.full_name || '—'}</strong>
                    <div className="small muted">{t('common.memberSince', { date: formatDate(seller.created_at, lang, { month: 'long', year: 'numeric' }) })}</div>
                  </div>
                </Link>
              )}
              <div className="row small">
                {seller.phone_verified && <span className="pill"><ShieldCheck size={13} /> {t('seller.phoneVerified')}</span>}
                {summary.rating_count > 0 && <span className="row" style={{ gap: 4 }}><Stars value={Number(summary.rating_avg)} size={14} /> ({summary.rating_count})</span>}
              </div>
              <Link to={store ? `/store/${store.slug}` : `/seller/${seller.id}`} className="btn btn-outline btn-sm">{store ? t('store.visit') : t('ad.sellerProfile')}</Link>
            </div>
          )}

          <div className="card-flat small">
            <strong className="row" style={{ gap: 6, color: 'var(--green)' }}><ShieldCheck size={16} /> {t('ad.safetyTitle')}</strong>
            <ul style={{ margin: '8px 0 0', paddingInlineStart: 18 }}>
              <li>{t('ad.safety1')}</li>
              <li>{t('ad.safety2')}</li>
              <li>{t('ad.safety3')}</li>
            </ul>
          </div>
        </aside>
      </div>

      {others.length > 0 && (
        <section className="section-sm">
          <div className="section-head"><h2>{t('ad.sellerOther')}</h2></div>
          <AdGrid ads={others} />
        </section>
      )}

      <Modal open={contactOpen} onClose={() => setContactOpen(false)} title={t('ad.contactSeller')}
        footer={<>
          <button className="btn btn-ghost" onClick={() => setContactOpen(false)}>{t('common.cancel')}</button>
          <button className="btn btn-primary" onClick={send} disabled={sending || !message.trim()}>{t('ad.send')}</button>
        </>}>
        <div className="field">
          <label htmlFor="msg">{t('messages.aboutAd', { title: ad.title })}</label>
          <textarea id="msg" className="textarea" maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} />
        </div>
      </Modal>
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} target={{ target_type: 'advertisement', advertisement_id: ad.id }} />
    </div>
  );
}
