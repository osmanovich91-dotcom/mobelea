export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

export type ImageCheck = 'ok' | 'type' | 'size';

export function checkImage(file: File): ImageCheck {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return 'type';
  if (file.size > MAX_SOURCE_BYTES) return 'size';
  return 'ok';
}

/** Compress to WebP, max 1600px and ~1 MB, before upload (bucket limit is 5 MB). */
export async function compressImage(file: File, maxWidth = 1600): Promise<File> {
  // Loaded on demand so the compression library stays out of the initial bundle.
  const { default: imageCompression } = await import('browser-image-compression');
  const out = await imageCompression(file, {
    maxSizeMB: 1,
    maxWidthOrHeight: maxWidth,
    useWebWorker: true,
    fileType: 'image/webp',
    initialQuality: 0.82,
  });
  return new File([out], file.name.replace(/\.\w+$/, '') + '.webp', { type: 'image/webp' });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image load failed'));
    img.src = src;
  });
}

/**
 * Stamps a light Mobelea logo watermark in the centre of an ad photo.
 * Low opacity keeps the furniture fully visible while marking the photo as published on Mobelea.
 */
export async function watermarkImage(file: File, opacity = 0.4): Promise<File> {
  const { default: logoUrl } = await import('../assets/logo-light.png');
  const photoUrl = URL.createObjectURL(file);
  try {
    const [photo, logo] = await Promise.all([loadImage(photoUrl), loadImage(logoUrl)]);
    const canvas = document.createElement('canvas');
    canvas.width = photo.naturalWidth;
    canvas.height = photo.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(photo, 0, 0);
    // About 45% of the photo width, never taller than 22% of its height.
    let w = canvas.width * 0.45;
    let h = (w * logo.naturalHeight) / logo.naturalWidth;
    if (h > canvas.height * 0.22) {
      h = canvas.height * 0.22;
      w = (h * logo.naturalWidth) / logo.naturalHeight;
    }
    // White logo with a soft shadow so it stays readable on both light and dark photos.
    ctx.globalAlpha = opacity;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = Math.max(4, w * 0.012);
    ctx.drawImage(logo, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'transparent';
    // Older Safari cannot encode WebP and silently returns PNG; use JPEG there instead.
    let blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.85));
    if (!blob || blob.type !== 'image/webp') blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    if (!blob) return file;
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.' + ext, { type: blob.type });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(photoUrl);
  }
}
