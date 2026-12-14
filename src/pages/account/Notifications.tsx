import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, CheckCircle2, Clock, Heart, MessageCircle, ShieldCheck, Star, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import Seo from '../../components/Seo';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useCounts } from '../../contexts/CountsContext';
import { useAsync } from '../../hooks/useAsync';
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../../services/notifications';
import { formatRelative } from '../../utils/format';
import type { Notification } from '../../types/models';

const ICONS: Record<string, ReactNode> = {
  message: <MessageCircle size={20} />,
  ad_approved: <CheckCircle2 size={20} />,
  ad_rejected: <XCircle size={20} />,
  ad_expired: <Clock size={20} />,
  ad_sold: <Heart size={20} />,
  review: <Star size={20} />,
  account_verified: <ShieldCheck size={20} />,
};

export default function Notifications() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { refresh } = useCounts();
  const navigate = useNavigate();
  const { data, loading, error, reload, setData } = useAsync(() => listNotifications(user!.id), [user?.id]);

  const open = async (n: Notification) => {
    if (!n.is_read) {
      setData((list) => list?.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      await markNotificationRead(n.id);
      refresh();
    }
    if (n.link?.startsWith('/')) navigate(n.link);
  };

  const markAll = async () => {
    await markAllNotificationsRead(user!.id);
    setData((list) => list?.map((x) => ({ ...x, is_read: true })));
    refresh();
  };

  const hasUnread = (data ?? []).some((n) => !n.is_read);

  return (
    <div className="stack">
      <Seo title={t('notifications.title')} noindex />
      <div className="row-between">
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('notifications.title')}</h1>
        {hasUnread && <button className="btn btn-outline btn-sm" onClick={markAll}><CheckCheck size={16} /> {t('account.markAllRead')}</button>}
      </div>
      {loading ? <LoadingBlock /> : error ? <ErrorState onRetry={reload} /> : !data?.length ? (
        <EmptyState icon={<Bell />} title={t('account.noNotifications')} />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {data.map((n) => (
            <button key={n.id} type="button" className={`notif${n.is_read ? '' : ' unread'}`}
              style={{ width: '100%', textAlign: 'start', border: 0, borderBottom: '1px solid var(--line)', cursor: n.link ? 'pointer' : 'default', font: 'inherit', color: 'inherit' }}
              onClick={() => open(n)}>
              <span className="notif-icon">{ICONS[n.type] ?? <Bell size={20} />}</span>
              <span className="stack-sm" style={{ gap: 4, minWidth: 0 }}>
                <strong>{lang === 'ar' ? n.title_ar : n.title_en}</strong>
                {(lang === 'ar' ? n.body_ar : n.body_en) && <span className="muted">{lang === 'ar' ? n.body_ar : n.body_en}</span>}
                <span className="small muted">{formatRelative(n.created_at, lang)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
