import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';

export default function Pagination({ page, total, pageSize, onChange }: { page: number; total: number; pageSize: number; onChange: (p: number) => void }) {
  const { t } = useI18n();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const nums: number[] = [];
  for (let p = Math.max(1, page - 2); p <= Math.min(pages, page + 2); p++) nums.push(p);
  return (
    <nav className="pagination" aria-label="pagination">
      <button className="btn btn-light btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('common.previous')}>
        <ChevronLeft size={16} className="flip-rtl" />
      </button>
      {nums[0] > 1 && <button className="btn btn-light btn-sm" onClick={() => onChange(1)}>1</button>}
      {nums[0] > 2 && <span className="muted">…</span>}
      {nums.map((p) => (
        <button key={p} className="btn btn-light btn-sm" aria-current={p === page ? 'page' : undefined} onClick={() => onChange(p)}>
          {p}
        </button>
      ))}
      {nums[nums.length - 1] < pages - 1 && <span className="muted">…</span>}
      {nums[nums.length - 1] < pages && <button className="btn btn-light btn-sm" onClick={() => onChange(pages)}>{pages}</button>}
      <button className="btn btn-light btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label={t('common.next')}>
        <ChevronRight size={16} className="flip-rtl" />
      </button>
      <span className="small muted">{t('common.page', { page, total: pages })}</span>
    </nav>
  );
}
