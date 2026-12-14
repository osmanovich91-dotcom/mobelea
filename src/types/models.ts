// Domain types mirroring the Supabase schema (supabase/migrations).
// Regenerate full database types with: npm run gen:types (requires the Supabase CLI and a login).

export type Lang = 'ar' | 'en';
export type AdStatus = 'draft' | 'pending' | 'active' | 'rejected' | 'paused' | 'sold' | 'expired';
export type AdCondition = 'new' | 'used';
export type UsedCondition = 'like_new' | 'excellent' | 'good' | 'fair';
export type SellerType = 'individual' | 'store';
export type AppRole = 'admin' | 'moderator';
export type ReportTarget = 'advertisement' | 'user' | 'message' | 'review';
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';
export type ReportReason = 'spam' | 'fraud' | 'prohibited' | 'wrong_category' | 'offensive' | 'duplicate' | 'sold' | 'other';

export const USED_CONDITIONS: UsedCondition[] = ['like_new', 'excellent', 'good', 'fair'];
export const AD_STATUSES: AdStatus[] = ['draft', 'pending', 'active', 'rejected', 'paused', 'sold', 'expired'];
export const REPORT_REASONS: ReportReason[] = ['spam', 'fraud', 'prohibited', 'wrong_category', 'offensive', 'duplicate', 'sold', 'other'];

export interface Named {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  sort_order: number;
  is_active: boolean;
}
export interface Governorate extends Named {}
export interface City extends Named { governorate_id: string }
export interface Category extends Named { icon: string | null; image_url: string | null }
export interface Subcategory extends Named { category_id: string }

export interface Profile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  bio: string | null;
  seller_type: SellerType;
  governorate_id: string | null;
  city_id: string | null;
  phone_verified: boolean;
  preferred_language: Lang;
  is_suspended: boolean;
  suspended_reason: string | null;
  created_at: string;
}

export interface ProfileContacts {
  user_id: string;
  whatsapp_number: string | null;
  show_whatsapp: boolean;
}

export interface Store {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  governorate_id: string | null;
  city_id: string | null;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  category_ids: string[];
  is_verified: boolean;
  is_featured: boolean;
  is_active: boolean;
  created_at: string;
}

export interface AdImage {
  id: string;
  advertisement_id: string;
  storage_path: string;
  position: number;
  is_main: boolean;
}

export interface Advertisement {
  id: string;
  seller_id: string;
  store_id: string | null;
  title: string;
  description: string;
  category_id: string;
  subcategory_id: string | null;
  condition: AdCondition;
  used_condition: UsedCondition | null;
  price: number;
  governorate_id: string;
  city_id: string;
  area: string | null;
  brand: string | null;
  color: string | null;
  dimensions: string | null;
  material: string | null;
  quantity: number;
  notes: string | null;
  status: AdStatus;
  rejection_reason: string | null;
  is_featured: boolean;
  featured_until: string | null;
  published_at: string | null;
  expires_at: string | null;
  sold_at: string | null;
  sold_to_user_id: string | null;
  view_count: number;
  contact_count: number;
  created_at: string;
  updated_at: string;
  advertisement_images?: AdImage[];
}

/** Row shape returned by search_advertisements() and used by AdCard */
export interface AdCardData {
  id: string;
  title: string;
  price: number;
  condition: AdCondition;
  used_condition: UsedCondition | null;
  governorate_id: string;
  city_id: string;
  area?: string | null;
  published_at: string | null;
  is_featured?: boolean;
  store_id?: string | null;
  seller_id?: string;
  status: AdStatus;
  main_image: string | null;
  total_count?: number;
}

export interface ConversationSummary {
  conversation_id: string;
  advertisement_id: string | null;
  ad_title: string | null;
  ad_image: string | null;
  ad_status: AdStatus | null;
  other_user_id: string | null;
  other_name: string | null;
  other_avatar: string | null;
  last_message_at: string;
  last_message_preview: string | null;
  unread_count: number;
  is_blocked: boolean;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
  attachment_path: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title_en: string;
  title_ar: string;
  body_en: string | null;
  body_ar: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Review {
  id: string;
  seller_id: string;
  reviewer_id: string;
  advertisement_id: string;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  moderation_note: string | null;
  created_at: string;
  reviewer?: { full_name: string; avatar_url: string | null } | null;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: ReportTarget;
  advertisement_id: string | null;
  reported_user_id: string | null;
  message_id: string | null;
  review_id: string | null;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  admin_note: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface Banner {
  id: string;
  title_en: string;
  title_ar: string;
  subtitle_en: string | null;
  subtitle_ar: string | null;
  image_url: string | null;
  link: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface AuditLog {
  id: string;
  admin_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AdminUserRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  phone_verified: boolean;
  seller_type: SellerType;
  is_suspended: boolean;
  suspended_reason: string | null;
  roles: AppRole[];
  ads_count: number;
  created_at: string;
  last_sign_in_at: string | null;
  total_count: number;
}

export interface HomepageSections {
  featured: boolean;
  recent: boolean;
  new: boolean;
  used: boolean;
  nearby: boolean;
  stores: boolean;
  how_it_works: boolean;
  why_us: boolean;
}
