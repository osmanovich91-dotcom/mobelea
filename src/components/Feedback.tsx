import type { ReactNode } from 'react';
import { AlertCircle, PackageOpen } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';

export function Spinner({ small = false }: { small?: boolean }) {
  return <span className={`spinner${small ? ' spinner-sm' : ''}`} role="status" aria-label="loading" />;
}

export function LoadingBlock() {
  return (
    <div className="loading-block">
      <Spinner />
    </div>
  );
}

export function SkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="ad-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton skeleton-card" />
      ))}
    </div>
  );
}

export function EmptyState({ title, body, action, icon }: { title: string; body?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="empty-state">
      {icon ?? <PackageOpen size={48} />}
      <h3>{title}</h3>
      {body && <p className="muted">{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  const { t } = useI18n();
  return (
    <div className="empty-state" role="alert">
      <AlertCircle size={44} color="#9f1d1d" />
      <h3>{t('common.errorTitle')}</h3>
      <p className="muted">{message ?? t('common.errorBody')}</p>
      {onRetry && (
        <button className="btn btn-outline" onClick={onRetry}>
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}
