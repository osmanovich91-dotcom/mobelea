import { useState } from 'react';
import { ChevronLeft, ChevronRight, Sofa } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { adImageUrl } from '../utils/storage';
import type { AdImage } from '../types/models';

export default function Gallery({ images, title }: { images: AdImage[]; title: string }) {
  const { t } = useI18n();
  const [i, setI] = useState(0);
  if (!images.length) {
    return <div className="gallery-main" style={{ display: 'grid', placeItems: 'center', color: 'var(--beige)' }}><Sofa size={96} strokeWidth={1} /></div>;
  }
  const go = (d: number) => setI((cur) => (cur + d + images.length) % images.length);
  return (
    <div>
      <div className="gallery-main" onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}>
        <img src={adImageUrl(images[i].storage_path, 1200) ?? ''} alt={`${title} – ${t('ad.imageOf', { n: i + 1, total: images.length })}`} />
        {images.length > 1 && (
          <>
            <button className="icon-btn gallery-nav prev" onClick={() => go(-1)} aria-label={t('common.previous')}><ChevronLeft size={22} /></button>
            <button className="icon-btn gallery-nav next" onClick={() => go(1)} aria-label={t('common.next')}><ChevronRight size={22} /></button>
            <span className="gallery-count">{i + 1} / {images.length}</span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="gallery-thumbs">
          {images.map((img, idx) => (
            <button key={img.id} onClick={() => setI(idx)} aria-current={idx === i} aria-label={t('ad.imageOf', { n: idx + 1, total: images.length })}>
              <img src={adImageUrl(img.storage_path, 200) ?? ''} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
