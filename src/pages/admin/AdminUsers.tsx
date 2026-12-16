import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Ban, CheckCircle2, ExternalLink, Search as SearchIcon, ShieldCheck } from 'lucide-react';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { listUsers, setRole, setSuspended } from '../../services/admin';
import { useAuth } from '../../contexts/AuthContext';
import type { AdminUserRow, AppRole } from '../../types/models';
import { formatDate, formatNumber } from '../../utils/format';
import { formatEgyptPhone, phoneFromLoginEmail } from '../../utils/phone';
import { errorKey } from '../../utils/errors';

const PAGE_SIZE = 25;

export default function AdminUsers() {
  const { t, lang } = useI18n();
  const { notify } = useToast();
  const { user: me } = useAuth();
  const [sp, setSp] = useSearchParams();
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const query = sp.get('q') ?? '';
  const [q, setQ] = useState(query);
  const { data, loading, error, reload } = useAsync(() => listUsers(query, page, PAGE_SIZE), [query, page]);
  const [suspending, setSuspending] = useState<AdminUserRow | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); notify(t('common.saved')); reload(); } catch (e) { notify(t(errorKey(e)), 'error'); } finally { setBusy(false); }
  };

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    setSp(q.trim() ? { q: q.trim() } : {});
  };

  const total = Number(data?.[0]?.total_count ?? 0);

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('admin.users')}</h1>
      <form className="row" onSubmit={onSearch}>
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('admin.searchUsers')} aria-label={t('admin.searchUsers')} />
        <button className="btn btn-outline"><SearchIcon size={16} /></button>
      </form>
      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : !data?.length ? <EmptyState title={t('common.noResults')} /> : (
        <>
          <p className="small muted">{t('common.results', { count: total })}</p>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('common.name')}</th>
                  <th>{t('common.phone')}</th>
                  <th>{t('common.email')}</th>
                  <th>{t('admin.sellerType')}</th>
                  <th>{t('admin.adsCount')}</th>
                  <th>{t('admin.roles')}</th>
                  <th>{t('admin.joined')}</th>
                  <th>{t('admin.lastSignIn')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {data.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <Link to={`/seller/${u.id}`} target="_blank" className="row" style={{ gap: 4 }}>{u.full_name || '—'} <ExternalLink size={13} /></Link>
                      {u.is_suspended && <div className="small" style={{ color: 'var(--danger)' }}>{t('admin.suspended')}{u.suspended_reason ? `: ${u.suspended_reason}` : ''}</div>}
                    </td>
                    <td dir="ltr">
                      {u.phone ? formatEgyptPhone(`+${u.phone.replace(/^\+/, '')}`) : formatEgyptPhone(phoneFromLoginEmail(u.email)) || '—'}{' '}
                      {u.phone_verified && <ShieldCheck size={14} color="var(--green)" aria-label={t('common.verified')} />}
                    </td>
                    <td dir="ltr">{phoneFromLoginEmail(u.email) ? '—' : u.email ?? '—'}</td>
                    <td>{t(`admin.sellerTypes.${u.seller_type}`)}</td>
                    <td>{formatNumber(Number(u.ads_count), lang)}</td>
                    <td>
                      {u.id === me?.id ? ((u.roles ?? []).map((r) => t(`admin.roleNames.${r}`)).join(', ') || '—') : (
                        <div className="stack-sm" style={{ gap: 4 }}>
                          {(['admin', 'moderator'] as AppRole[]).map((r) => (
                            <label key={r} className="checkbox small" style={{ gap: 6 }}>
                              <input type="checkbox" disabled={busy} checked={(u.roles ?? []).includes(r)}
                                onChange={(e) => run(() => setRole(u.id, r, e.target.checked))} />
                              <span>{t(`admin.roleNames.${r}`)}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </td>
                    <td>{formatDate(u.created_at, lang)}</td>
                    <td>{u.last_sign_in_at ? formatDate(u.last_sign_in_at, lang) : '—'}</td>
                    <td>
                      {u.is_suspended ? (
                        <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => run(() => setSuspended(u.id, false, null))}>
                          <CheckCircle2 size={15} /> {t('admin.reactivate')}
                        </button>
                      ) : !(u.roles ?? []).includes('admin') && (
                        <button className="btn btn-danger-outline btn-sm" disabled={busy} onClick={() => { setSuspending(u); setReason(''); }}>
                          <Ban size={15} /> {t('admin.suspend')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} onChange={(p) => setSp({ ...(query ? { q: query } : {}), page: String(p) })} />
          <p className="small muted">{t('admin.rolesHint')}</p>
        </>
      )}

      <Modal open={!!suspending} title={t('admin.suspend')} onClose={() => setSuspending(null)}
        footer={<>
          <button className="btn btn-ghost" onClick={() => setSuspending(null)}>{t('common.cancel')}</button>
          <button className="btn btn-danger" disabled={busy || reason.trim().length < 3}
            onClick={() => { const u = suspending!; setSuspending(null); run(() => setSuspended(u.id, true, reason.trim())); }}>
            {t('admin.suspend')}
          </button>
        </>}>
        <p>{suspending?.full_name}</p>
        <div className="field">
          <label htmlFor="suspend-reason">{t('admin.suspendReason')}</label>
          <textarea id="suspend-reason" className="textarea" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}
