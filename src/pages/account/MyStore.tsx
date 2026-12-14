import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, ExternalLink, ImagePlus, Store as StoreIcon } from 'lucide-react';
import Seo from '../../components/Seo';
import { LocationSelect } from '../../components/Selects';
import { LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useRefData } from '../../contexts/ReferenceDataContext';
import { getMyStore, saveStore, type StoreInput } from '../../services/stores';
import { uploadPublicImage } from '../../services/profiles';
import { checkImage } from '../../utils/image';
import { publicUrl } from '../../utils/storage';
import { formatEgyptPhone, normalizeDigits, toE164Egypt } from '../../utils/phone';
import { slugify } from '../../utils/format';
import { errorKey } from '../../utils/errors';
import type { Store } from '../../types/models';

const EMPTY = {
  name: '', slug: '', description: '', logo_url: '', cover_url: '', governorate_id: '', city_id: '',
  address: '', phone: '', whatsapp: '', email: '', website: '', category_ids: [] as string[],
};
type Form = typeof EMPTY;

const fromStore = (s: Store): Form => ({
  name: s.name, slug: s.slug, description: s.description ?? '', logo_url: s.logo_url ?? '', cover_url: s.cover_url ?? '',
  governorate_id: s.governorate_id ?? '', city_id: s.city_id ?? '', address: s.address ?? '',
  phone: formatEgyptPhone(s.phone), whatsapp: formatEgyptPhone(s.whatsapp), email: s.email ?? '', website: s.website ?? '',
  category_ids: s.category_ids ?? [],
});

