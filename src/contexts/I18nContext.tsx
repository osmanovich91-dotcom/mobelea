import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import en from '../translations/en';
import ar from '../translations/ar';
import type { Lang } from '../types/models';

const dictionaries = { en, ar } as const;
const STORAGE_KEY = 'mobelea.lang';

type Vars = Record<string, string | number>;
type Overrides = Partial<Record<Lang, Record<string, string>>>;

interface I18nValue {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Vars) => string;
  /** Picks name_ar / name_en (or any field pair) for the current language */
  pick: (obj: { name_en: string; name_ar: string } | null | undefined) => string;
  setOverrides: (o: Overrides) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

function lookup(dict: unknown, key: string): string | undefined {
  let cur: unknown = dict;
  for (const part of key.split('.')) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) cur = (cur as Record<string, unknown>)[part];
    else return undefined;
  }
  return typeof cur === 'string' ? cur : undefined;
}

function initialLang(): Lang {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'ar' || saved === 'en') return saved;
  return navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'ar';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [overrides, setOverrides] = useState<Overrides>({});
  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const setLang = useCallback((l: Lang) => {
    localStorage.setItem(STORAGE_KEY, l);
    setLangState(l);
  }, []);

  const t = useCallback(
    (key: string, vars?: Vars) => {
      const raw = overrides[lang]?.[key] ?? lookup(dictionaries[lang], key) ?? lookup(dictionaries.en, key) ?? key;
      return vars ? raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : raw;
    },
    [lang, overrides],
  );

  const pick = useCallback(
    (obj: { name_en: string; name_ar: string } | null | undefined) => (obj ? (lang === 'ar' ? obj.name_ar : obj.name_en) : ''),
    [lang],
  );

  const value = useMemo(() => ({ lang, dir, setLang, t, pick, setOverrides }), [lang, dir, setLang, t, pick]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
