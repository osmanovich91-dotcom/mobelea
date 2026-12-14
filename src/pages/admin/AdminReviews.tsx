import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { Stars } from '../../components/StarRating';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { listReviews, moderateReview } from '../../services/admin';
import { formatDateTime } from '../../utils/format';
import { errorKey } from '../../utils/errors';
import type { ReviewStatus } from '../../types/models';

const STATUSES: ReviewStatus[] = ['pending', 'approved', 'rejected'];

export default function AdminReviews() {
  const { t, lang } = useI18n();
  const { notify } = useToast();
  const [status, setStatus] = useState<ReviewStatus | ''>('pending');
  const { data, loading, error, reload } = useAsync(() => listReviews(status), [status]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const decide = async (id: string, next: ReviewStatus) => {
    setBusy(true);
    try {
      await moderateReview(id, next, notes[id]?.trim() || null);
      notify(t('common.saved'));
      reload();
    } catch (e) {
      notify(t(errorKey(e)), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('admin.reviews')}</h1>
      <div className="chips">
        {(['', ...STATUSES] as const).map((s) => (
          <button key={s || 'all'} className="chip" style={status === s ? { background: 'var(--green)', color: '#fff' } : undefined} onClick={() => setStatus(s)}>
            {s ? t(`admin.reviewStatuses.${s}`) : t('common.all')}
          </button>
        ))}
      </div>
      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : !data?.length ? <EmptyState title={t('common.noResults')} /> : (
        <div className="stack-sm">
          {data.map((r) => (
            <div key={r.id} className="card stack-sm">
              <div className="row-between">
                <Stars value={r.rating} />
                <span className="small muted">{t(`admin.reviewStatuses.${r.status}`)} · {formatDateTime(r.created_at, lang)}</span>
              </div>
              <span className="small">
                <Link to={`/seller/${r.reviewer_id}`} target="_blank">{r.reviewer?.full_name ?? '—'}</Link>
                {' → '}
                <Link to={`/seller/${r.seller_id}`} target="_blank">{r.seller?.full_name ?? '—'}</Link>
                {r.advertisement && <> · <Link to={`/ad/${r.advertisement_id}`} target="_blank">{r.advertisement.title}</Link></>}
              </span>
              {r.comment && <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{r.comment}</p>}
              <div className="field">
                <label htmlFor={`rn-${r.id}`}>{t('admin.adminNote')}</label>
                <input id={`rn-${r.id}`} className="input" maxLength={500} value={notes[r.id] ?? r.moderation_note ?? ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
              </div>
              <div className="row" style={{ gap: 6 }}>
                {r.status !== 'approved' && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => decide(r.id, 'approved')}><Check size={15} /> {t('admin.approve')}</button>}
                {r.status !== 'rejected' && <button className="btn btn-danger-outline btn-sm" disabled={busy} onClick={() => decide(r.id, 'rejected')}><X size={15} /> {t('admin.reject')}</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