export default function MyStore() {
  const { t, pick } = useI18n();
  const { user, refreshProfile, canPublish } = useAuth();
  const { notify } = useToast();
  const { categories } = useRefData();
  const [store, setStore] = useState<Store | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<'' | 'logo_url' | 'cover_url'>('');
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    getMyStore(user.id).then((s) => {
      setStore(s);
      if (s) { setForm(fromStore(s)); setSlugTouched(true); }
      setLoaded(true);
    });
  }, [user]);

  if (!user || !loaded) return <LoadingBlock />;

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const upload = async (field: 'logo_url' | 'cover_url', file: File | undefined) => {
    if (!file) return;
    const check = checkImage(file);
    if (check !== 'ok') { notify(t(check === 'type' ? 'validation.imageType' : 'validation.imageSize'), 'error'); return; }
    setUploading(field);
    try {
      set(field, await uploadPublicImage('store-media', user.id, file, field === 'cover_url' ? 1600 : 400));
    } catch {
      notify(t('errors.uploadFailed'), 'error');
    } finally {
      setUploading('');
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = t('validation.minLength', { n: 2 });
    if (!/^[a-z0-9-]{3,60}$/.test(form.slug)) errs.slug = t('validation.slug');
    // Store phone may be a landline, so accept any 7-20 digit number; mobiles are normalised to +20.
    const rawPhone = normalizeDigits(form.phone).replace(/[^\d+ ]/g, '').trim();
    const phone = rawPhone ? toE164Egypt(rawPhone) ?? (/^\+?[0-9 ]{7,20}$/.test(rawPhone) ? rawPhone : null) : null;
    if (rawPhone && !phone) errs.phone = t('validation.phone');
    const wa = form.whatsapp.trim() ? toE164Egypt(form.whatsapp) : null;
    if (form.whatsapp.trim() && !wa) errs.whatsapp = t('validation.whatsapp');
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = t('validation.email');
    let website = form.website.trim();
    if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const input: StoreInput = {
      name: form.name.trim(), slug: form.slug, description: form.description.trim() || null,
      logo_url: form.logo_url || null, cover_url: form.cover_url || null,
      governorate_id: form.governorate_id || null, city_id: form.city_id || null, address: form.address.trim() || null,
      phone, whatsapp: wa, email: form.email.trim() || null, website: website || null, category_ids: form.category_ids,
    };
    setSaving(true);
    try {
      const saved = await saveStore(user.id, input, store?.id);
      notify(t(store ? 'store.saved' : 'store.created'));
      setStore(saved);
      setForm(fromStore(saved));
      setEditing(false);
      if (!store) await refreshProfile();
    } catch (err) {
      const key = errorKey(err);
      if (key === 'errors.slugTaken') setErrors({ slug: t(key) });
      notify(t(key), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (store && !editing) {
    const logo = publicUrl(store.logo_url, 'store-media');
    return (
      <div className="stack">
        <Seo title={t('account.store')} noindex />
        <div className="row-between">
          <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('account.store')}</h1>
          <div className="row">
            <Link to={`/store/${store.slug}`} className="btn btn-outline btn-sm"><ExternalLink size={16} /> {t('store.visit')}</Link>
            <button className="btn btn-primary btn-sm" onClick={() => setEditing(true)}>{t('common.edit')}</button>
          </div>
        </div>
        <div className="card row" style={{ gap: 16 }}>
          {logo ? <img src={logo} alt="" className="store-logo" /> : <span className="store-logo" style={{ display: 'grid', placeItems: 'center' }}><StoreIcon /></span>}
          <div className="stack-sm">
            <strong style={{ fontSize: '1.2rem' }}>{store.name} {store.is_verified && <BadgeCheck size={18} color="var(--gold)" aria-label={t('store.verified')} />}</strong>
            <span className="muted small" dir="ltr">mobelea.com/store/{store.slug}</span>
            {!store.is_active && <span className="alert alert-warning">{t('common.inactive')}</span>}
          </div>
        </div>
        {store.description && <p className="card" style={{ whiteSpace: 'pre-line' }}>{store.description}</p>}
      </div>
    );
  }

  if (!store && !editing) {
    return (
      <div className="stack">
        <Seo title={t('account.store')} noindex />
        <div className="card center stack" style={{ padding: 40 }}>
          <StoreIcon size={40} color="var(--gold)" style={{ marginInline: 'auto' }} />
          <h1 style={{ fontSize: '1.5rem', margin: 0 }}>{t('store.createTitle')}</h1>
          <p className="muted" style={{ maxWidth: 520, marginInline: 'auto' }}>{t('store.createBody')}</p>
          <div>
            {canPublish
              ? <button className="btn btn-gold" onClick={() => setEditing(true)}>{t('store.create')}</button>
              : <Link to="/verify-phone" className="btn btn-gold">{t('auth.verifyNow')}</Link>}
          </div>
          {!canPublish && <p className="small muted">{t('auth.verifyRequiredBody')}</p>}
        </div>
      </div>
    );
  }

  const logoSrc = publicUrl(form.logo_url, 'store-media');
  const coverSrc = publicUrl(form.cover_url, 'store-media');

  return (
    <div className="stack">
      <Seo title={t('account.store')} noindex />
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{store ? t('account.store') : t('store.create')}</h1>
      <form className="stack" onSubmit={onSubmit} noValidate>
        <div className="card stack">
          <div className="form-grid">
            <div className="field">
              <label htmlFor="s-name">{t('store.name')} *</label>
              <input id="s-name" className="input" maxLength={80} value={form.name} aria-invalid={!!errors.name}
                onChange={(e) => { set('name', e.target.value); if (!slugTouched) set('slug', slugify(e.target.value).replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '').slice(0, 60)); }} />
              {errors.name && <span className="error">{errors.name}</span>}
            </div>
            <div className="field">
              <label htmlFor="s-slug">{t('store.slug')} *</label>
              <input id="s-slug" className="input" dir="ltr" maxLength={60} value={form.slug} aria-invalid={!!errors.slug}
                onChange={(e) => { setSlugTouched(true); set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-')); }} />
              <span className="hint" dir="ltr">mobelea.com/store/{form.slug || 'your-address'}</span>
              {errors.slug && <span className="error">{errors.slug}</span>}
            </div>
          </div>
          <div className="field">
            <label htmlFor="s-desc">{t('store.description')}</label>
            <textarea id="s-desc" className="textarea" rows={5} maxLength={3000} value={form.description} onChange={(e) => set('description', e.target.value)} />
          </div>
          <div className="form-grid">
            <div className="field">
              <span className="label">{t('store.logo')}</span>
              <input ref={logoRef} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => upload('logo_url', e.target.files?.[0])} />
              <div className="row">
                {logoSrc && <img src={logoSrc} alt="" className="store-logo" style={{ width: 64, height: 64 }} />}
                <button type="button" className="btn btn-outline btn-sm" disabled={!!uploading} onClick={() => logoRef.current?.click()}>
                  <ImagePlus size={16} /> {uploading === 'logo_url' ? t('common.saving') : t('store.logo')}
                </button>
              </div>
            </div>
            <div className="field">
              <span className="label">{t('store.cover')}</span>
              <input ref={coverRef} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => upload('cover_url', e.target.files?.[0])} />
              <div className="row">
                {coverSrc && <img src={coverSrc} alt="" style={{ width: 120, height: 64, objectFit: 'cover', borderRadius: 10 }} />}
                <button type="button" className="btn btn-outline btn-sm" disabled={!!uploading} onClick={() => coverRef.current?.click()}>
                  <ImagePlus size={16} /> {uploading === 'cover_url' ? t('common.saving') : t('store.cover')}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{t('store.contact')}</h2>
          <div className="form-grid">
            <LocationSelect idPrefix="store-loc" governorateId={form.governorate_id} cityId={form.city_id}
              onChange={(g, c) => setForm((f) => ({ ...f, governorate_id: g, city_id: c }))} />
          </div>
          <div className="field">
            <label htmlFor="s-addr">{t('store.address')}</label>
            <input id="s-addr" className="input" maxLength={200} value={form.address} onChange={(e) => set('address', e.target.value)} />
          </div>
          <div className="form-grid">
            {(['phone', 'whatsapp'] as const).map((k) => (
              <div className="field" key={k}>
                <label htmlFor={`s-${k}`}>{t(`store.${k}`)}</label>
                <input id={`s-${k}`} className="input" type="tel" dir="ltr" placeholder="01012345678" value={form[k]} aria-invalid={!!errors[k]}
                  onChange={(e) => set(k, e.target.value)} />
                {errors[k] && <span className="error">{errors[k]}</span>}
              </div>
            ))}
            <div className="field">
              <label htmlFor="s-email">{t('store.email')}</label>
              <input id="s-email" className="input" type="email" dir="ltr" value={form.email} aria-invalid={!!errors.email} onChange={(e) => set('email', e.target.value)} />
              {errors.email && <span className="error">{errors.email}</span>}
            </div>
            <div className="field">
              <label htmlFor="s-web">{t('store.website')}</label>
              <input id="s-web" className="input" dir="ltr" placeholder="https://" value={form.website} onChange={(e) => set('website', e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card stack">
          <span className="label">{t('store.categories')}</span>
          <div className="chips">
            {categories.filter((c) => c.is_active).map((c) => {
              const on = form.category_ids.includes(c.id);
              return (
                <button type="button" key={c.id} className="chip" aria-pressed={on}
                  style={on ? { background: 'var(--green)', color: '#fff' } : undefined}
                  onClick={() => set('category_ids', on ? form.category_ids.filter((x) => x !== c.id) : [...form.category_ids, c.id])}>
                  {pick(c)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="row">
          <button className="btn btn-primary" disabled={saving || !!uploading}>{saving ? t('common.saving') : store ? t('common.save') : t('store.create')}</button>
          <button type="button" className="btn btn-ghost" onClick={() => { setEditing(false); if (store) setForm(fromStore(store)); setErrors({}); }}>{t('common.cancel')}</button>
        </div>
      </form>
    </div>
  );
}
