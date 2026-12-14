import { supabase } from '../lib/supabase';

export type PublicBucket = 'ad-images' | 'avatars' | 'store-media' | 'site-media';

/** Public URL for a file in a public bucket. Full URLs are returned unchanged. */
export function publicUrl(path: string | null | undefined, bucket: PublicBucket = 'ad-images'): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** Resized rendition via Supabase image transformations when available, otherwise the original. */
export function adImageUrl(path: string | null | undefined, width?: number): string | null {
  const url = publicUrl(path, 'ad-images');
  if (!url || !width || import.meta.env.VITE_IMAGE_TRANSFORMS !== 'true') return url;
  return url.replace('/object/public/', '/render/image/public/') + `?width=${width}&resize=contain&quality=75`;
}

export function randomFileName(ext: string): string {
  return `${crypto.randomUUID()}.${ext}`;
}
