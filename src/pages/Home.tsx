import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Camera, CircleDollarSign, Handshake, MapPin, MessageCircle, Search, ShieldCheck, UserPlus, Plus, Languages } from 'lucide-react';
import Seo from '../components/Seo';
import { SITE_URL } from '../lib/supabase';
import HeroArt from '../components/HeroArt';
import CategoryIcon from '../components/CategoryIcon';
import { AdGrid } from '../components/AdCard';
import { EmptyState, SkeletonGrid } from '../components/Feedback';
import { StoreCard } from './Stores';
import { useI18n } from '../contexts/I18nContext';
import { useRefData } from '../contexts/ReferenceDataContext';
import { useAuth } from '../contexts/AuthContext';
import { useAsync } from '../hooks/useAsync';
import { searchAds, type SearchParams } from '../services/ads';
import { listStores } from '../services/stores';
import { supabase } from '../lib/supabase';
import { publicUrl } from '../utils/storage';
import type { Banner } from '../types/models';

const NEARBY_KEY = 'mobelea.nearbyGov';

function AdSection({ title, params, link, hideEmpty }: { title: string; params: SearchParams; link: string; hideEmpty?: boolean }) {
  const { t } = useI18n();
  const key = JSON.stringify(params);
  const { data, loading, error } = useAsync(() => searchAds({ ...params, limit: 8 }), [key]);
  if (!loading && !error && (data?.items.length ?? 0) === 0 && (params.featuredOnly || hideEmpty)) return null;
  return (
    <section className="section-sm">
      <div className="container">
        <div className="section-head">
          <h2>{title}</h2>
          <Link to={link}>{t('common.viewAll')} <ArrowRight size={16} className="flip-rtl" /></Link>
        </div>
        {loading ? <SkeletonGrid count={4} /> : error ? null : data!.items.length ? <AdGrid ads={data!.items} /> : (
          <EmptyState title={t('home.emptySection')} action={<Link to="/sell" className="btn btn-gold">{t('nav.sell')}</Link>} />
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const { t, pick } = useI18n();
  const { categories, governorates, sections } = useRefData();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [gov, setGov] = useState('');
  const [cond, setCond] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [nearbyGov, setNearbyGov] = useState(() => localStorage.getItem(NEARBY_KEY) ?? '');
  const [banners, setBanners] = useState<Banner[]>([]);

  useEffect(() => {
    if (!nearbyGov && profile?.governorate_id) setNearbyGov(profile.governorate_id);
  }, [profile, nearbyGov]);
  useEffect(() => {
    supabase.from('homepage_banners').select('*').eq('is_active', true).order('sort_order').then(({ data }) => setBanners((data as Banner[]) ?? []));
  }, []);

  const stores = useAsync(() => (sections.stores ? listStores({ featuredOnly: true, limit: 4 }) : Promise.resolve([])), [sections.stores]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (cat) p.set('category', cat);
    if (gov) p.set('governorate', gov);
    if (cond) p.set('condition', cond);
    if (maxPrice) p.set('max', maxPrice);
    navigate(`/search?${p.toString()}`);
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Mobelea.com',
    url: SITE_URL,
    potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
  };

  const lang = useI18n().lang;
  return (
    <>
      <Seo path="/" jsonLd={jsonLd} />
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <span className="pill pill-gold" style={{ marginBottom: 18 }}>{t('footer.noFees')}</span>
            <h1>{lang === 'en' ? <>Give furniture a <em>new home.</em></> : <>امنح الأثاث <em>بيتًا جديدًا.</em></>}</h1>
            <p className="lead">{t('home.heroSubtitle')}</p>
            <div className="hero-badges">
              <span><BadgeCheck size={16} /> {t('home.why2Title')}</span>
              <span><CircleDollarSign size={16} /> {t('home.why1Title')}</span>
              <span><MapPin size={16} /> {t('home.why3Title')}</span>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>

      <div className="container">
        <form className="search-panel" onSubmit={onSearch} role="search">
          <div className="search-main">
            <div className="input-wrap">
              <Search size={20} />
              <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('home.searchPlaceholder')} aria-label={t('common.search')} />
            </div>
            <button className="btn btn-primary btn-lg desktop-only" type="submit">{t('common.search')}</button>
          </div>
          <div className="quick-filters">
            <select className="select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t('ad.category')}>
              <option value="">{t('home.allCategories')}</option>
              {categories.filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{pick(c)}</option>)}
            </select>
            <select className="select" value={gov} onChange={(e) => setGov(e.target.value)} aria-label={t('search.governorate')}>
              <option value="">{t('home.allLocations')}</option>
              {governorates.filter((g) => g.is_active).map((g) => <option key={g.id} value={g.id}>{pick(g)}</option>)}
            </select>
            <select className="select" value={cond} onChange={(e) => setCond(e.target.value)} aria-label={t('ad.condition')}>
              <option value="">{t('home.anyCondition')}</option>
              <option value="new">{t('ad.conditions.new')}</option>
              <option value="used">{t('ad.conditions.used')}</option>
            </select>
            <input className="input" type="number" min={0} inputMode="numeric" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder={`${t('search.maxPrice')} (${t('common.egp')})`} aria-label={t('search.maxPrice')} />
            <button className="btn btn-primary" type="submit"><Search size={18} /> {t('common.search')}</button>
          </div>
        </form>
      </div>

      {banners.length > 0 && (
        <section className="section-sm">
          <div className="container scroller">
            {banners.map((b) => (
              <Link key={b.id} to={b.link || '/search'} className="cta-band" style={{ minHeight: 180, background: b.image_url ? `linear-gradient(90deg, rgba(150,45,42,.85), rgba(150,45,42,.35)), url(${publicUrl(b.image_url, 'site-media')}) center/cover` : undefined }}>
                <div>
                  <h2>{lang === 'ar' ? b.title_ar : b.title_en}</h2>
                  <p>{lang === 'ar' ? b.subtitle_ar : b.subtitle_en}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2>{t('home.categoriesTitle')}</h2>
            <Link to="/categories">{t('common.viewAll')} <ArrowRight size={16} className="flip-rtl" /></Link>
          </div>
          <div className="cat-grid">
            {categories.filter((c) => c.is_active).map((c) => (
              <Link key={c.id} to={`/category/${c.slug}`} className="cat-tile">
                <span className="cat-icon"><CategoryIcon name={c.icon} /></span>
                {pick(c)}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {sections.featured && <AdSection title={t('home.featuredTitle')} params={{ featuredOnly: true }} link="/search?featured=1" />}
      {sections.recent && <AdSection title={t('home.recentTitle')} params={{ sort: 'newest' }} link="/search?sort=newest" />}
      {sections.new && <AdSection title={t('home.newTitle')} params={{ condition: 'new' }} link="/search?condition=new" hideEmpty />}
      {sections.used && <AdSection title={t('home.usedTitle')} params={{ condition: 'used' }} link="/search?condition=used" hideEmpty />}

      {sections.nearby && (
        <section className="section-sm">
          <div className="container">
            <div className="section-head">
              <h2>{t('home.nearbyTitle')}</h2>
              <select className="select" style={{ maxWidth: 240 }} value={nearbyGov} aria-label={t('search.governorate')}
                onChange={(e) => { setNearbyGov(e.target.value); localStorage.setItem(NEARBY_KEY, e.target.value); }}>
                <option value="">{t('sell.selectGovernorate')}</option>
                {governorates.map((g) => <option key={g.id} value={g.id}>{pick(g)}</option>)}
              </select>
            </div>
            {nearbyGov ? <NearbyGrid governorate={nearbyGov} /> : <div className="card-flat center muted"><MapPin size={20} /> {t('home.nearbyPick')}</div>}
          </div>
        </section>
      )}

      {sections.stores && (stores.data?.length ?? 0) > 0 && (
        <section className="section-sm">
          <div className="container">
            <div className="section-head">
              <h2>{t('home.storesTitle')}</h2>
              <Link to="/stores">{t('common.viewAll')} <ArrowRight size={16} className="flip-rtl" /></Link>
            </div>
            <div className="store-grid">{stores.data!.map((s) => <StoreCard key={s.id} store={s} />)}</div>
          </div>
        </section>
      )}

      {sections.how_it_works && (
        <section className="section" id="how">
          <div className="container">
            <div className="section-head"><h2>{t('home.howTitle')}</h2></div>
            <div className="steps">
              {[
                [UserPlus, 'how1'], [Camera, 'how2'], [MessageCircle, 'how3'], [Handshake, 'how4'],
              ].map(([Icon, k]) => {
                const I = Icon as typeof UserPlus;
                return (
                  <div className="step" key={k as string}>
                    <div className="step-icon"><I size={22} /></div>
                    <h3>{t(`home.${k}Title`)}</h3>
                    <p>{t(`home.${k}Body`)}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {sections.why_us && (
        <section className="section-sm">
          <div className="container">
            <div className="why">
              <h2>{t('home.whyTitle')}</h2>
              <div className="why-grid" style={{ marginTop: 24 }}>
                {[[CircleDollarSign, 'why1'], [ShieldCheck, 'why2'], [Languages, 'why3'], [BadgeCheck, 'why4']].map(([Icon, k]) => {
                  const I = Icon as typeof UserPlus;
                  return (
                    <div className="why-item" key={k as string}>
                      <I size={30} />
                      <h3>{t(`home.${k}Title`)}</h3>
                      <p>{t(`home.${k}Body`)}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="section-sm">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>{t('home.ctaTitle')}</h2>
              <p>{t('home.ctaBody')}</p>
            </div>
            <Link to="/sell" className="btn btn-gold btn-lg"><Plus size={20} /> {t('nav.sell')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

function NearbyGrid({ governorate }: { governorate: string }) {
  const { t } = useI18n();
  const { data, loading } = useAsync(() => searchAds({ governorate, limit: 8 }), [governorate]);
  if (loading) return <SkeletonGrid count={4} />;
  if (!data?.items.length) return <EmptyState title={t('home.emptySection')} />;
  return (
    <>
      <AdGrid ads={data.items} />
      <div className="center" style={{ marginTop: 18 }}>
        <Link className="btn btn-outline" to={`/search?governorate=${governorate}`}>{t('common.viewAll')}</Link>
      </div>
    </>
  );
}
