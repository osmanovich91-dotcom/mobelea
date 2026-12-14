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
