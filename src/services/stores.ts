import { supabase } from '../lib/supabase';
import type { Store } from '../types/models';

export async function listStores(opts: { featuredOnly?: boolean; limit?: number } = {}): Promise<Store[]> {
  let q = supabase.from('stores').select('*').eq('is_active', true).order('is_featured', { ascending: false }).order('created_at', { ascending: false });
  if (opts.featuredOnly) q = q.eq('is_featured', true);
  if (opts.limit) q = q.limit(opts.limit);
  const { data, error } = await q;
  if (error) throw error;
  return (data as Store[]) ?? [];
}

export async function getStoreBySlug(slug: string): Promise<Store | null> {
  const { data, error } = await supabase.from('stores').select('*').eq('slug', slug).maybeSingle();
  if (error) throw error;
  return data as Store | null;
}

export async function getStoreById(id: string): Promise<Store | null> {
  const { data } = await supabase.from('stores').select('*').eq('id', id).maybeSingle();
  return data as Store | null;
}

export async function getMyStore(userId: string): Promise<Store | null> {
  const { data } = await supabase.from('stores').select('*').eq('owner_id', userId).maybeSingle();
  return data as Store | null;
}

export type StoreInput = Omit<Store, 'id' | 'owner_id' | 'is_verified' | 'is_featured' | 'is_active' | 'created_at'>;

export async function saveStore(userId: string, input: StoreInput, id?: string): Promise<Store> {
  const q = id
    ? supabase.from('stores').update(input).eq('id', id).select('*').single()
    : supabase.from('stores').insert({ ...input, owner_id: userId }).select('*').single();
  const { data, error } = await q;
  if (error) throw error;
  return data as Store;
}
