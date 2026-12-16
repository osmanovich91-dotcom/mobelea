// Admin / moderator data access. Every call here is also enforced server-side by
// RLS policies, guard triggers and security-definer RPCs that check is_staff()/is_admin().
import { supabase } from '../lib/supabase';
import type {
  AdminUserRow, Advertisement, AppRole, AdStatus, AuditLog, Banner, Report, ReportStatus, Review, ReviewStatus, SellerType, Store,
} from '../types/models';

function check<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

export type DashboardStats = Record<string, number>;
export interface DayPoint { day: string; registrations: number; listings: number; sold: number; messages: number }

export async function dashboardStats(): Promise<DashboardStats> {
  return check(await supabase.rpc('admin_dashboard_stats')) as DashboardStats;
}

export async function timeseries(days = 30): Promise<DayPoint[]> {
  const rows = check(await supabase.rpc('admin_timeseries', { p_days: days })) as DayPoint[];
  return rows.map((r) => ({ ...r, registrations: Number(r.registrations), listings: Number(r.listings), sold: Number(r.sold), messages: Number(r.messages) }));
}

// ---------- Users ----------
export async function listUsers(query: string, page: number, pageSize = 25): Promise<AdminUserRow[]> {
  return check(await supabase.rpc('admin_list_users', { p_query: query || null, p_limit: pageSize, p_offset: (page - 1) * pageSize })) as AdminUserRow[];
}

export async function setSuspended(userId: string, suspended: boolean, reason: string | null): Promise<void> {
  check(await supabase.from('profiles').update({ is_suspended: suspended, suspended_reason: suspended ? reason : null }).eq('id', userId));
}

export async function setRole(userId: string, role: AppRole, grant: boolean): Promise<void> {
  check(await supabase.rpc('admin_set_role', { p_user: userId, p_role: role, p_grant: grant }));
}

export async function setSellerType(userId: string, sellerType: SellerType): Promise<void> {
  check(await supabase.from('profiles').update({ seller_type: sellerType }).eq('id', userId));
}

// ---------- Advertisements ----------
export type AdminAd = Advertisement & { seller: { full_name: string } | null };

export async function listAdsForAdmin(opts: { status?: AdStatus; query?: string; page: number; pageSize?: number }): Promise<{ rows: AdminAd[]; total: number }> {
  const size = opts.pageSize ?? 20;
  let q = supabase
    .from('advertisements')
    .select('*, seller:profiles!advertisements_seller_id_fkey(full_name), advertisement_images(storage_path, position, is_main)', { count: 'exact' })
    .order(opts.status === 'pending' ? 'updated_at' : 'created_at', { ascending: opts.status === 'pending' })
    .range((opts.page - 1) * size, opts.page * size - 1);
  if (opts.status) q = q.eq('status', opts.status);
  if (opts.query) q = q.ilike('title', `%${opts.query}%`);
  const { data, error, count } = await q;
  if (error) throw error;
  return { rows: (data as AdminAd[]) ?? [], total: count ?? 0 };
}

export async function moderateAd(id: string, patch: Partial<Pick<Advertisement, 'status' | 'rejection_reason' | 'is_featured' | 'featured_until'>>): Promise<void> {
  check(await supabase.from('advertisements').update(patch).eq('id', id));
}

export async function deleteAdAsAdmin(id: string): Promise<void> {
  check(await supabase.from('advertisements').delete().eq('id', id));
}

// ---------- Reports ----------
export async function listReports(status: ReportStatus | ''): Promise<Report[]> {
  let q = supabase.from('reports').select('*').order('created_at', { ascending: false }).limit(200);
  if (status) q = q.eq('status', status);
  return check(await q) as Report[];
}

export async function updateReport(id: string, patch: { status?: ReportStatus; admin_note?: string | null }): Promise<void> {
  const full = patch.status && ['resolved', 'dismissed'].includes(patch.status) ? { ...patch, resolved_at: new Date().toISOString() } : patch;
  check(await supabase.from('reports').update(full).eq('id', id));
}

