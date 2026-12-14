import { useSearchParams } from 'react-router-dom';
import Pagination from '../../components/Pagination';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useAsync } from '../../hooks/useAsync';
import { listAudit } from '../../services/admin';
import { formatDateTime } from '../../utils/format';

const PAGE_SIZE = 50;

function summarize(details: Record<string, unknown>): string {
  const entries = Object.entries(details ?? {});
  const changes = entries
    .filter(([, v]) => v && typeof v === 'object' && 'to' in (v as object))
    .map(([k, v]) => `${k}: ${JSON.stringify((v as { from: unknown }).from)} → ${JSON.stringify((v as { to: unknown }).to)}`);
  if (changes.length) return changes.join('\n');
  const label = details?.title ?? details?.name_en ?? details?.full_name ?? details?.key;
  return label ? String(label) : '';
}

export default function AdminAudit() {
  const { t, lang } = useI18n();
  const [sp, setSp] = useSearchParams();
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const { data, loading, error, reload } = useAsync(() => listAudit(page, PAGE_SIZE), [page]);

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('admin.audit')}</h1>
      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : !data?.rows.length ? <EmptyState title={t('common.noResults')} /> : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('common.date')}</th>
                  <th>{t('admin.adminUser')}</th>
                  <th>{t('admin.action')}</th>
                  <th>{t('admin.entity')}</th>
                  <th>{t('admin.changes')}</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(r.created_at, lang)}</td>
                    <td>{r.admin?.full_name ?? '—'}</td>
                    <td>{r.action}</td>
                    <td>{r.entity_type}<div className="small muted" dir="ltr">{r.entity_id?.slice(0, 8)}</div></td>
                    <td><pre className="small" dir="ltr" style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxWidth: 480, fontFamily: 'inherit' }}>{summarize(r.details)}</pre></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} total={data.total} pageSize={PAGE_SIZE} onChange={(p) => setSp({ page: String(p) })} />
        </>
      )}
    </div>
  );
}
