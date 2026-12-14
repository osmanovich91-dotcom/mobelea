import { useI18n } from '../contexts/I18nContext';
import { useRefData } from '../contexts/ReferenceDataContext';

/** Helpers to show localized category / location names from ids. */
export function useLocalized() {
  const { pick, lang } = useI18n();
  const ref = useRefData();
  return {
    categoryName: (id: string | null | undefined) => pick(ref.category(id)),
    subcategoryName: (id: string | null | undefined) => pick(ref.subcategory(id)),
    locationName: (govId: string | null | undefined, cityId?: string | null) =>
      [pick(ref.city(cityId)), pick(ref.governorate(govId))].filter(Boolean).join(lang === 'ar' ? '، ' : ', '),
  };
}
