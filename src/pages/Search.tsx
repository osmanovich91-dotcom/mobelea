import { useEffect, useState, type FormEvent } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, SlidersHorizontal, X } from 'lucide-react';
import Seo from '../components/Seo';
import { AdGrid } from '../components/AdCard';
import { EmptyState, ErrorState, SkeletonGrid } from '../components/Feedback';
import Pagination from '../components/Pagination';
import { CategorySelect, LocationSelect } from '../components/Selects';
import { useI18n } from '../contexts/I18nContext';
import { useRefData } from '../contexts/ReferenceDataContext';
import { useAsync } from '../hooks/useAsync';
import { PAGE_SIZE, searchAds, type SearchParams } from '../services/ads';
import { formatNumber } from '../utils/format';
import { USED_CONDITIONS, type AdCondition, type SellerType, type UsedCondition } from '../types/models';

const SORTS = ['newest', 'oldest', 'price_asc', 'price_desc', 'relevance'] as const;

export default function Search() {
  const { t, pick, lang } = useI18n();
  const ref = useRefData();
  const { slug } = useParams();
  const [sp, setSp] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const slugCategory = slug ? ref.categoryBySlug(slug) : undefined;
  const categoryId = slugCategory?.id ?? sp.get('category') ?? '';
  const num = (k: string) => (sp.get(k) && !Number.isNaN(Number(sp.get(k))) ? Number(sp.get(k)) : undefined);

  const params: SearchParams = {
    q: sp.get('q') ?? undefined,
    category: categoryId || undefined,
    subcategory: sp.get('subcategory') ?? undefined,
    condition: (sp.get('condition') as AdCondition) || undefined,
    usedCondition: (sp.get('used') as UsedCondition) || undefined,
    minPrice: num('min'),
    maxPrice: num('max'),
    governorate: sp.get('governorate') ?? undefined,
    city: sp.get('city') ?? undefined,
    sellerType: (sp.get('seller') as SellerType) || undefined,
    withinDays: num('days'),
    featuredOnly: sp.get('featured') === '1',
    sort: (SORTS as readonly string[]).includes(sp.get('sort') ?? '') ? (sp.get('sort') as SearchParams['sort']) : undefined,
    page: Math.max(1, num('page') ?? 1),
  };
  const key = JSON.stringify(params);
  const { data, loading, error, reload } = useAsync(() => searchAds(params), [key]);

  // Local keyword / price inputs (applied on submit)
  const [q, setQ] = useState(params.q ?? '');
  const [min, setMin] = useState(sp.get('min') ?? '');
  const [max, setMax] = useState(sp.get('max') ?? '');
  useEffect(() => {
    setQ(sp.get('q') ?? '');
    setMin(sp.get('min') ?? '');
    setMax(sp.get('max') ?? '');
  }, [sp]);

  const update = (patch: Record<string, string | undefined>, keepPage = false) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!keepPage) next.delete('page');
    setSp(next);
  };

  const submitText = (e: FormEvent) => {
    e.preventDefault();
    update({ q: q.trim() || undefined, min: min || undefined, max: max || undefined });
    setFiltersOpen(false);
  };

  const reset = () => {
    setSp(new URLSearchParams());
    setFiltersOpen(false);
  };

  const title = params.q ? t('search.titleFor', { q: params.q }) : slugCategory ? pick(slugCategory) : t('search.title');

  const chips: { label: string; clear: Record<string, undefined> }[] = [];
  if (params.q) chips.push({ label: `"${params.q}"`, clear: { q: undefined } });
  if (!slug && params.category) chips.push({ label: pick(ref.category(params.category)), clear: { category: undefined, subcategory: undefined } });
  if (params.subcategory) chips.push({ label: pick(ref.subcategory(params.subcategory)), clear: { subcategory: undefined } });
  if (params.condition) chips.push({ label: t(`ad.conditions.${params.condition}`), clear: { condition: undefined, used: undefined } });
  if (params.usedCondition) chips.push({ label: t(`ad.usedConditions.${params.usedCondition}`), clear: { used: undefined } });
  if (params.governorate) chips.push({ label: pick(ref.governorate(params.governorate)), clear: { governorate: undefined, city: undefined } });
  if (params.city) chips.push({ label: pick(ref.city(params.city)), clear: { city: undefined } });
  if (params.minPrice !== undefined) chips.push({ label: `≥ ${formatNumber(params.minPrice, lang)}`, clear: { min: undefined } });
  if (params.maxPrice !== undefined) chips.push({ label: `≤ ${formatNumber(params.maxPrice, lang)}`, clear: { max: undefined } });
  if (params.sellerType) chips.push({ label: t(params.sellerType === 'store' ? 'ad.storeSeller' : 'ad.individualSeller'), clear: { seller: undefined } });
  if (params.withinDays) chips.push({ label: t(params.withinDays === 1 ? 'search.last24h' : params.withinDays === 7 ? 'search.last7d' : 'search.last30d'), clear: { days: undefined } });
  if (params.featuredOnly) chips.push({ label: t('ad.featured'), clear: { featured: undefined } });

  return (
    <div className="container" style={{ paddingTop: 24 }}>
      <Seo
        title={title}
        description={slugCategory ? `${pick(slugCategory)} – ${t('brand.description')}` : undefined}
        path={slug ? `/category/${slug}` : '/search'}
        noindex={!slug && sp.toString().length > 0}
      />
      <div className="search-layout">
        <form className={`card filters${filtersOpen ? ' open' : ''}`} onSubmit={submitText} aria-label={t('search.filters')}>
          <div className="row-between">
            <h3><SlidersHorizontal size={18} /> {t('search.filters')}</h3>
            <button type="button" className="icon-btn mobile-only" onClick={() => setFiltersOpen(false)} aria-label={t('common.close')}><X size={20} /></button>
          </div>
          <div className="field">
            <label htmlFor="f-q">{t('search.keyword')}</label>
            <input id="f-q" className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {!slug && (
            <CategorySelect idPrefix="f" categoryId={params.category ?? ''} subcategoryId={params.subcategory ?? ''} allLabel={t('home.allCategories')}
              onChange={(c, s) => update({ category: c || undefined, subcategory: s || undefined })} />
          )}
          {slug && slugCategory && (
            <div className="field">
              <label htmlFor="f-sub">{t('ad.subcategory')}</label>
              <select id="f-sub" className="select" value={params.subcategory ?? ''} onChange={(e) => update({ subcategory: e.target.value || undefined })}>
                <option value="">{t('common.all')}</option>
                {ref.subcategoriesOf(slugCategory.id).map((s) => <option key={s.id} value={s.id}>{pick(s)}</option>)}
              </select>
            </div>
          )}
          <div className="field">
            <span className="label">{t('ad.condition')}</span>
            <div className="segmented">
              {(['', 'new', 'used'] as const).map((c) => (
                <button key={c || 'all'} type="button" aria-pressed={(params.condition ?? '') === c} onClick={() => update({ condition: c || undefined, used: undefined })}>
                  {c ? t(`ad.conditions.${c}`) : t('common.all')}
                </button>
              ))}
            </div>
          </div>
          {params.condition === 'used' && (
            <div className="field">
              <label htmlFor="f-used">{t('ad.usedCondition')}</label>
              <select id="f-used" className="select" value={params.usedCondition ?? ''} onChange={(e) => update({ used: e.target.value || undefined })}>
                <option value="">{t('common.any')}</option>
                {USED_CONDITIONS.map((u) => <option key={u} value={u}>{t(`ad.usedConditions.${u}`)}</option>)}
              </select>
            </div>
          )}
          <div className="field">
            <span className="label">{t('home.priceRange')} ({t('common.egp')})</span>
            <div className="price-pair">
              <input className="input" type="number" min={0} inputMode="numeric" placeholder={t('search.minPrice')} value={min} onChange={(e) => setMin(e.target.value)} aria-label={t('search.minPrice')} />
              <input className="input" type="number" min={0} inputMode="numeric" placeholder={t('search.maxPrice')} value={max} onChange={(e) => setMax(e.target.value)} aria-label={t('search.maxPrice')} />
            </div>
          </div>
          <LocationSelect idPrefix="f" governorateId={params.governorate ?? ''} cityId={params.city ?? ''} allLabel={t('home.allLocations')}
            onChange={(g, c) => update({ governorate: g || undefined, city: c || undefined })} />
          <div className="field">
            <label htmlFor="f-days">{t('search.datePublished')}</label>
            <select id="f-days" className="select" value={sp.get('days') ?? ''} onChange={(e) => update({ days: e.target.value || undefined })}>
              <option value="">{t('search.anyTime')}</option>
              <option value="1">{t('search.last24h')}</option>
              <option value="7">{t('search.last7d')}</option>
              <option value="30">{t('search.last30d')}</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-seller">{t('search.sellerType')}</label>
            <select id="f-seller" className="select" value={params.sellerType ?? ''} onChange={(e) => update({ seller: e.target.value || undefined })}>
              <option value="">{t('common.all')}</option>
              <option value="individual">{t('ad.individualSeller')}</option>
              <option value="store">{t('ad.storeSeller')}</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary btn-block">{t('search.applyFilters')}</button>
          <button type="button" className="btn btn-ghost btn-block" onClick={reset}>{t('search.resetFilters')}</button>
        </form>

        <div>
          <h1 style={{ fontSize: '1.7rem' }}>{title}</h1>
          <form className="search-main mobile-only" style={{ display: 'flex', marginBottom: 12 }} onSubmit={submitText}>
            <div className="input-wrap">
              <SearchIcon size={18} />
              <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('home.searchPlaceholder')} aria-label={t('common.search')} />
            </div>
          </form>
          <div className="results-bar">
            <span className="muted">{loading ? t('common.loading') : t('common.results', { count: formatNumber(data?.total ?? 0, lang) })}</span>
            <div className="row">
              <button className="btn btn-light btn-sm mobile-only" onClick={() => setFiltersOpen(true)}><SlidersHorizontal size={16} /> {t('search.showFilters')}</button>
              <label className="visually-hidden" htmlFor="sort">{t('search.sortBy')}</label>
              <select id="sort" className="select" style={{ width: 'auto', minHeight: 38 }} value={params.sort ?? (params.q ? 'relevance' : 'newest')}
                onChange={(e) => update({ sort: e.target.value })}>
                {SORTS.map((s) => <option key={s} value={s}>{t(`search.sort.${s}`)}</option>)}
              </select>
            </div>
          </div>
          {chips.length > 0 && (
            <div className="chips" style={{ marginBottom: 16 }}>
              {chips.map((c) => (
                <button key={c.label} className="chip" onClick={() => update(c.clear)}>{c.label} <X size={13} /></button>
              ))}
              <button className="chip" style={{ background: 'transparent' }} onClick={reset}>{t('search.resetFilters')}</button>
            </div>
          )}
          {loading ? <SkeletonGrid /> : error ? <ErrorState onRetry={reload} /> : data!.items.length === 0 ? (
            <EmptyState title={t('search.emptyTitle')} body={t('search.emptyBody')} action={<button className="btn btn-outline" onClick={reset}>{t('search.resetFilters')}</button>} />
          ) : (
            <>
              <AdGrid ads={data!.items} />
              <Pagination page={params.page ?? 1} total={data!.total} pageSize={PAGE_SIZE}
                onChange={(p) => { update({ page: String(p) }, true); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
