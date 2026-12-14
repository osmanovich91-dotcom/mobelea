import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, MessageCircle, Pause, Pencil, Play, Plus, RefreshCw, Send, Sofa, Trash2 } from 'lucide-react';
import Seo from '../../components/Seo';
import Modal, { ConfirmDialog } from '../../components/Modal';
import StatusPill from '../../components/StatusPill';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { buyerCandidates, deleteAd, listMyAds, renewAd, setAdStatus } from '../../services/ads';
import { adImageUrl } from '../../utils/storage';
import { adPath, formatDate, formatNumber, formatPrice } from '../../utils/format';
import { errorKey } from '../../utils/errors';
import { AD_STATUSES, type Advertisement, type AdStatus } from '../../types/models';

export default function MyAds() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { notify } = useToast();
  const [sp, setSp] = useSearchParams();
  const filter = (sp.get('status') as AdStatus | null) ?? undefined;
  const { data, loading, error, reload } = useAsync(() => listMyAds(user!.id), [user?.id]);
  const [toDelete, setToDelete] = useState<Advertisement | null>(null);
  const [selling, setSelling] = useState<Advertisement | null>(null);
  const [buyers, setBuyers] = useState<{ user_id: string; full_name: string }[]>([]);
  const [buyer, setBuyer] = useState('');
  const [busy, setBusy] = useState(false);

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

  const openSold = async (ad: Advertisement) => {
    setSelling(ad);
    setBuyer('');
    setBuyers(await buyerCandidates(ad.id).catch(() => []));
  };

  const list = (data ?? []).filter((a) => !filter || a.status === filter);
  const counts = Object.fromEntries(AD_STATUSES.map((s) => [s, (data ?? []).filter((a) => a.status === s).length]));

  return (
    <div className="stack">
      <Seo title={t('account.myAds')} noindex />
      <div className="row-between">
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('account.myAds')}</h1>
        <Link to="/sell" className="btn btn-gold btn-sm"><Plus size={16} /> {t('account.addAd')}</Link>
      </div>
      <div className="chips">
        <button className="chip" style={!filter ? { background: 'var(--green)', color: '#fff' } : undefined} onClick={() => setSp({})}>{t('account.filterAll')} ({data?.length ?? 0})</button>
        {AD_STATUSES.filter((s) => counts[s] > 0).map((s) => (
          <button key={s} className="chip" style={filter === s ? { background: 'var(--green)', color: '#fff' } : undefined} onClick={() => setSp({ status: s })}>
            {t(`ad.statuses.${s}`)} ({counts[s]})
          </button>
        ))}
      </div>
      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : list.length === 0 ? (
        <EmptyState title={t('account.noAds')} action={<Link to="/sell" className="btn btn-gold">{t('nav.sell')}</Link>} />
      ) : (
        <div className="stack-sm">
          {list.map((ad) => {
            const img = adImageUrl(ad.advertisement_images?.[0]?.storage_path, 300);
            return (
              <div key={ad.id} className="my-ad">
                {img ? <img src={img} alt="" loading="lazy" /> : <div className="ph" style={{ display: 'grid', placeItems: 'center' }}><Sofa color="var(--beige)" /></div>}
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <StatusPill status={ad.status} />
                    {ad.expires_at && ['active', 'paused'].includes(ad.status) && <span className="small muted">{t('account.expiresOn', { date: formatDate(ad.expires_at, lang) })}</span>}
                  </div>
                  <Link to={adPath(ad)} style={{ fontWeight: 600, display: 'block', marginTop: 4 }}>{ad.title}</Link>
                  <div className="row small muted" style={{ gap: 14 }}>
                    <strong style={{ color: 'var(--green)' }}>{formatPrice(ad.price, lang)}</strong>
                    <span className="row" style={{ gap: 4 }}><Eye size={14} /> {formatNumber(ad.view_count, lang)}</span>
                    <span className="row" style={{ gap: 4 }}><MessageCircle size={14} /> {formatNumber(ad.contact_count, lang)}</span>
                  </div>
                  {ad.status === 'rejected' && ad.rejection_reason && <p className="small mb-0" style={{ color: 'var(--danger)' }}>{ad.rejection_reason}</p>}
                </div>
                <div className="actions">
                  {ad.status !== 'sold' && <Link className="btn btn-light btn-sm" to={`/account/ads/${ad.id}/edit`}><Pencil size={14} /> {t('account.adActions.edit')}</Link>}
                  {ad.status === 'draft' && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(() => setAdStatus(ad.id, 'pending'))}><Send size={14} /> {t('account.adActions.submit')}</button>}
                  {ad.status === 'active' && <button className="btn btn-light btn-sm" disabled={busy} onClick={() => act(() => setAdStatus(ad.id, 'paused'))}><Pause size={14} /> {t('account.adActions.pause')}</button>}
                  {ad.status === 'paused' && <button className="btn btn-light btn-sm" disabled={busy} onClick={() => act(() => setAdStatus(ad.id, 'active'))}><Play size={14} /> {t('account.adActions.activate')}</button>}
                  {['active', 'paused', 'expired'].includes(ad.status) && <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => openSold(ad)}><CheckCircle2 size={14} /> {t('account.adActions.markSold')}</button>}
                  {ad.status === 'expired' && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(() => renewAd(ad.id))}><RefreshCw size={14} /> {t('account.adActions.renew')}</button>}
                  <button className="btn btn-danger-outline btn-sm" disabled={busy} onClick={() => setToDelete(ad)} aria-label={t('account.adActions.delete')}><Trash2 size={14} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog open={!!toDelete} title={t('common.areYouSure')} body={t('account.deleteConfirm')} danger busy={busy} confirmLabel={t('common.yesDelete')}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && act(async () => { await deleteAd(toDelete); setToDelete(null); })} />

      <Modal open={!!selling} title={t('account.soldDialogTitle')} onClose={() => setSelling(null)}
        footer={<>
          <button className="btn btn-ghost" onClick={() => setSelling(null)}>{t('common.cancel')}</button>
          <button className="btn btn-primary" disabled={busy} onClick={() => selling && act(async () => {
            await setAdStatus(selling.id, 'sold', { sold_to_user_id: buyer || null });
            setSelling(null);
          })}>{t('common.confirm')}</button>
        </>}>
        <p>{t('account.soldDialogBody')}</p>
        <div className="stack-sm">
          <label className="checkbox"><input type="radio" name="buyer" checked={buyer === ''} onChange={() => setBuyer('')} /> {t('account.soldToUnknown')}</label>
          {buyers.map((b) => (
            <label key={b.user_id} className="checkbox"><input type="radio" name="buyer" checked={buyer === b.user_id} onChange={() => setBuyer(b.user_id)} /> {b.full_name || '—'}</label>
          ))}
        </div>
      </Modal>
    </div>
  );
}
