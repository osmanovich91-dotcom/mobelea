import { useI18n } from '../contexts/I18nContext';
import type { AdStatus } from '../types/models';

export default function StatusPill({ status }: { status: AdStatus }) {
  const { t } = useI18n();
  return <span className={`pill pill-status-${status}`}>{t(`ad.statuses.${status}`)}</span>;
}
