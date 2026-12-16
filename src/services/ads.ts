import { supabase } from '../lib/supabase';
import { compressImage, watermarkImage } from '../utils/image';
import { randomFileName } from '../utils/storage';
import type { AdCardData, AdCondition, Advertisement, AdStatus, SellerType, UsedCondition } from '../types/models';

export const PAGE_SIZE = 24;

export interface SearchParams {
  q?: string;
  category?: string;
  subcategory?: string;
  condition?: AdCondition;
  usedCondition?: UsedCondition;
  minPrice?: number;
  maxPrice?: number;
  governorate?: string;
  city?: string;
  sellerType?: SellerType;
  withinDays?: number;
  store?: string;
  seller?: string;
  featuredOnly?: boolean;
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'relevance';
  page?: number;
  limit?: number;
}

export async function searchAds(p: SearchParams): Promise<{ items: AdCardData[]; total: number }> {
  const limit = p.limit ?? PAGE_SIZE;
  const { data, error } = await supabase.rpc('search_advertisements', {
    p_query: p.q || null,
    p_category: p.category || null,
    p_subcategory: p.subcategory || null,
    p_condition: p.condition || null,
    p_used_condition: p.usedCondition || null,
    p_min_price: p.minPrice ?? null,
    p_max_price: p.maxPrice ?? null,
    p_governorate: p.governorate || null,
    p_city: p.city || null,
    p_seller_type: p.sellerType || null,
    p_published_within_days: p.withinDays ?? null,
    p_store: p.store || null,
    p_seller: p.seller || null,
    p_featured_only: p.featuredOnly ?? false,
    p_sort: p.sort ?? (p.q ? 'relevance' : 'newest'),
    p_limit: limit,
    p_offset: ((p.page ?? 1) - 1) * limit,
  });
  if (error) throw error;
  const items = (data as AdCardData[]) ?? [];
  return { items, total: items[0]?.total_count ?? 0 };
}

const AD_SELECT = '*, advertisement_images(id, advertisement_id, storage_path, position, is_main)';

function sortImages(ad: Advertisement): Advertisement {
  ad.advertisement_images?.sort((a, b) => Number(b.is_main) - Number(a.is_main) || a.position - b.position);
  return ad;
}

export async function getAd(id: string): Promise<Advertisement | null> {
  const { data, error } = await supabase.from('advertisements').select(AD_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? sortImages(data as Advertisement) : null;
}

export async function listMyAds(userId: string, status?: AdStatus): Promise<Advertisement[]> {
  let q = supabase.from('advertisements').select(AD_SELECT).eq('seller_id', userId).order('created_at', { ascending: false });
  if (status) q = q.eq('status', status);
  const { data, error } = await q;
  if (error) throw error;
  return ((data as Advertisement[]) ?? []).map(sortImages);
}

export function cardFromAd(ad: Advertisement): AdCardData {
  const img = ad.advertisement_images?.[0]?.storage_path ?? null;
  return { ...ad, main_image: img };
}

export function recordView(id: string): void {
  void supabase.rpc('record_ad_view', { p_ad: id });
}

export async function hasWhatsapp(id: string): Promise<boolean> {
  const { data } = await supabase.rpc('ad_has_whatsapp', { p_ad: id });
  return Boolean(data);
}

export async function getWhatsapp(id: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_whatsapp_contact', { p_ad: id });
  if (error) throw error;
  return (data as string | null) ?? null;
}

export type AdInput = Pick<
  Advertisement,
  'title' | 'description' | 'category_id' | 'subcategory_id' | 'condition' | 'used_condition' | 'price' | 'governorate_id' | 'city_id' | 'area' | 'brand' | 'color' | 'dimensions' | 'material' | 'quantity' | 'notes' | 'store_id'
>;

/** A photo in the editor: either already uploaded (path) or a new local file. */
export interface EditorImage {
  key: string;
  path?: string;
  file?: File;
  preview: string;
}

async function uploadImages(userId: string, images: EditorImage[], onProgress?: (done: number, total: number) => void): Promise<string[]> {
  const toUpload = images.filter((i) => i.file).length;
  let done = 0;
  const paths: string[] = [];
  for (const img of images) {
    if (img.path) {
      paths.push(img.path);
      continue;
    }
    const compressed = await watermarkImage(await compressImage(img.file!));
    const ext = compressed.type === 'image/jpeg' ? 'jpg' : 'webp';
    const path = `${userId}/${randomFileName(ext)}`;
    const { error } = await supabase.storage.from('ad-images').upload(path, compressed, { contentType: compressed.type, cacheControl: '31536000' });
    if (error) throw error;
    paths.push(path);
    done += 1;
    onProgress?.(done, toUpload);
  }
  return paths;
}

/** Replaces the ad's image rows with the given ordered list (first = main). */
async function syncImages(adId: string, paths: string[], previous: string[]): Promise<void> {
  const del = await supabase.from('advertisement_images').delete().eq('advertisement_id', adId);
  if (del.error) throw del.error;
  if (paths.length) {
    const rows = paths.map((storage_path, position) => ({ advertisement_id: adId, storage_path, position, is_main: position === 0 }));
    const ins = await supabase.from('advertisement_images').insert(rows);
    if (ins.error) throw ins.error;
  }
  const removed = previous.filter((p) => !paths.includes(p));
  if (removed.length) await supabase.storage.from('ad-images').remove(removed);
}

export async function saveAd(
  userId: string,
  input: AdInput,
  images: EditorImage[],
  opts: { id?: string; status?: AdStatus; previousPaths?: string[]; onProgress?: (done: number, total: number) => void },
): Promise<string> {
  const paths = await uploadImages(userId, images, opts.onProgress);
  let id = opts.id;
  if (id) {
    const patch: Record<string, unknown> = { ...input };
    if (opts.status) patch.status = opts.status;
    const { error } = await supabase.from('advertisements').update(patch).eq('id', id);
    if (error) throw error;
  } else {
    const { data, error } = await supabase
      .from('advertisements')
      .insert({ ...input, seller_id: userId, status: opts.status ?? 'pending' })
      .select('id')
      .single();
    if (error) throw error;
    id = (data as { id: string }).id;
  }
  await syncImages(id, paths, opts.previousPaths ?? []);
  return id;
}

export async function setAdStatus(id: string, status: AdStatus, extra: Record<string, unknown> = {}): Promise<void> {
  const { error } = await supabase.from('advertisements').update({ status, ...extra }).eq('id', id);
  if (error) throw error;
}

export async function renewAd(id: string): Promise<void> {
  const { error } = await supabase.rpc('renew_advertisement', { p_ad: id });
  if (error) throw error;
}

export async function deleteAd(ad: Advertisement): Promise<void> {
  const paths = (ad.advertisement_images ?? []).map((i) => i.storage_path);
  const { error } = await supabase.from('advertisements').delete().eq('id', ad.id);
  if (error) throw error;
  if (paths.length) await supabase.storage.from('ad-images').remove(paths);
}

export async function buyerCandidates(id: string): Promise<{ user_id: string; full_name: string; avatar_url: string | null }[]> {
  const { data, error } = await supabase.rpc('ad_buyer_candidates', { p_ad: id });
  if (error) throw error;
  return (data as { user_id: string; full_name: string; avatar_url: string | null }[]) ?? [];
}
