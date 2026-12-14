import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useI18n } from './I18nContext';
import type { Category, City, Governorate, HomepageSections, Subcategory } from '../types/models';

interface RefData {
  ready: boolean;
  error: boolean;
  categories: Category[];
  subcategories: Subcategory[];
  governorates: Governorate[];
  cities: City[];
  settings: Record<string, unknown>;
  sections: HomepageSections;
  category: (id: string | null | undefined) => Category | undefined;
  categoryBySlug: (slug: string | null | undefined) => Category | undefined;
  subcategory: (id: string | null | undefined) => Subcategory | undefined;
  governorate: (id: string | null | undefined) => Governorate | undefined;
  city: (id: string | null | undefined) => City | undefined;
  subcategoriesOf: (categoryId: string | null | undefined) => Subcategory[];
  citiesOf: (governorateId: string | null | undefined) => City[];
  reload: () => Promise<void>;
}

const DEFAULT_SECTIONS: HomepageSections = {
  featured: true, recent: true, new: true, used: true, nearby: true, stores: true, how_it_works: true, why_us: true,
};

const RefContext = createContext<RefData | null>(null);

export function ReferenceDataProvider({ children }: { children: ReactNode }) {
  const { setOverrides } = useI18n();
  const [state, setState] = useState({
    ready: false,
    error: false,
    categories: [] as Category[],
    subcategories: [] as Subcategory[],
    governorates: [] as Governorate[],
    cities: [] as City[],
    settings: {} as Record<string, unknown>,
  });

  const reload = useCallback(async () => {
    const [c, s, g, ci, st] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('subcategories').select('*').order('sort_order'),
      supabase.from('governorates').select('*').order('sort_order'),
      supabase.from('cities').select('*').order('sort_order').limit(5000),
      supabase.from('site_settings').select('key, value'),
    ]);
    const settings = Object.fromEntries(((st.data as { key: string; value: unknown }[]) ?? []).map((r) => [r.key, r.value]));
    setState({
      ready: true,
      error: Boolean(c.error || g.error),
      categories: (c.data as Category[]) ?? [],
      subcategories: (s.data as Subcategory[]) ?? [],
      governorates: (g.data as Governorate[]) ?? [],
      cities: (ci.data as City[]) ?? [],
      settings,
    });
    const tr = settings['translations'];
    if (tr && typeof tr === 'object') setOverrides(tr as Record<string, Record<string, string>>);
  }, [setOverrides]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<RefData>(() => {
    const byId = <T extends { id: string }>(list: T[]) => {
      const m = new Map(list.map((x) => [x.id, x]));
      return (id: string | null | undefined) => (id ? m.get(id) : undefined);
    };
    const sectionsRaw = state.settings['homepage.sections'];
    return {
      ...state,
      sections: { ...DEFAULT_SECTIONS, ...(typeof sectionsRaw === 'object' && sectionsRaw ? (sectionsRaw as Partial<HomepageSections>) : {}) },
      category: byId(state.categories),
      categoryBySlug: (slug) => state.categories.find((c) => c.slug === slug),
      subcategory: byId(state.subcategories),
      governorate: byId(state.governorates),
      city: byId(state.cities),
      subcategoriesOf: (cid) => state.subcategories.filter((s) => s.category_id === cid && s.is_active),
      citiesOf: (gid) => state.cities.filter((c) => c.governorate_id === gid && c.is_active),
      reload,
    };
  }, [state, reload]);

  return <RefContext.Provider value={value}>{children}</RefContext.Provider>;
}

export function useRefData(): RefData {
  const ctx = useContext(RefContext);
  if (!ctx) throw new Error('useRefData must be used inside ReferenceDataProvider');
  return ctx;
}
