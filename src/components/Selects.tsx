import { useI18n } from '../contexts/I18nContext';
import { useRefData } from '../contexts/ReferenceDataContext';

interface LocProps {
  governorateId: string;
  cityId: string;
  onChange: (gov: string, city: string) => void;
  required?: boolean;
  allLabel?: string;
  invalidGov?: boolean;
  invalidCity?: boolean;
  idPrefix?: string;
}

export function LocationSelect({ governorateId, cityId, onChange, required, allLabel, invalidGov, invalidCity, idPrefix = 'loc' }: LocProps) {
  const { t, pick } = useI18n();
  const { governorates, citiesOf } = useRefData();
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-gov`}>{t('search.governorate')}</label>
        <select id={`${idPrefix}-gov`} className="select" value={governorateId} required={required} aria-invalid={invalidGov || undefined}
          onChange={(e) => onChange(e.target.value, '')}>
          <option value="">{allLabel ?? t('sell.selectGovernorate')}</option>
          {governorates.filter((g) => g.is_active).map((g) => <option key={g.id} value={g.id}>{pick(g)}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-city`}>{t('search.city')}</label>
        <select id={`${idPrefix}-city`} className="select" value={cityId} required={required} disabled={!governorateId} aria-invalid={invalidCity || undefined}
          onChange={(e) => onChange(governorateId, e.target.value)}>
          <option value="">{allLabel && !required ? t('common.all') : t('sell.selectCity')}</option>
          {citiesOf(governorateId).map((c) => <option key={c.id} value={c.id}>{pick(c)}</option>)}
        </select>
      </div>
    </>
  );
}

interface CatProps {
  categoryId: string;
  subcategoryId: string;
  onChange: (cat: string, sub: string) => void;
  required?: boolean;
  allLabel?: string;
  invalidCat?: boolean;
  idPrefix?: string;
}

export function CategorySelect({ categoryId, subcategoryId, onChange, required, allLabel, invalidCat, idPrefix = 'cat' }: CatProps) {
  const { t, pick } = useI18n();
  const { categories, subcategoriesOf } = useRefData();
  const subs = subcategoriesOf(categoryId);
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-cat`}>{t('ad.category')}</label>
        <select id={`${idPrefix}-cat`} className="select" value={categoryId} required={required} aria-invalid={invalidCat || undefined}
          onChange={(e) => onChange(e.target.value, '')}>
          <option value="">{allLabel ?? t('sell.selectCategory')}</option>
          {categories.filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{pick(c)}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-sub`}>{t('ad.subcategory')}</label>
        <select id={`${idPrefix}-sub`} className="select" value={subcategoryId} disabled={!categoryId || subs.length === 0} required={required && subs.length > 0}
          onChange={(e) => onChange(categoryId, e.target.value)}>
          <option value="">{allLabel && !required ? t('common.all') : t('sell.selectSubcategory')}</option>
          {subs.map((s) => <option key={s.id} value={s.id}>{pick(s)}</option>)}
        </select>
      </div>
    </>
  );
}
