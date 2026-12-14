import { useLocation } from 'react-router-dom';
import { SITE_URL } from '../lib/supabase';
import { useI18n } from '../contexts/I18nContext';

interface SeoProps {
  title?: string;
  description?: string;
  path?: string;
  image?: string | null;
  type?: 'website' | 'product' | 'profile';
  noindex?: boolean;
  jsonLd?: Record<string, unknown>;
}

/** React 19 hoists <title>, <meta> and <link> into <head>. */
export default function Seo({ title, description, path, image, type = 'website', noindex, jsonLd }: SeoProps) {
  const { t, lang } = useI18n();
  const location = useLocation();
  const fullTitle = title ? `${title} | Mobelea` : `Mobelea.com | ${t('brand.slogan')}`;
  const desc = (description ?? t('brand.description')).slice(0, 300);
  const url = SITE_URL + (path ?? location.pathname);
  const img = image ?? `${SITE_URL}/images/og-default.png`;
  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={url} />
      <meta property="og:site_name" content="Mobelea.com" />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={url} />
      <meta property="og:type" content={type === 'product' ? 'product' : 'website'} />
      <meta property="og:image" content={img} />
      <meta property="og:locale" content={lang === 'ar' ? 'ar_EG' : 'en_US'} />
      <meta name="twitter:card" content="summary_large_image" />
      {noindex && <meta name="robots" content="noindex, nofollow" />}
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </>
  );
}
