import { Link } from 'react-router-dom';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useAsync } from '../../hooks/useAsync';
import { dashboardStats, timeseries } from '../../services/admin';
import { formatDate, formatNumber } from '../../utils/format';

const STAT_KEYS: { key: string; to?: string; attention?: boolean }[] = [
  { key: 'users_total', to: '/admin/users' },
  { key: 'users_verified' },
  { key: 'ads_total', to: '/admin/ads?status=all' },
  { key: 'ads_active', to: '/admin/ads?status=active' },
  { key: 'ads_pending', to: '/admin/ads', attention: true },
  { key: 'ads_sold', to: '/admin/ads?status=sold' },
  { key: 'sellers_individual' },
  { key: 'stores_total', to: '/admin/stores' },
  { key: 'reports_ads_open', to: '/admin/reports', attention: true },
  { key: 'reports_users_open', to: '/admin/reports', attention: true },
  { key: 'reviews_pending', to: '/admin/reviews', attention: true },
  { key: 'users_suspended' },
];

export default function Dashboard() {
  const { t, lang } = useI18n();
  const stats = useAsync(dashboardStats, []);
  const series = useAsync(() => timeseries(30), []);

  if (stats.loading) return <LoadingBlock />;
  if (stats.error || !stats.data) return <ErrorState onRetry={stats.reload} />;
  const s = stats.data;
  const totals = (series.data ?? []).reduce(
    (acc, d) => ({ registrations: acc.registrations + d.registrations, listings: acc.listings + d.listings, sold: acc.sold + d.sold, messages: acc.messages + d.messages }),
    { registrations: 0, listings: 0, sold: 0, messages: 0 },
  );
  const recent = [...(series.data ?? [])].reverse().slice(0, 14);

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('admin.dashboard')}</h1>
      <div className="stat-grid">
        {STAT_KEYS.map(({ key, to, attention }) => {
          const value = Number(s[key] ?? 0);
          const body = (
            <>
              <div className="value">{formatNumber(value, lang)}</div>
              <div className="label">{t(`admin.stats.${key}`)}</div>
            </>
          );
          const cls = `stat${attention && value > 0 ? ' attention' : ''}`;
          return to ? <Link key={key} to={to} className={cls} style={{ textDecoration: 'none' }}>{body}</Link> : <div key={key} className={cls}>{body}</div>;
        })}
      </div>

      <h2 style={{ fontSize: '1.2rem', margin: '12px 0 0' }}>{t('admin.activity')}</h2>
      {series.loading ? <LoadingBlock /> : series.error ? <ErrorState onRetry={series.reload} /> : (
        <>
          <div className="stat-grid">
            {(['registrations', 'listings', 'sold', 'messages'] as const).map((k) => (
              <div key={k} className="stat">
                <div className="value">{formatNumber(totals[k], lang)}</div>
                <div className="label">{t(k === 'messages' ? 'admin.messagesCount' : `admin.${k}`)}</div>
              </div>
            ))}
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('common.date')}</th>
                  <th>{t('admin.registrations')}</th>
                  <th>{t('admin.listings')}</th>
                  <th>{t('admin.sold')}</th>
                  <th>{t('admin.messagesCount')}</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((d) => (
                  <tr key={d.day}>
                    <td>{formatDate(d.day, lang)}</td>
                    <td>{formatNumber(d.registrations, lang)}</td>
                    <td>{formatNumber(d.listings, lang)}</td>
                    <td>{formatNumber(d.sold, lang)}</td>
                    <td>{formatNumber(d.messages, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
