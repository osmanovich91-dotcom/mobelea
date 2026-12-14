import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ExternalLink, Search as SearchIcon, Sparkles, Trash2, X } from 'lucide-react';
import Modal, { ConfirmDialog } from '../../components/Modal';
import StatusPill from '../../components/StatusPill';
import Pagination from '../../components/Pagination';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { useLocalized } from '../../hooks/useLocalized';
import { deleteAdAsAdmin, listAdsForAdmin, moderateAd, type AdminAd } from '../../services/admin';
import { adImageUrl } from '../../utils/storage';
import { adPath, formatDate, formatPrice } from '../../utils/format';
import { errorKey } from '../../utils/errors';
import { AD_STATUSES, type AdStatus } from '../../types/models';

const PAGE_SIZE = 20;

export default function AdminAds() {
  const { t, lang } = useI18n();
  const { isAdmin } = useAuth();
  const { notify } = useToast();
  const { categoryName, locationName } = useLocalized();
  const [sp, setSp] = useSearchParams();
  const statusParam = sp.get('status') ?? 'pending';
  const status = statusParam === 'all' ? undefined : (statusParam as AdStatus);
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const query = sp.get('q') ?? '';
  const [q, setQ] = useState(query);
  const { data, loading, error, reload } = useAsync(() => listAdsForAdmin({ status, query, page, pageSize: PAGE_SIZE }), [statusParam, query, page]);
  const [rejecting, setRejecting] = useState<AdminAd | null>(null);
  const [reason, setReason] = useState('');
  const [removing, setRemoving] = useState<AdminAd | null>(null);
  const [busy, setBusy] = useState(false);

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    if (!('page' in patch)) next.delete('page');
    setSp(next);
  };

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      notify(t('account.statusChanged'));
      reload();
    } catch (e) {
      notify(t(errorKey(e)), 'error');
    } finally {
      setBusy(false);
    }
  };

  const onSearch = (e: FormEvent) => { e.preventDefault(); update({ q: q.trim() }); };

  const submitReject = () => {
    if (!rejecting || reason.trim().length < 3) return;
    const ad = rejecting;
    act(async () => {
      await moderateAd(ad.id, { status: 'rejected', rejection_reason: reason.trim() });
      setRejecting(null);
      setReason('');
    });
  };

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('admin.ads')}</h1>
      <div className="chips">
        {['pending', 'all', ...AD_STATUSES.filter((s) => s !== 'pending')].map((s) => (
          <button key={s} className="chip" style={statusParam === s ? { background: 'var(--green)', color: '#fff' } : undefined} onClick={() => update({ status: s === 'pending' ? '' : s })}>
            {s === 'pending' ? t('admin.pendingQueue') : s === 'all' ? t('admin.allAds') : t(`ad.statuses.${s}`)}
          </button>
        ))}
      </div>
      <form className="row" onSubmit={onSearch}>
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} aria-label={t('common.search')} />
        <button className="btn btn-outline"><SearchIcon size={16} /></button>
      </form>

      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : !data?.rows.length ? (
        <EmptyState title={t('common.noResults')} />
      ) : (
        <>
          <p className="small muted">{t('common.results', { count: data.total })}</p>
          <div className="stack-sm">
            {data.rows.map((ad) => {
              const imgs = [...(ad.advertisement_images ?? [])].sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.position - b.position);
              const img = adImageUrl(imgs[0]?.storage_path, 300);
              return (
                <div key={ad.id} className="my-ad">
                  {img ? <img src={img} alt="" loading="lazy" /> : <div className="ph" />}
                  <div style={{ minWidth: 0 }} className="stack-sm">
                    <div className="row" style={{ gap: 8 }}>
                      <StatusPill status={ad.status} />
                      {ad.is_featured && <span className="pill pill-gold">{t('admin.feature')}</span>}
                      <span className="small muted">{formatDate(ad.created_at, lang)}</span>
                    </div>
                    <strong>{ad.title}</strong>
                    <span className="small muted">
                      {formatPrice(ad.price, lang)} · {categoryName(ad.category_id)} · {locationName(ad.governorate_id, ad.city_id)} · {ad.seller?.full_name ?? '—'}
                    </span>
                    <p className="small" style={{ margin: 0, whiteSpace: 'pre-line', maxHeight: 72, overflow: 'hidden' }}>{ad.description}</p>
                    {ad.rejection_reason && <span className="small" style={{ color: 'var(--danger)' }}>{ad.rejection_reason}</span>}
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <Link to={adPath(ad)} target="_blank" className="btn btn-ghost btn-sm"><ExternalLink size={15} /> {t('admin.viewTarget')}</Link>
                      {ad.status !== 'active' && ad.status !== 'sold' && (
                        <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(() => moderateAd(ad.id, { status: 'active', rejection_reason: null }))}>
                          <Check size={15} /> {t('admin.approve')}
                        </button>
                      )}
                      {['pending', 'active', 'paused'].includes(ad.status) && (
                        <button className="btn btn-danger-outline btn-sm" disabled={busy} onClick={() => { setRejecting(ad); setReason(''); }}>
                          <X size={15} /> {t('admin.reject')}
                        </button>
                      )}
                      {ad.status === 'active' && (
                        <button className="btn btn-outline btn-sm" disabled={busy}
                          onClick={() => act(() => moderateAd(ad.id, ad.is_featured
                            ? { is_featured: false, featured_until: null }
                            : { is_featured: true, featured_until: new Date(Date.now() + 30 * 864e5).toISOString() }))}>
                          <Sparkles size={15} /> {ad.is_featured ? t('admin.unfeature') : t('admin.feature')}
                        </button>
                      )}
                      {isAdmin && (
                        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setRemoving(ad)}><Trash2 size={15} /> {t('admin.remove')}</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <Pagination page={page} total={data.total} pageSize={PAGE_SIZE} onChange={(p) => update({ page: String(p) })} />
        </>
      )}

      <Modal open={!!rejecting} title={t('admin.reject')} onClose={() => setRejecting(null)}
        footer={<>
          <button className="btn btn-ghost" onClick={() => setRejecting(null)}>{t('common.cancel')}</button>
          <button className="btn btn-danger" disabled={busy || reason.trim().length < 3} onClick={submitReject}>{t('admin.reject')}</button>
        </>}>
        <div className="field">
          <label htmlFor="reject-reason">{t('admin.rejectReason')}</label>
          <textarea id="reject-reason" className="textarea" rows={4} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Modal>

      <ConfirmDialog open={!!removing} title={t('admin.remove')} body={t('account.deleteConfirm')} confirmLabel={t('common.yesDelete')} danger
        onClose={() => setRemoving(null)}
        onConfirm={() => { const ad = removing!; setRemoving(null); act(() => deleteAdAsAdmin(ad.id)); }} />
    </div>
  );
}
