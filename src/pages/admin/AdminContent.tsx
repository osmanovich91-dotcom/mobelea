import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/Modal';
import { ErrorState, LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useRefData } from '../../contexts/ReferenceDataContext';
import { useAsync } from '../../hooks/useAsync';
import { deleteBanner, listBanners, saveBanner, setSetting } from '../../services/admin';
import { uploadPublicImage } from '../../services/profiles';
import { checkImage } from '../../utils/image';
import { publicUrl } from '../../utils/storage';
import { errorKey } from '../../utils/errors';
import type { Banner, HomepageSections } from '../../types/models';

const SECTION_KEYS: (keyof HomepageSections)[] = ['featured', 'recent', 'new', 'used', 'nearby', 'stores', 'how_it_works', 'why_us'];
const PAGE_KEYS = ['about', 'how-it-works', 'safety', 'terms', 'privacy', 'contact'] as const;
const PAGE_TITLE: Record<(typeof PAGE_KEYS)[number], string> = {
  about: 'pages.about', 'how-it-works': 'pages.howItWorks', safety: 'pages.safety', terms: 'pages.terms', privacy: 'pages.privacy', contact: 'pages.contact',
};
const FEATURE_KEYS = ['paid_promotions', 'store_subscriptions', 'email_notifications', 'sms_notifications'];

type Tab = 'banners' | 'sections' | 'pages' | 'contact' | 'translations' | 'features';

function useSaver() {
  const { t } = useI18n();
  const { notify } = useToast();
  const ref = useRefData();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); await ref.reload(); notify(t('common.saved')); } catch (e) { notify(t(errorKey(e)), 'error'); } finally { setBusy(false); }
  };
  return { busy, run };
}

function Banners() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { notify } = useToast();
  const { data, loading, error, reload, setData } = useAsync(listBanners, []);
  const { busy, run } = useSaver();
  const [removing, setRemoving] = useState<Banner | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadFor, setUploadFor] = useState<number | null>(null);

  if (loading) return <LoadingBlock />;
  if (error || !data) return <ErrorState onRetry={reload} />;

  const patch = (i: number, p: Partial<Banner>) => setData(data.map((b, j) => (j === i ? { ...b, ...p } : b)));

  const onFile = async (file: File | undefined) => {
    if (!file || uploadFor === null || !user) return;
    if (checkImage(file) !== 'ok') { notify(t('validation.imageType'), 'error'); return; }
    try {
      const path = await uploadPublicImage('site-media', user.id, file, 1600);
      patch(uploadFor, { image_url: path });
    } catch { notify(t('errors.uploadFailed'), 'error'); }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="stack">
      <input ref={fileRef} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => onFile(e.target.files?.[0])} />
      {data.map((b, i) => {
        const img = publicUrl(b.image_url, 'site-media');
        return (
          <div key={b.id || `new-${i}`} className="card stack-sm">
            <div className="form-grid">
              {(['title_en', 'title_ar', 'subtitle_en', 'subtitle_ar'] as const).map((k) => (
                <div className="field" key={k}>
                  <label htmlFor={`${k}-${i}`}>{t(`admin.${k.replace('_en', 'En').replace('_ar', 'Ar')}`)}</label>
                  <input id={`${k}-${i}`} className="input" dir={k.endsWith('_ar') ? 'rtl' : 'ltr'} value={b[k] ?? ''} onChange={(e) => patch(i, { [k]: e.target.value })} />
                </div>
              ))}
              <div className="field">
                <label htmlFor={`link-${i}`}>{t('admin.link')}</label>
                <input id={`link-${i}`} className="input" dir="ltr" placeholder="/search?condition=used" value={b.link ?? ''} onChange={(e) => patch(i, { link: e.target.value })} />
              </div>
              <div className="field">
                <span className="label">{t('admin.imageUrl')}</span>
                <div className="row">
                  {img && <img src={img} alt="" style={{ width: 96, height: 48, objectFit: 'cover', borderRadius: 8 }} />}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => { setUploadFor(i); fileRef.current?.click(); }}><ImagePlus size={15} /> {t('admin.imageUrl')}</button>
                </div>
              </div>
            </div>
            <div className="row-between">
              <label className="checkbox">
                <input type="checkbox" checked={b.is_active} onChange={(e) => patch(i, { is_active: e.target.checked })} />
                <span>{t('common.active')}</span>
              </label>
              <div className="row">
                <button className="btn btn-primary btn-sm" disabled={busy || !b.title_en?.trim() || !b.title_ar?.trim()}
                  onClick={() => run(async () => { await saveBanner({ ...b, id: b.id || undefined, sort_order: i }); reload(); })}>
                  {t('common.save')}
                </button>
                {b.id ? <button className="btn btn-ghost btn-sm" onClick={() => setRemoving(b)}><Trash2 size={15} /> {t('common.delete')}</button>
                  : <button className="btn btn-ghost btn-sm" onClick={() => setData(data.filter((_, j) => j !== i))}>{t('common.cancel')}</button>}
              </div>
            </div>
          </div>
        );
      })}
      <div>
        <button className="btn btn-outline btn-sm" onClick={() => setData([...data, { id: '', title_en: '', title_ar: '', subtitle_en: '', subtitle_ar: '', image_url: null, link: '', sort_order: data.length, is_active: true }])}>
          <Plus size={15} /> {t('admin.addBanner')}
        </button>
      </div>
      <ConfirmDialog open={!!removing} title={t('common.delete')} body={t('common.areYouSure')} danger confirmLabel={t('common.yesDelete')}
        onClose={() => setRemoving(null)}
        onConfirm={() => { const b = removing!; setRemoving(null); run(async () => { await deleteBanner(b.id); reload(); }); }} />
    </div>
  );
}

