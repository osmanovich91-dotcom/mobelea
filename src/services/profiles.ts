import { supabase } from '../lib/supabase';
import { compressImage } from '../utils/image';
import { randomFileName, type PublicBucket } from '../utils/storage';
import type { Profile, ProfileContacts, Review } from '../types/models';

export async function getProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function updateProfile(id: string, patch: Partial<Pick<Profile, 'full_name' | 'bio' | 'avatar_url' | 'governorate_id' | 'city_id' | 'preferred_language'>>): Promise<void> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', id);
  if (error) throw error;
}

export async function getContacts(id: string): Promise<ProfileContacts | null> {
  const { data } = await supabase.from('profile_contacts').select('*').eq('user_id', id).maybeSingle();
  return data as ProfileContacts | null;
}

export async function updateContacts(id: string, patch: Partial<Pick<ProfileContacts, 'whatsapp_number' | 'show_whatsapp'>>): Promise<void> {
  const { error } = await supabase.from('profile_contacts').update(patch).eq('user_id', id);
  if (error) throw error;
}

/** Uploads an image into the user's own folder of a public bucket; returns the storage path. */
export async function uploadPublicImage(bucket: PublicBucket, userId: string, file: File, maxWidth = 800): Promise<string> {
  const compressed = await compressImage(file, maxWidth);
  const path = `${userId}/${randomFileName('webp')}`;
  const { error } = await supabase.storage.from(bucket).upload(path, compressed, { contentType: 'image/webp', cacheControl: '31536000' });
  if (error) throw error;
  return path;
}

export async function sellerSummary(id: string): Promise<{ active_ads: number; sold_ads: number; rating_avg: number | null; rating_count: number }> {
  const { data } = await supabase.rpc('seller_summary', { p_seller: id });
  const row = (data as { active_ads: number; sold_ads: number; rating_avg: number | null; rating_count: number }[] | null)?.[0];
  return row ?? { active_ads: 0, sold_ads: 0, rating_avg: null, rating_count: 0 };
}

export async function sellerReviews(id: string): Promise<Review[]> {
  const { data } = await supabase
    .from('reviews')
    .select('*, reviewer:profiles!reviews_reviewer_id_fkey(full_name, avatar_url)')
    .eq('seller_id', id)
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(50);
  return (data as Review[]) ?? [];
}

/** Ads this user bought from the seller (seller confirmed) and has not reviewed yet. */
export async function reviewableAds(sellerId: string, userId: string): Promise<{ id: string; title: string }[]> {
  const { data } = await supabase
    .from('advertisements')
    .select('id, title, reviews(id, reviewer_id)')
    .eq('seller_id', sellerId)
    .eq('status', 'sold')
    .eq('sold_to_user_id', userId);
  return ((data as { id: string; title: string; reviews: { reviewer_id: string }[] }[]) ?? [])
    .filter((a) => !a.reviews.some((r) => r.reviewer_id === userId))
    .map(({ id, title }) => ({ id, title }));
}

export async function submitReview(input: { seller_id: string; reviewer_id: string; advertisement_id: string; rating: number; comment: string | null }): Promise<void> {
  const { error } = await supabase.from('reviews').insert(input);
  if (error) throw error;
}
