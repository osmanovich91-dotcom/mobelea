// Admin editors for the hierarchical reference data:
// categories → subcategories, governorates → cities.
import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Pencil, Plus } from 'lucide-react';
import Modal from '../../components/Modal';
import CategoryIcon, { CATEGORY_ICON_NAMES } from '../../components/CategoryIcon';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { useRefData } from '../../contexts/ReferenceDataContext';
import { useAsync } from '../../hooks/useAsync';
import { supabase } from '../../lib/supabase';
import { swapOrder, upsertRef, type RefTable } from '../../services/admin';
import { slugify } from '../../utils/format';
import { errorKey } from '../../utils/errors';

interface Row { id: string; slug: string; name_en: string; name_ar: string; sort_order: number; is_active: boolean; icon?: string | null; [k: string]: unknown }

interface Config {
  title: string;
  parentTable: RefTable;
  childTable: RefTable;
  childFk: string;
  addParent: string;
  addChild: string;
  withIcon?: boolean;
}

async function loadAll(parentTable: RefTable, childTable: RefTable) {
  const [p, c] = await Promise.all([
    supabase.from(parentTable).select('*').order('sort_order').order('name_en'),
    supabase.from(childTable).select('*').order('sort_order').order('name_en'),
  ]);
  if (p.error) throw p.error;
  if (c.error) throw c.error;
  return { parents: p.data as Row[], children: c.data as Row[] };
}

