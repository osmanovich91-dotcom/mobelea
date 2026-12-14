import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Info } from 'lucide-react';
import Seo from '../../components/Seo';
import ImageUploader from '../../components/ImageUploader';
import { CategorySelect, LocationSelect } from '../../components/Selects';
import { ErrorState, LoadingBlock, Spinner } from '../../components/Feedback';
import NotFound from '../NotFound';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { getAd, saveAd, type AdInput, type EditorImage } from '../../services/ads';
import { getMyStore } from '../../services/stores';
import { adImageUrl } from '../../utils/storage';
import { errorKey } from '../../utils/errors';
import { USED_CONDITIONS, type AdCondition, type AdStatus, type UsedCondition } from '../../types/models';

interface FormState {
  title: string;
  description: string;
  category_id: string;
  subcategory_id: string;
  condition: AdCondition | '';
  used_condition: UsedCondition | '';
  price: string;
  governorate_id: string;
  city_id: string;
  area: string;
  brand: string;
  color: string;
  dimensions: string;
  material: string;
  quantity: string;
  notes: string;
  useStore: boolean;
}

const EMPTY: FormState = {
  title: '', description: '', category_id: '', subcategory_id: '', condition: '', used_condition: '', price: '',
  governorate_id: '', city_id: '', area: '', brand: '', color: '', dimensions: '', material: '', quantity: '1', notes: '', useStore: true,
};

