import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Flag, MapPin, ShieldCheck } from 'lucide-react';
import Seo from '../components/Seo';
import Avatar from '../components/Avatar';
import ReportDialog from '../components/ReportDialog';
import { AdGrid } from '../components/AdCard';
import { EmptyState, ErrorState, LoadingBlock } from '../components/Feedback';
import Pagination from '../components/Pagination';
import { Stars, StarInput } from '../components/StarRating';
import NotFound from './NotFound';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useLocalized } from '../hooks/useLocalized';
import { useAsync } from '../hooks/useAsync';
import { getProfile, reviewableAds, sellerReviews, sellerSummary, submitReview } from '../services/profiles';
import { PAGE_SIZE, searchAds } from '../services/ads';
import { formatDate } from '../utils/format';
import { errorKey } from '../utils/errors';

export function ReviewsBlock({ sellerId }: { sellerId: string }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { notify } = useToast();
  const reviews = useAsync(() => sellerReviews(sellerId), [sellerId]);
  const eligible = useAsync(() => (user ? reviewableAds(sellerId, user.id) : Promise.resolve([])), [sellerId, user?.id]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const target = eligible.data?.[0];

  const submit = async () => {
    if (!user || !target) return;
    setBusy(true);
    try {
      await submitReview({ seller_id: sellerId, reviewer_id: user.id, advertisement_id: target.id, rating, comment: comment.trim() || null });
      notify(t('seller.reviewSubmitted'));
      setComment('');
      eligible.reload();
    } catch (e) {
      notify(t(errorKey(e)), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section-sm">
      <div className="section-head"><h2>{t('seller.reviews')}</h2></div>
      {target && (
        <div className="card stack" style={{ marginBottom: 16 }}>
          <strong>{t('seller.writeReview')}</strong>
          <p className="small muted mb-0">{t('seller.reviewEligible', { title: target.title })}</p>
          <StarInput value={rating} onChange={setRating} />
          <textarea className="textarea" maxLength={2000} placeholder={t('seller.reviewComment')} value={comment} onChange={(e) => setComment(e.target.value)} />
          <div><button className="btn btn-primary" onClick={submit} disabled={busy}>{t('common.submit')}</button></div>
        </div>
      )}
      {reviews.loading ? <LoadingBlock /> : (reviews.data?.length ?? 0) === 0 ? <p className="muted">{t('seller.noReviews')}</p> : (
        <div className="stack">
          {reviews.data!.map((r) => (
            <div key={r.id} className="card" style={{ padding: 18 }}>
              <div className="row-between">
                <span className="row"><Avatar name={r.reviewer?.full_name} url={r.reviewer?.avatar_url} /> <strong>{r.reviewer?.full_name}</strong></span>
                <span className="small muted">{formatDate(r.created_at, lang)}</span>
              </div>
              <Stars value={r.rating} />
              {r.comment && <p className="mb-0" style={{ marginTop: 6 }}>{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
      <p className="small muted" style={{ marginTop: 12 }}>{t('seller.reviewPolicy')}</p>
    </section>
  );
}

export default function SellerProfile() {
  const { id = '' } = useParams();
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { locationName } = useLocalized();
  const [page, setPage] = useState(1);
  const [reportOpen, setReportOpen] = useState(false);
  const profile = useAsync(async () => {
    const p = await getProfile(id);
    return p ? { p, summary: await sellerSummary(id) } : null;
  }, [id]);
  const ads = useAsync(() => searchAds({ seller: id, page }), [id, page]);

  if (profile.loading) return <LoadingBlock />;
  if (profile.error) return <div className="container section"><ErrorState onRetry={profile.reload} /></div>;
  if (!profile.data) return <NotFound />;
  const { p, summary } = profile.data;

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <Seo title={p.full_name} path={`/seller/${id}`} type="profile" />
      <div className="card row" style={{ gap: 20, alignItems: 'center' }}>
        <Avatar name={p.full_name} url={p.avatar_url} size="lg" />
        <div className="grow">
          <h1 style={{ fontSize: '1.7rem', marginBottom: 4 }}>{p.full_name}</h1>
          <div className="row small muted">
            <span>{t('common.memberSince', { date: formatDate(p.created_at, lang, { month: 'long', year: 'numeric' }) })}</span>
            {p.governorate_id && <span className="row" style={{ gap: 4 }}><MapPin size={14} /> {locationName(p.governorate_id, p.city_id)}</span>}
            {p.phone_verified ? <span className="pill"><ShieldCheck size={13} /> {t('seller.phoneVerified')}</span> : <span className="pill">{t('common.notVerified')}</span>}
          </div>
          {p.bio && <p style={{ marginTop: 10 }} className="mb-0">{p.bio}</p>}
        </div>
        <div className="row">
          <div className="stat"><div className="value">{summary.active_ads}</div><div className="label">{t('seller.activeAds')}</div></div>
          <div className="stat"><div className="value">{summary.sold_ads}</div><div className="label">{t('seller.soldAds')}</div></div>
          {summary.rating_count > 0 && <div className="stat"><div className="value">{summary.rating_avg}</div><div className="label">{t('seller.rating')} ({summary.rating_count})</div></div>}
        </div>
        {user && user.id !== id && <button className="btn btn-light btn-sm" onClick={() => setReportOpen(true)}><Flag size={14} /> {t('seller.reportUser')}</button>}
      </div>

      <section className="section-sm">
        <div className="section-head"><h2>{t('seller.activeAds')}</h2></div>
        {ads.loading ? <LoadingBlock /> : (ads.data?.items.length ?? 0) === 0 ? <EmptyState title={t('home.emptySection')} /> : (
          <>
            <AdGrid ads={ads.data!.items} />
            <Pagination page={page} total={ads.data!.total} pageSize={PAGE_SIZE} onChange={setPage} />
          </>
        )}
      </section>
      <ReviewsBlock sellerId={id} />
      <ReportDialog open={reportOpen} onClose={() => setReportOpen(false)} target={{ target_type: 'user', reported_user_id: id }} />
    </div>
  );
}
