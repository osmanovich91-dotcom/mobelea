import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { checkImage } from '../utils/image';
import type { EditorImage } from '../services/ads';

export const MAX_IMAGES = 10;

interface Props {
  images: EditorImage[];
  onChange: (images: EditorImage[]) => void;
  onError: (message: string) => void;
  invalid?: boolean;
}

/** Multi-image picker: preview, choose main (first), reorder, remove. Files upload on submit. */
export default function ImageUploader({ images, onChange, onError, invalid }: Props) {
  const { t, dir } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const addFiles = (files: FileList | File[]) => {
    const next = [...images];
    for (const file of Array.from(files)) {
      if (next.length >= MAX_IMAGES) {
        onError(t('validation.maxImages'));
        break;
      }
      const check = checkImage(file);
      if (check === 'type') { onError(t('validation.imageType')); continue; }
      if (check === 'size') { onError(t('validation.imageSize')); continue; }
      next.push({ key: crypto.randomUUID(), file, preview: URL.createObjectURL(file) });
    }
    onChange(next);
  };

  const move = (idx: number, delta: number) => {
    const to = idx + delta;
    if (to < 0 || to >= images.length) return;
    const next = [...images];
    [next[idx], next[to]] = [next[to], next[idx]];
    onChange(next);
  };
  const makeMain = (idx: number) => {
    const next = [...images];
    const [img] = next.splice(idx, 1);
    onChange([img, ...next]);
  };
  const remove = (idx: number) => {
    const img = images[idx];
    if (img.file) URL.revokeObjectURL(img.preview);
    onChange(images.filter((_, i) => i !== idx));
  };
  // In RTL "earlier" is to the right
  const EarlierIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const LaterIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div>
      <div
        className={`dropzone${drag ? ' drag' : ''}`}
        style={invalid ? { borderColor: 'var(--danger)' } : undefined}
        role="button"
        tabIndex={0}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
      >
        <ImagePlus size={36} color="var(--gold)" />
        <p className="mb-0" style={{ fontWeight: 600, color: 'var(--green)' }}>{t('sell.dropPhotos')}</p>
        <p className="small muted mb-0">{t('sell.photosHint')} ({images.length}/{MAX_IMAGES})</p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden
          onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
      </div>
      {images.length > 0 && (
        <div className="thumb-grid">
          {images.map((img, idx) => (
            <div key={img.key} className={`thumb${idx === 0 ? ' main' : ''}`}>
              <img src={img.preview} alt="" />
              {idx === 0 && <span className="pill pill-gold thumb-tag">{t('sell.mainPhoto')}</span>}
              <div className="thumb-actions">
                <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label={t('sell.moveLeft')} title={t('sell.moveLeft')}><EarlierIcon size={15} /></button>
                {idx !== 0 && <button type="button" onClick={() => makeMain(idx)} aria-label={t('sell.setMain')} title={t('sell.setMain')}><Star size={15} /></button>}
                <button type="button" onClick={() => move(idx, 1)} disabled={idx === images.length - 1} aria-label={t('sell.moveRight')} title={t('sell.moveRight')}><LaterIcon size={15} /></button>
                <button type="button" onClick={() => remove(idx)} aria-label={t('sell.removePhoto')} title={t('sell.removePhoto')}><Trash2 size={15} color="var(--danger)" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
