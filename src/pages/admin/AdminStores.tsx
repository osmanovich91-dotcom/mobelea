import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ExternalLink } from 'lucide-react';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { listAllStores, updateStoreFlags } from '../../services/admin';
import { publicUrl } from '../../utils/storage';
import { formatDate } from '../../utils/format';
import { errorKey } from '../../utils/errors';
import type { Store } from '../../types/models';

export default function AdminStores() {
  const { t, lang } = useI18n();
  const { notify } = useToast();
  const { data, loading, error, reload } = useAsync(listAllStores, []);
  const [busy, setBusy] = useState(false);

  const flag = async (s: Store, patch: Partial<Pick<Store, 'is_verified' | 'is_featured' | 'is_active'>>) => {
    setBusy(true);
    try { await updateStoreFlags(s.id, patch); notify(t('common.saved')); reload(); } catch (e) { notify(t(errorKey(e)), 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('admin.stores')}</h1>
      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : !data?.length ? <EmptyState title={t('store.noStores')} /> : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t('store.name')}</th>
                <th>{t('common.status')}</th>
                <th>{t('admin.joined')}</th>
                <th>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((s) => {
                const logo = publicUrl(s.logo_url, 'store-media');
                return (
                  <tr key={s.id}>
                    <td>
                      <Link to={`/store/${s.slug}`} target="_blank" className="row" style={{ gap: 8 }}>
                        {logo && <img src={logo} alt="" className="thumb-sm" style={{ width: 40, height: 40 }} />}
                        {s.name} {s.is_verified && <BadgeCheck size={15} color="var(--gold)" />} <ExternalLink size={13} />
                      </Link>
                    </td>
                    <td className="small">
                      {s.is_active ? t('common.active') : t('common.inactive')}
                      {s.is_featured && <> · {t('admin.feature')}</>}
                    </td>
                    <td>{formatDate(s.created_at, lang)}</td>
                    <td>
                      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                        <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => flag(s, { is_verified: !s.is_verified })}>
                          {s.is_verified ? t('admin.unverifyStore') : t('admin.verifyStore')}
                        </button>
                        <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => flag(s, { is_featured: !s.is_featured })}>
                          {s.is_featured ? t('admin.unfeature') : t('admin.feature')}
                        </button>
                        <button className={`btn btn-sm ${s.is_active ? 'btn-danger-outline' : 'btn-primary'}`} disabled={busy} onClick={() => flag(s, { is_active: !s.is_active })}>
                          {s.is_active ? t('admin.deactivate') : t('admin.activate')}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
