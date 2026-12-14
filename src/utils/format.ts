import type { Lang } from '../types/models';

const locales: Record<Lang, string> = { ar: 'ar-EG', en: 'en-EG' };

export function formatPrice(value: number, lang: Lang): string {
  const n = new Intl.NumberFormat(locales[lang], { maximumFractionDigits: 0 }).format(value);
  return lang === 'ar' ? `${n} ج.م` : `EGP ${n}`;
}

export function formatNumber(value: number, lang: Lang): string {
  return new Intl.NumberFormat(locales[lang]).format(value);
}

export function formatDate(iso: string | null | undefined, lang: Lang, opts?: Intl.DateTimeFormatOptions): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat(locales[lang], opts ?? { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function formatDateTime(iso: string | null | undefined, lang: Lang): string {
  return formatDate(iso, lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function formatRelative(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return '';
  const rtf = new Intl.RelativeTimeFormat(locales[lang], { numeric: 'auto' });
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  return formatDate(iso, lang);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9؀-ۿ]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function adPath(ad: { id: string; title: string }): string {
  const s = slugify(ad.title);
  return s ? `/ad/${ad.id}/${encodeURIComponent(s)}` : `/ad/${ad.id}`;
}

export function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text;
}
