import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera } from 'lucide-react';
import Seo from '../../components/Seo';
import Avatar from '../../components/Avatar';
import { LocationSelect } from '../../components/Selects';
import { LoadingBlock } from '../../components/Feedback';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getContacts, updateContacts, updateProfile, uploadPublicImage } from '../../services/profiles';
import { checkImage } from '../../utils/image';
import { formatEgyptPhone, toE164Egypt } from '../../utils/phone';
import { errorKey } from '../../utils/errors';

export default function Profile() {
  const { t } = useI18n();
  const { user, profile, refreshProfile } = useAuth();
  const { notify } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ full_name: '', bio: '', governorate_id: '', city_id: '' });
  const [whatsapp, setWhatsapp] = useState('');
  const [showWhatsapp, setShowWhatsapp] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!profile || !user) return;
    setForm({ full_name: profile.full_name, bio: profile.bio ?? '', governorate_id: profile.governorate_id ?? '', city_id: profile.city_id ?? '' });
    getContacts(user.id).then((c) => {
      // Default the WhatsApp field to the verified phone so most sellers don't have to type it again.
      const fallback = user.phone ? `+${user.phone.replace(/^\+/, '')}` : '';
      setWhatsapp(formatEgyptPhone(c?.whatsapp_number ?? fallback));
      setShowWhatsapp(c?.show_whatsapp ?? false);
      setLoaded(true);
    });
  }, [profile, user]);

  if (!profile || !user || !loaded) return <LoadingBlock />;

  const onAvatar = async (file: File | undefined) => {
    if (!file) return;
    const check = checkImage(file);
    if (check !== 'ok') { notify(t(check === 'type' ? 'validation.imageType' : 'validation.imageSize'), 'error'); return; }
    setUploading(true);
    try {
      const path = await uploadPublicImage('avatars', user.id, file, 400);
      await updateProfile(user.id, { avatar_url: path });
      await refreshProfile();
      notify(t('account.profileSaved'));
    } catch (e) {
      notify(t(errorKey(e) === 'errors.generic' ? 'errors.uploadFailed' : errorKey(e)), 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.full_name.trim().length < 2) errs.full_name = t('validation.minLength', { n: 2 });
    const wa = whatsapp.trim() ? toE164Egypt(whatsapp) : null;
    if (whatsapp.trim() && !wa) errs.whatsapp = t('validation.whatsapp');
    if (showWhatsapp && !wa) errs.whatsapp = t('validation.whatsapp');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await updateProfile(user.id, {
        full_name: form.full_name.trim(),
        bio: form.bio.trim() || null,
        governorate_id: form.governorate_id || null,
        city_id: form.city_id || null,
      });
      await updateContacts(user.id, { whatsapp_number: wa, show_whatsapp: showWhatsapp && !!wa });
      await refreshProfile();
      notify(t('account.profileSaved'));
    } catch (err) {
      notify(t(errorKey(err)), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack">
      <Seo title={t('account.profile')} noindex />
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>{t('account.profile')}</h1>
      <div className="card row" style={{ gap: 18 }}>
        <Avatar name={profile.full_name} url={profile.avatar_url} size="lg" />
        <div className="stack-sm">
          <strong>{t('account.avatar')}</strong>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onAvatar(e.target.files?.[0])} />
          <button type="button" className="btn btn-outline btn-sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
            <Camera size={16} /> {uploading ? t('common.saving') : t('account.changeAvatar')}
          </button>
        </div>
      </div>

      <form className="card stack" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="full_name">{t('auth.fullName')} *</label>
          <input id="full_name" className="input" maxLength={80} value={form.full_name} aria-invalid={!!errors.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          {errors.full_name && <span className="error">{errors.full_name}</span>}
        </div>
        <div className="field">
          <label htmlFor="bio">{t('account.bio')} <span className="muted small">({t('common.optional')})</span></label>
          <textarea id="bio" className="textarea" rows={4} maxLength={1000} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </div>
        <div className="form-grid">
          <LocationSelect idPrefix="profile-loc" governorateId={form.governorate_id} cityId={form.city_id}
            onChange={(g, c) => setForm({ ...form, governorate_id: g, city_id: c })} />
        </div>
        <div className="field">
          <label htmlFor="wa">{t('account.whatsapp')}</label>
          <input id="wa" className="input" type="tel" inputMode="tel" dir="ltr" placeholder="01012345678" value={whatsapp} aria-invalid={!!errors.whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)} />
          {errors.whatsapp && <span className="error">{errors.whatsapp}</span>}
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={showWhatsapp} onChange={(e) => setShowWhatsapp(e.target.checked)} />
          <span>{t('account.showWhatsapp')}<br /><span className="small muted">{t('account.whatsappHint')}</span></span>
        </label>
        <div>
          <button className="btn btn-primary" disabled={saving}>{saving ? t('common.saving') : t('common.save')}</button>
        </div>
      </form>
    </div>
  );
}
