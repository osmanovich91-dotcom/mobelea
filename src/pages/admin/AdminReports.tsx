import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, MessageSquare } from 'lucide-react';
import Modal from '../../components/Modal';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { listReports, reportedMessage, updateReport } from '../../services/admin';
import { formatDateTime } from '../../utils/format';
import { errorKey } from '../../utils/errors';
import type { Report, ReportStatus } from '../../types/models';

const STATUSES: ReportStatus[] = ['open', 'reviewing', 'resolved', 'dismissed'];

function targetLink(r: Report): string | null {
  if (r.target_type === 'advertisement' && r.advertisement_id) return `/ad/${r.advertisement_id}`;
  if (r.target_type === 'user' && r.reported_user_id) return `/seller/${r.reported_user_id}`;
  return null;
}

export default function AdminReports() {
  const { t, lang } = useI18n();
  const { notify } = useToast();
  const [status, setStatus] = useState<ReportStatus | ''>('open');
  const { data, loading, error, reload } = useAsync(() => listReports(status), [status]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ body: string | null; sender_name: string | null; created_at: string } | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const save = async (r: Report, next?: ReportStatus) => {
    setBusy(true);
    try {
      await updateReport(r.id, { ...(next ? { status: next } : {}), admin_note: (notes[r.id] ?? r.admin_note ?? '').trim() || null });
      notify(t('common.saved'));
      reload();
    } catch (e) {
      notify(t(errorKey(e)), 'error');
    } finally {
      setBusy(false);
    }
  };

  const showMessage = async (r: Report) => {
    try { setMsg(await reportedMessage(r.id)); } catch (e) { notify(t(errorKey(e)), 'error'); }
  };

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('admin.reports')}</h1>
      <div className="chips">
        {(['', ...STATUSES] as const).map((s) => (
          <button key={s || 'all'} className="chip" style={status === s ? { background: 'var(--green)', color: '#fff' } : undefined} onClick={() => setStatus(s)}>
            {s ? t(`admin.reportStatuses.${s}`) : t('common.all')}
          </button>
        ))}
      </div>
      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : !data?.length ? <EmptyState title={t('common.noResults')} /> : (
        <div className="stack-sm">
          {data.map((r) => {
            const link = targetLink(r);
            return (
              <div key={r.id} className="card stack-sm">
                <div className="row-between">
                  <span className="row" style={{ gap: 8 }}>
                    <span className="pill">{t(`admin.targets.${r.target_type}`)}</span>
                    <strong>{t(`report.reasons.${r.reason}`)}</strong>
                  </span>
                  <span className="small muted">{t(`admin.reportStatuses.${r.status}`)} · {formatDateTime(r.created_at, lang)}</span>
                </div>
                {r.details && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{r.details}</p>}
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {link && <Link to={link} target="_blank" className="btn btn-ghost btn-sm"><ExternalLink size={15} /> {t('admin.viewTarget')}</Link>}
                  {r.target_type === 'message' && <button className="btn btn-ghost btn-sm" onClick={() => showMessage(r)}><MessageSquare size={15} /> {t('admin.reportedMessage')}</button>}
                  {r.target_type === 'review' && <Link to="/admin/reviews" className="btn btn-ghost btn-sm"><ExternalLink size={15} /> {t('admin.reviews')}</Link>}
                  <Link to={`/seller/${r.reporter_id}`} target="_blank" className="btn btn-ghost btn-sm">{t('admin.reporter')}</Link>
                </div>
                <div className="field">
                  <label htmlFor={`note-${r.id}`}>{t('admin.adminNote')}</label>
                  <textarea id={`note-${r.id}`} className="textarea" rows={2} maxLength={1000} value={notes[r.id] ?? r.admin_note ?? ''}
                    onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                </div>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {r.status === 'open' && <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => save(r, 'reviewing')}>{t('admin.reviewing')}</button>}
                  {r.status !== 'resolved' && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => save(r, 'resolved')}>{t('admin.resolve')}</button>}
                  {r.status !== 'dismissed' && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => save(r, 'dismissed')}>{t('admin.dismiss')}</button>}
                  <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => save(r)}>{t('common.save')}</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={msg !== undefined} title={t('admin.reportedMessage')} onClose={() => setMsg(undefined)}>
        {msg ? (
          <div className="stack-sm">
            <strong>{msg.sender_name ?? '—'}</strong>
            <span className="small muted">{formatDateTime(msg.created_at, lang)}</span>
            <p style={{ whiteSpace: 'pre-line' }}>{msg.body ?? '—'}</p>
          </div>
        ) : <p>{t('common.notFound')}</p>}
      </Modal>
    </div>
  );
}