function RefManager({ title, parentTable, childTable, childFk, addParent, addChild, withIcon }: Config) {
  const { t, pick } = useI18n();
  const { notify } = useToast();
  const ref = useRefData();
  const { data, loading, error, reload } = useAsync(() => loadAll(parentTable, childTable), [parentTable]);
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ table: RefTable; row: Partial<Row> } | null>(null);
  const [busy, setBusy] = useState(false);

  const done = async () => { reload(); await ref.reload(); };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); notify(t('common.saved')); await done(); } catch (e) { notify(t(errorKey(e)), 'error'); } finally { setBusy(false); }
  };

  const move = (table: RefTable, list: Row[], i: number, dir: -1 | 1) => {
    const a = list[i];
    const b = list[i + dir];
    if (!a || !b) return;
    // Equal sort_order values would make a swap a no-op, so fall back to index-based ordering.
    const ao = a.sort_order === b.sort_order ? i : a.sort_order;
    const bo = a.sort_order === b.sort_order ? i + dir : b.sort_order;
    run(() => swapOrder(table, { id: a.id, sort_order: ao }, { id: b.id, sort_order: bo }));
  };

  const onSave = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const r = editing.row;
    if (!r.name_en?.trim() || !r.name_ar?.trim()) return;
    const slug = (r.slug?.trim() || slugify(r.name_en)).slice(0, 60);
    const row: Record<string, unknown> = { ...r, name_en: r.name_en.trim(), name_ar: r.name_ar.trim(), slug };
    delete row.created_at;
    delete row.updated_at;
    run(async () => { await upsertRef(editing.table, row); setEditing(null); });
  };

  if (loading) return <LoadingBlock />;
  if (error || !data) return <ErrorState onRetry={reload} />;

  const rowActions = (table: RefTable, list: Row[], i: number) => (
    <div className="row" style={{ gap: 4 }}>
      <button className="icon-btn" disabled={busy || i === 0} onClick={() => move(table, list, i, -1)} aria-label={t('admin.moveUp')}><ArrowUp size={16} /></button>
      <button className="icon-btn" disabled={busy || i === list.length - 1} onClick={() => move(table, list, i, 1)} aria-label={t('admin.moveDown')}><ArrowDown size={16} /></button>
      <button className="icon-btn" onClick={() => setEditing({ table, row: { ...list[i] } })} aria-label={t('common.edit')}><Pencil size={16} /></button>
      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => upsertRef(table, { id: list[i].id, is_active: !list[i].is_active }))}>
        {list[i].is_active ? t('admin.deactivate') : t('admin.activate')}
      </button>
    </div>
  );

  return (
    <div className="stack">
      <div className="row-between">
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{title}</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing({ table: parentTable, row: { name_en: '', name_ar: '', slug: '', is_active: true, sort_order: data.parents.length + 1 } })}>
          <Plus size={16} /> {addParent}
        </button>
      </div>
      <div className="card" style={{ padding: 0 }}>
        {data.parents.map((p, i) => {
          const kids = data.children.filter((c) => c[childFk] === p.id);
          const expanded = open === p.id;
          return (
            <div key={p.id} style={{ borderBottom: '1px solid var(--line)' }}>
              <div className="row-between" style={{ padding: '12px 16px', opacity: p.is_active ? 1 : 0.55 }}>
                <button className="row" style={{ gap: 10, background: 'none', border: 0, cursor: 'pointer', font: 'inherit', color: 'inherit', padding: 0 }}
                  onClick={() => setOpen(expanded ? null : p.id)} aria-expanded={expanded}>
                  {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  {withIcon && <CategoryIcon name={p.icon ?? null} size={22} />}
                  <strong>{pick(p)}</strong>
                  <span className="small muted">({kids.length})</span>
                </button>
                {rowActions(parentTable, data.parents, i)}
              </div>
              {expanded && (
                <div style={{ padding: '0 16px 14px', paddingInlineStart: 44 }} className="stack-sm">
                  {kids.map((c, j) => (
                    <div key={c.id} className="row-between" style={{ opacity: c.is_active ? 1 : 0.55 }}>
                      <span>{pick(c)} <span className="small muted" dir="ltr">/{c.slug}</span></span>
                      {rowActions(childTable, kids, j)}
                    </div>
                  ))}
                  <div>
                    <button className="btn btn-outline btn-sm" onClick={() => setEditing({ table: childTable, row: { [childFk]: p.id, name_en: '', name_ar: '', slug: '', is_active: true, sort_order: kids.length + 1 } })}>
                      <Plus size={15} /> {addChild}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal open={!!editing} title={editing?.row.id ? t('common.edit') : editing?.table === parentTable ? addParent : addChild} onClose={() => setEditing(null)}>
        {editing && (
          <form className="stack" onSubmit={onSave}>
            <div className="field">
              <label htmlFor="ref-en">{t('common.nameEn')} *</label>
              <input id="ref-en" className="input" required value={editing.row.name_en ?? ''} onChange={(e) => setEditing({ ...editing, row: { ...editing.row, name_en: e.target.value } })} />
            </div>
            <div className="field">
              <label htmlFor="ref-ar">{t('common.nameAr')} *</label>
              <input id="ref-ar" className="input" dir="rtl" required value={editing.row.name_ar ?? ''} onChange={(e) => setEditing({ ...editing, row: { ...editing.row, name_ar: e.target.value } })} />
            </div>
            <div className="field">
              <label htmlFor="ref-slug">{t('common.slug')}</label>
              <input id="ref-slug" className="input" dir="ltr" pattern="[a-z0-9\-]+" value={editing.row.slug ?? ''} placeholder={slugify(editing.row.name_en ?? '')}
                onChange={(e) => setEditing({ ...editing, row: { ...editing.row, slug: e.target.value.toLowerCase() } })} />
            </div>
            {withIcon && editing.table === parentTable && (
              <div className="field">
                <label htmlFor="ref-icon">{t('admin.icon')}</label>
                <select id="ref-icon" className="select" value={editing.row.icon ?? ''} onChange={(e) => setEditing({ ...editing, row: { ...editing.row, icon: e.target.value || null } })}>
                  <option value="">—</option>
                  {CATEGORY_ICON_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
            )}
            <label className="checkbox">
              <input type="checkbox" checked={editing.row.is_active ?? true} onChange={(e) => setEditing({ ...editing, row: { ...editing.row, is_active: e.target.checked } })} />
              <span>{t('common.active')}</span>
            </label>
            <div className="row">
              <button className="btn btn-primary" disabled={busy}>{busy ? t('common.saving') : t('common.save')}</button>
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>{t('common.cancel')}</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function AdminCategories() {
  const { t } = useI18n();
  return <RefManager title={t('admin.categories')} parentTable="categories" childTable="subcategories" childFk="category_id"
    addParent={t('admin.addCategory')} addChild={t('admin.addSubcategory')} withIcon />;
}

export function AdminLocations() {
  const { t } = useI18n();
  return <RefManager title={t('admin.locations')} parentTable="governorates" childTable="cities" childFk="governorate_id"
    addParent={t('admin.addGovernorate')} addChild={t('admin.addCity')} />;
}