function Sections() {
  const { t } = useI18n();
  const ref = useRefData();
  const [value, setValue] = useState<HomepageSections>(ref.sections);
  const { busy, run } = useSaver();
  return (
    <div className="card stack">
      {SECTION_KEYS.map((k) => (
        <label key={k} className="checkbox">
          <input type="checkbox" checked={value[k]} onChange={(e) => setValue({ ...value, [k]: e.target.checked })} />
          <span>{t(`admin.sectionNames.${k}`)}</span>
        </label>
      ))}
      <div><button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(() => setSetting('homepage.sections', value))}>{t('common.save')}</button></div>
    </div>
  );
}

function Pages() {
  const { t } = useI18n();
  const { settings } = useRefData();
  const { busy, run } = useSaver();
  const [key, setKey] = useState<(typeof PAGE_KEYS)[number]>('about');
  const current = settings[`page.${key}`] as { en?: string; ar?: string } | undefined;
  const [en, setEn] = useState(current?.en ?? '');
  const [ar, setAr] = useState(current?.ar ?? '');
  useEffect(() => { setEn(current?.en ?? ''); setAr(current?.ar ?? ''); }, [key, current?.en, current?.ar]);
  return (
    <div className="card stack">
      <div className="field">
        <label htmlFor="page-key">{t('admin.pages')}</label>
        <select id="page-key" className="select" value={key} onChange={(e) => setKey(e.target.value as typeof key)}>
          {PAGE_KEYS.map((k) => <option key={k} value={k}>{t(PAGE_TITLE[k])}</option>)}
        </select>
      </div>
      <p className="small muted">{t('admin.pagesHint')}</p>
      <div className="field">
        <label htmlFor="page-en">{t('admin.pageContent')} (English)</label>
        <textarea id="page-en" className="textarea" dir="ltr" rows={8} value={en} onChange={(e) => setEn(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="page-ar">{t('admin.pageContent')} (العربية)</label>
        <textarea id="page-ar" className="textarea" dir="rtl" rows={8} value={ar} onChange={(e) => setAr(e.target.value)} />
      </div>
      <div><button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(() => setSetting(`page.${key}`, { en: en.trim(), ar: ar.trim() }))}>{t('common.save')}</button></div>
    </div>
  );
}

function Contact() {
  const { t } = useI18n();
  const { settings } = useRefData();
  const { busy, run } = useSaver();
  const [value, setValue] = useState<Record<string, string>>({ email: '', phone: '', facebook: '', instagram: '', ...(settings.contact as Record<string, string> | undefined) });
  return (
    <div className="card stack">
      <div className="form-grid">
        {(['email', 'phone', 'facebook', 'instagram'] as const).map((k) => (
          <div className="field" key={k}>
            <label htmlFor={`c-${k}`}>{t(`admin.contactFields.${k}`)}</label>
            <input id={`c-${k}`} className="input" dir="ltr" value={value[k] ?? ''} onChange={(e) => setValue({ ...value, [k]: e.target.value })} />
          </div>
        ))}
      </div>
      <div><button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(() => setSetting('contact', value))}>{t('common.save')}</button></div>
    </div>
  );
}