/** Create (/sell) and edit (/account/ads/:id/edit) an advertisement. */
export default function AdForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const { t } = useI18n();
  const { user, profile } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [images, setImages] = useState<EditorImage[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const loaded = useAsync(async () => {
    const [ad, store] = await Promise.all([id ? getAd(id) : Promise.resolve(null), getMyStore(user!.id)]);
    return { ad, store };
  }, [id, user?.id]);

  const ad = loaded.data?.ad ?? null;
  const store = loaded.data?.store ?? null;

  useEffect(() => {
    if (ad) {
      setForm({
        title: ad.title, description: ad.description, category_id: ad.category_id, subcategory_id: ad.subcategory_id ?? '',
        condition: ad.condition, used_condition: ad.used_condition ?? '', price: String(ad.price),
        governorate_id: ad.governorate_id, city_id: ad.city_id, area: ad.area ?? '', brand: ad.brand ?? '', color: ad.color ?? '',
        dimensions: ad.dimensions ?? '', material: ad.material ?? '', quantity: String(ad.quantity), notes: ad.notes ?? '', useStore: Boolean(ad.store_id),
      });
      setImages((ad.advertisement_images ?? []).map((i) => ({ key: i.id, path: i.storage_path, preview: adImageUrl(i.storage_path, 400) ?? '' })));
    } else if (!editing && profile) {
      setForm((f) => ({ ...f, governorate_id: f.governorate_id || profile.governorate_id || '', city_id: f.city_id || profile.city_id || '' }));
    }
  }, [ad, editing, profile]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const text = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value as never);

  const previousPaths = useMemo(() => (ad?.advertisement_images ?? []).map((i) => i.storage_path), [ad]);

  if (loaded.loading) return <LoadingBlock />;
  if (loaded.error) return <ErrorState onRetry={loaded.reload} />;
  if (editing && (!ad || ad.seller_id !== user?.id)) return <NotFound />;

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    const req = t('validation.required');
    if (form.title.trim().length < 3) e.title = t('validation.minLength', { n: 3 });
    if (form.description.trim().length < 10) e.description = t('validation.minLength', { n: 10 });
    if (!form.category_id) e.category_id = req;
    if (!form.condition) e.condition = req;
    if (form.condition === 'used' && !form.used_condition) e.used_condition = req;
    const price = Number(form.price);
    if (form.price === '' || Number.isNaN(price) || price < 0 || price > 100_000_000) e.price = t('validation.price');
    if (!form.governorate_id) e.governorate_id = req;
    if (!form.city_id) e.city_id = req;
    if (images.length === 0) e.images = t('validation.images');
    const qty = Number(form.quantity);
    if (!Number.isInteger(qty) || qty < 1) e.quantity = req;
    setErrors(e);
    if (Object.keys(e).length) {
      notify(t('validation.required'), 'error');
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return Object.keys(e).length === 0;
  };

  const submit = async (status: AdStatus | undefined) => {
    if (!validate() || !user) return;
    setBusy(true);
    setProgress(null);
    const input: AdInput = {
      title: form.title.trim(),
      description: form.description.trim(),
      category_id: form.category_id,
      subcategory_id: form.subcategory_id || null,
      condition: form.condition as AdCondition,
      used_condition: form.condition === 'used' ? (form.used_condition as UsedCondition) : null,
      price: Number(form.price),
      governorate_id: form.governorate_id,
      city_id: form.city_id,
      area: form.area.trim() || null,
      brand: form.brand.trim() || null,
      color: form.color.trim() || null,
      dimensions: form.dimensions.trim() || null,
      material: form.material.trim() || null,
      quantity: Number(form.quantity) || 1,
      notes: form.notes.trim() || null,
      store_id: store && form.useStore ? store.id : null,
    };
    try {
      const adId = await saveAd(user.id, input, images, {
        id, status, previousPaths, onProgress: (done, total) => setProgress({ done, total }),
      });
      notify(status === 'draft' ? t('sell.draftSaved') : editing ? t('sell.updated') : t('sell.submitted'));
      navigate(editing ? '/account/ads' : `/account/ads?created=${adId}`);
    } catch (e) {
      console.error(e);
      notify(t(errorKey(e)), 'error');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    // New ads go to moderation; drafts/rejected ads are re-submitted; live ads keep their status (DB re-queues material edits).
    const status: AdStatus | undefined = !editing ? 'pending' : ad && ['draft', 'rejected'].includes(ad.status) ? 'pending' : undefined;
    void submit(status);
  };

  return (
    <div className="container" style={{ paddingBlock: 28, maxWidth: 900 }}>
      <Seo title={editing ? t('sell.editTitle') : t('sell.title')} noindex />
      <h1>{editing ? t('sell.editTitle') : t('sell.title')}</h1>
      <p className="muted">{t('sell.subtitle')}</p>
      {editing && ad && ['active', 'paused'].includes(ad.status) && <div className="alert alert-info" style={{ marginBottom: 16 }}><Info size={18} /> {t('sell.reapprovalNote')}</div>}
      {ad?.status === 'rejected' && ad.rejection_reason && <div className="alert alert-danger" style={{ marginBottom: 16 }}>{t('ad.rejectedBanner', { reason: ad.rejection_reason })}</div>}

      <form className="stack" onSubmit={onSubmit} noValidate>
        <div className="card stack">
          <h2 style={{ fontSize: '1.2rem' }}>1. {t('sell.stepDetails')}</h2>
          <div className="field">
            <label htmlFor="title">{t('sell.titleLabel')} *</label>
            <input id="title" className="input" maxLength={120} value={form.title} onChange={text('title')} placeholder={t('sell.titlePlaceholder')} aria-invalid={!!errors.title} />
            {errors.title && <span className="error">{errors.title}</span>}
          </div>
          <div className="form-grid">
            <CategorySelect idPrefix="ad" categoryId={form.category_id} subcategoryId={form.subcategory_id} required invalidCat={!!errors.category_id}
              onChange={(c, s) => setForm((f) => ({ ...f, category_id: c, subcategory_id: s }))} />
          </div>
          <div className="field">
            <span className="label">{t('ad.condition')} *</span>
            <div className="segmented" role="group" aria-invalid={!!errors.condition}>
              {(['new', 'used'] as const).map((c) => (
                <button key={c} type="button" aria-pressed={form.condition === c} onClick={() => setForm((f) => ({ ...f, condition: c, used_condition: c === 'new' ? '' : f.used_condition }))}>
                  {t(`ad.conditions.${c}`)}
                </button>
              ))}
            </div>
            {errors.condition && <span className="error">{errors.condition}</span>}
          </div>
          {form.condition === 'used' && (
            <div className="field">
              <span className="label">{t('ad.usedCondition')} *</span>
              <div className="segmented" role="group">
                {USED_CONDITIONS.map((u) => (
                  <button key={u} type="button" aria-pressed={form.used_condition === u} onClick={() => set('used_condition', u)}>{t(`ad.usedConditions.${u}`)}</button>
                ))}
              </div>
              {errors.used_condition && <span className="error">{errors.used_condition}</span>}
            </div>
          )}
          <div className="field">
            <label htmlFor="desc">{t('sell.descriptionLabel')} *</label>
            <textarea id="desc" className="textarea" rows={6} maxLength={5000} value={form.description} onChange={text('description')} placeholder={t('sell.descriptionPlaceholder')} aria-invalid={!!errors.description} />
            <span className="hint">{form.description.length}/5000</span>
            {errors.description && <span className="error">{errors.description}</span>}
          </div>
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: '1.2rem' }}>2. {t('sell.stepPhotos')} *</h2>
          <ImageUploader images={images} onChange={setImages} onError={(m) => notify(m, 'error')} invalid={!!errors.images} />
          {errors.images && <span className="error">{errors.images}</span>}
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: '1.2rem' }}>3. {t('sell.stepLocation')}</h2>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="price">{t('sell.priceLabel')} *</label>
              <input id="price" className="input" type="number" inputMode="numeric" min={0} step="1" value={form.price} onChange={text('price')} aria-invalid={!!errors.price} />
              {errors.price && <span className="error">{errors.price}</span>}
            </div>
            <LocationSelect idPrefix="ad" governorateId={form.governorate_id} cityId={form.city_id} required invalidGov={!!errors.governorate_id} invalidCity={!!errors.city_id}
              onChange={(g, c) => setForm((f) => ({ ...f, governorate_id: g, city_id: c }))} />
            <div className="field">
              <label htmlFor="area">{t('sell.areaLabel')} <span className="muted small">({t('common.optional')})</span></label>
              <input id="area" className="input" maxLength={120} value={form.area} onChange={text('area')} />
            </div>
          </div>
        </div>

        <details className="card">
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--green)' }}>{t('sell.optionalDetails')}</summary>
          <div className="form-grid" style={{ marginTop: 16 }}>
            {(['brand', 'color', 'dimensions', 'material'] as const).map((k) => (
              <div className="field" key={k}>
                <label htmlFor={k}>{t(`ad.${k}`)}</label>
                <input id={k} className="input" maxLength={k === 'dimensions' ? 120 : 80} value={form[k]} onChange={text(k)} />
              </div>
            ))}
            <div className="field">
              <label htmlFor="qty">{t('ad.quantity')}</label>
              <input id="qty" className="input" type="number" min={1} max={10000} value={form.quantity} onChange={text('quantity')} aria-invalid={!!errors.quantity} />
            </div>
          </div>
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="notes">{t('ad.notes')}</label>
            <textarea id="notes" className="textarea" maxLength={1000} value={form.notes} onChange={text('notes')} />
          </div>
        </details>

        {store && (
          <label className="checkbox card-flat">
            <input type="checkbox" checked={form.useStore} onChange={(e) => set('useStore', e.target.checked)} />
            <span>{t('sell.publishAsStore')}: <strong>{store.name}</strong></span>
          </label>
        )}

        <div className="alert alert-success">{t('sell.freeNote')}</div>
        {progress && <p className="muted" role="status">{t('sell.uploading', { done: progress.done, total: progress.total })}</p>}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Link to="/account/ads" className="btn btn-ghost">{t('common.cancel')}</Link>
          {(!editing || ad?.status === 'draft') && (
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void submit('draft')}>{t('sell.saveDraft')}</button>
          )}
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
            {busy ? <Spinner small /> : editing && ad && !['draft', 'rejected'].includes(ad.status) ? t('sell.saveChanges') : t('sell.submit')}
          </button>
        </div>
      </form>
    </div>
  );
}