export async function reportedMessage(reportId: string): Promise<{ body: string | null; sender_name: string | null; sender_id: string; created_at: string } | null> {
  const rows = check(await supabase.rpc('admin_reported_message', { p_report: reportId })) as { body: string | null; sender_name: string | null; sender_id: string; created_at: string }[];
  return rows[0] ?? null;
}

// ---------- Reviews ----------
export type AdminReview = Review & { seller: { full_name: string } | null; advertisement: { title: string } | null };

export async function listReviews(status: ReviewStatus | ''): Promise<AdminReview[]> {
  let q = supabase
    .from('reviews')
    .select('*, reviewer:profiles!reviews_reviewer_id_fkey(full_name, avatar_url), seller:profiles!reviews_seller_id_fkey(full_name), advertisement:advertisements(title)')
    .order('created_at', { ascending: false })
    .limit(200);
  if (status) q = q.eq('status', status);
  return check(await q) as AdminReview[];
}

export async function moderateReview(id: string, status: ReviewStatus, note: string | null): Promise<void> {
  check(await supabase.from('reviews').update({ status, moderation_note: note }).eq('id', id));
}

// ---------- Stores ----------
export async function listAllStores(): Promise<Store[]> {
  return check(await supabase.from('stores').select('*').order('created_at', { ascending: false })) as Store[];
}

export async function updateStoreFlags(id: string, patch: Partial<Pick<Store, 'is_verified' | 'is_featured' | 'is_active'>>): Promise<void> {
  check(await supabase.from('stores').update(patch).eq('id', id));
}

// ---------- Reference data (categories, subcategories, governorates, cities) ----------
export type RefTable = 'categories' | 'subcategories' | 'governorates' | 'cities';

export async function upsertRef(table: RefTable, row: Record<string, unknown>): Promise<void> {
  const { id, ...rest } = row;
  check(id ? await supabase.from(table).update(rest).eq('id', id as string) : await supabase.from(table).insert(rest));
}

export async function swapOrder(table: RefTable, a: { id: string; sort_order: number }, b: { id: string; sort_order: number }): Promise<void> {
  // Two updates; if the second fails, the first is rolled back by re-applying the old value.
  check(await supabase.from(table).update({ sort_order: b.sort_order }).eq('id', a.id));
  const res = await supabase.from(table).update({ sort_order: a.sort_order }).eq('id', b.id);
  if (res.error) {
    await supabase.from(table).update({ sort_order: a.sort_order }).eq('id', a.id);
    throw res.error;
  }
}

// ---------- Site content ----------
export async function getSetting<T>(key: string): Promise<T | null> {
  const { data } = await supabase.from('site_settings').select('value').eq('key', key).maybeSingle();
  return (data?.value as T) ?? null;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  check(await supabase.from('site_settings').upsert({ key, value }));
}

export async function listBanners(): Promise<Banner[]> {
  return check(await supabase.from('homepage_banners').select('*').order('sort_order')) as Banner[];
}

export async function saveBanner(b: Partial<Banner>): Promise<void> {
  const { id, ...rest } = b;
  check(id ? await supabase.from('homepage_banners').update(rest).eq('id', id) : await supabase.from('homepage_banners').insert(rest));
}

export async function deleteBanner(id: string): Promise<void> {
  check(await supabase.from('homepage_banners').delete().eq('id', id));
}

// ---------- Audit ----------
export type AuditRow = AuditLog & { admin: { full_name: string } | null };

export async function listAudit(page: number, pageSize = 50): Promise<{ rows: AuditRow[]; total: number }> {
  const { data, error, count } = await supabase
    .from('admin_audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw error;
  const logs = (data as AuditLog[]) ?? [];
  // admin_id references auth.users, so admin names are looked up from profiles separately.
  const ids = [...new Set(logs.map((l) => l.admin_id).filter(Boolean))] as string[];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: ps } = await supabase.from('profiles').select('id, full_name').in('id', ids);
    for (const p of (ps as { id: string; full_name: string }[]) ?? []) names.set(p.id, p.full_name);
  }
  return { rows: logs.map((l) => ({ ...l, admin: l.admin_id ? { full_name: names.get(l.admin_id) ?? '—' } : null })), total: count ?? 0 };
}