function Translations() {
  const { t } = useI18n();
  const { settings } = useRefData();
  const { busy, run } = useSaver();
  const initial = (settings.translations ?? {}) as { en?: Record<string, string>; ar?: Record<string, string> };
  const keys = [...new Set([...Object.keys(initial.en ?? {}), ...Object.keys(initial.ar ?? {})])];
  const [rows, setRows] = useState(keys.map((k) => ({ key: k, en: initial.en?.[k] ?? '', ar: initial.ar?.[k] ?? '' })));
  const save = () => {
    const en: Record<string, string> = {};
    const ar: Record<string, string> = {};
    for (const r of rows) {
      const k = r.key.trim();
      if (!/^[a-zA-Z0-9_.]+$/.test(k)) continue;
      if (r.en.trim()) en[k] = r.en;
      if (r.ar.trim()) ar[k] = r.ar;
    }
    return run(() => setSetting('translations', { en, ar }));
  };
  return (
    <div className="card stack">
      <p className="small muted">{t('admin.translationsHint')}</p>
      {rows.map((r, i) => (
        <div key={i} className="form-grid" style={{ alignItems: 'end' }}>
          <div className="field">
            <label htmlFor={`tk-${i}`}>{t('admin.key')}</label>
            <input id={`tk-${i}`} className="input" dir="ltr" value={r.key} placeholder="home.heroTitle" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))} />
          </div>
          <div className="field">
            <label htmlFor={`te-${i}`}>English</label>
            <input id={`te-${i}`} className="input" dir="ltr" value={r.en} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, en: e.target.value } : x)))} />
          </div>
          <div className="field">
            <label htmlFor={`ta-${i}`}>العربية</label>
            <input id={`ta-${i}`} className="input" dir="rtl" value={r.ar} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, ar: e.target.value } : x)))} />
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={t('common.delete')}><Trash2 size={15} /></button>
        </div>
      ))}
      <div className="row">
        <button className="btn btn-outline btn-sm" onClick={() => setRows([...rows, { key: '', en: '', ar: '' }])}><Plus size={15} /> {t('common.add')}</button>
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={save}>{t('common.save')}</button>
      </div>
    </div>
  );
}

function Features() {
  const { t } = useI18n();
  const { settings } = useRefData();
  const flags = (settings.features ?? {}) as Record<string, boolean>;
  return (
    <div className="card stack">
      <p className="small muted">{t('admin.featuresHint')}</p>
      {FEATURE_KEYS.map((k) => (
        <label key={k} className="checkbox" style={{ opacity: 0.6, cursor: 'not-allowed' }}>
          <input type="checkbox" checked={!!flags[k]} disabled readOnly />
          <span>{t(`admin.featureNames.${k}`)}</span>
        </label>
      ))}
    </div>
  );
}

export default function AdminContent() {
  const { t } = useI18n();
  const { ready } = useRefData();
  const [tab, setTab] = useState<Tab>('banners');
  const tabs: { key: Tab; label: string }[] = [
    { key: 'banners', label: t('admin.banners') },
    { key: 'sections', label: t('admin.sections') },
    { key: 'pages', label: t('admin.pages') },
    { key: 'contact', label: t('admin.contactInfo') },
    { key: 'translations', label: t('admin.translations') },
    { key: 'features', label: t('admin.features') },
  ];
  if (!ready) return <LoadingBlock />;
  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('admin.content')}</h1>
      <div className="chips" role="tablist">
        {tabs.map((x) => (
          <button key={x.key} role="tab" aria-selected={tab === x.key} className="chip"
            style={tab === x.key ? { background: 'var(--green)', color: '#fff' } : undefined} onClick={() => setTab(x.key)}>
            {x.label}
          </button>
        ))}
      </div>
      {tab === 'banners' && <Banners />}
      {tab === 'sections' && <Sections />}
      {tab === 'pages' && <Pages />}
      {tab === 'contact' && <Contact />}
      {tab === 'translations' && <Translations />}
      {tab === 'features' && <Features />}
    </div>
  );
}
