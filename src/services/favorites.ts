import { supabase } from '../lib/supabase';
import type { Advertisement } from '../types/models';

export async function listFavoriteIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase.from('favorites').select('advertisement_id').eq('user_id', userId);
  if (error) throw error;
  return ((data as { advertisement_id: string }[]) ?? []).map((r) => r.advertisement_id);
}

export async function listFavorites(userId: string): Promise<{ id: string; created_at: string; advertisement_id: string; ad: Advertisement | null }[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select('id, created_at, advertisement_id, ad:advertisements(*, advertisement_images(id, advertisement_id, storage_path, position, is_main))')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as { id: string; created_at: string; advertisement_id: string; ad: Advertisement | null }[]) ?? [];
}

export async function addFavorite(userId: string, adId: string): Promise<void> {
  const { error } = await supabase.from('favorites').upsert({ user_id: userId, advertisement_id: adId }, { onConflict: 'user_id,advertisement_id' });
  if (error) throw error;
}

export async function removeFavorite(userId: string, adId: string): Promise<void> {
  const { error } = await supabase.from('favorites').delete().eq('user_id', userId).eq('advertisement_id', adId);
  if (error) throw error;
}
