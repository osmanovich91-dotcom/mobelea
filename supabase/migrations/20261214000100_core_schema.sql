-- Mobelea.com core schema
-- Tables, enums, indexes and constraints. RLS and functions live in later migrations.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'moderator');
create type public.seller_type as enum ('individual', 'store');
create type public.ad_status as enum ('draft', 'pending', 'active', 'rejected', 'paused', 'sold', 'expired');
create type public.ad_condition as enum ('new', 'used');
create type public.used_condition as enum ('like_new', 'excellent', 'good', 'fair');
create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.report_target as enum ('advertisement', 'user', 'message', 'review');
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
create type public.store_member_role as enum ('owner', 'staff');

-- ---------------------------------------------------------------------------
-- Shared trigger: updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Locations
-- ---------------------------------------------------------------------------
create table public.governorates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_en text not null,
  name_ar text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cities (
  id uuid primary key default gen_random_uuid(),
  governorate_id uuid not null references public.governorates(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name_en text not null,
  name_ar text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (governorate_id, slug)
);
create index cities_governorate_idx on public.cities (governorate_id);

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_en text not null,
  name_ar text not null,
  icon text,
  image_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name_en text not null,
  name_ar text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, slug)
);
create index subcategories_category_idx on public.subcategories (category_id);

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  avatar_url text,
  bio text check (char_length(bio) <= 1000),
  seller_type public.seller_type not null default 'individual',
  governorate_id uuid references public.governorates(id) on delete set null,
  city_id uuid references public.cities(id) on delete set null,
  phone_verified boolean not null default false,       -- mirrored from auth.users.phone_confirmed_at
  preferred_language text not null default 'ar' check (preferred_language in ('ar', 'en')),
  is_suspended boolean not null default false,
  suspended_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Private contact details: readable only by the owner and admins.
create table public.profile_contacts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  whatsapp_number text check (whatsapp_number is null or whatsapp_number ~ '^\+20[0-9]{10}$'),
  show_whatsapp boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, role)
);

create table public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);

-- ---------------------------------------------------------------------------
-- Stores (professional sellers)
-- ---------------------------------------------------------------------------
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  name text not null check (char_length(name) between 2 and 120),
  description text check (char_length(description) <= 3000),
  logo_url text,
  cover_url text,
  governorate_id uuid references public.governorates(id) on delete set null,
  city_id uuid references public.cities(id) on delete set null,
  address text check (char_length(address) <= 300),
  phone text check (phone is null or phone ~ '^\+?[0-9 ]{7,20}$'),
  whatsapp text check (whatsapp is null or whatsapp ~ '^\+20[0-9]{10}$'),
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  website text,
  category_ids uuid[] not null default '{}',
  is_verified boolean not null default false,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.store_members (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.store_member_role not null default 'staff',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, user_id)
);
create index store_members_user_idx on public.store_members (user_id);

-- ---------------------------------------------------------------------------
-- Advertisements
-- ---------------------------------------------------------------------------
create table public.advertisements (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  title text not null check (char_length(title) between 3 and 120),
  description text not null check (char_length(description) between 10 and 5000),
  category_id uuid not null references public.categories(id),
  subcategory_id uuid references public.subcategories(id),
  condition public.ad_condition not null,
  used_condition public.used_condition,
  price numeric(12, 2) not null check (price >= 0 and price <= 100000000),
  governorate_id uuid not null references public.governorates(id),
  city_id uuid not null references public.cities(id),
  area text check (char_length(area) <= 120),
  brand text check (char_length(brand) <= 80),
  color text check (char_length(color) <= 60),
  dimensions text check (char_length(dimensions) <= 120),
  material text check (char_length(material) <= 80),
  quantity int not null default 1 check (quantity between 1 and 10000),
  notes text check (char_length(notes) <= 1000),
  status public.ad_status not null default 'pending',
  rejection_reason text,
  is_featured boolean not null default false,
  featured_until timestamptz,
  published_at timestamptz,
  expires_at timestamptz,
  sold_at timestamptz,
  sold_to_user_id uuid references public.profiles(id) on delete set null,
  view_count int not null default 0,
  contact_count int not null default 0,
  search_vector tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(brand, '') || ' ' || coalesce(material, '') || ' ' || coalesce(color, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'C')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((condition = 'used') = (used_condition is not null))
);
create index ads_public_idx on public.advertisements (status, published_at desc);
create index ads_seller_idx on public.advertisements (seller_id, created_at desc);
create index ads_store_idx on public.advertisements (store_id) where store_id is not null;
create index ads_category_idx on public.advertisements (category_id, subcategory_id);
create index ads_location_idx on public.advertisements (governorate_id, city_id);
create index ads_price_idx on public.advertisements (price);
create index ads_search_idx on public.advertisements using gin (search_vector);
create index ads_title_trgm_idx on public.advertisements using gin (title extensions.gin_trgm_ops);
create index ads_featured_idx on public.advertisements (is_featured) where is_featured;

create table public.advertisement_images (
  id uuid primary key default gen_random_uuid(),
  advertisement_id uuid not null references public.advertisements(id) on delete cascade,
  storage_path text not null,
  position int not null default 0 check (position between 0 and 9),
  is_main boolean not null default false,
  width int,
  height int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ad_images_ad_idx on public.advertisement_images (advertisement_id, position);
create unique index ad_images_one_main_idx on public.advertisement_images (advertisement_id) where is_main;

create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  advertisement_id uuid not null references public.advertisements(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, advertisement_id)
);
create index favorites_ad_idx on public.favorites (advertisement_id);

-- ---------------------------------------------------------------------------
-- Messaging
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  advertisement_id uuid references public.advertisements(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  last_message_preview text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_ad_idx on public.conversations (advertisement_id);

create table public.conversation_participants (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);
create index conv_participants_user_idx on public.conversation_participants (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text check (char_length(body) <= 4000),
  attachment_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(char_length(trim(body)), 0) > 0 or attachment_path is not null)
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
create index messages_sender_idx on public.messages (sender_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Reviews, reports, notifications, audit
-- ---------------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  advertisement_id uuid not null references public.advertisements(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 2000),
  status public.review_status not null default 'pending',
  moderation_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (advertisement_id, reviewer_id),
  check (seller_id <> reviewer_id)
);
create index reviews_seller_idx on public.reviews (seller_id, status);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type public.report_target not null,
  advertisement_id uuid references public.advertisements(id) on delete cascade,
  reported_user_id uuid references public.profiles(id) on delete cascade,
  message_id uuid references public.messages(id) on delete cascade,
  review_id uuid references public.reviews(id) on delete cascade,
  reason text not null check (reason in ('spam', 'fraud', 'prohibited', 'wrong_category', 'offensive', 'duplicate', 'sold', 'other')),
  details text check (char_length(details) <= 2000),
  status public.report_status not null default 'open',
  admin_note text,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (target_type = 'advertisement' and advertisement_id is not null) or
    (target_type = 'user' and reported_user_id is not null) or
    (target_type = 'message' and message_id is not null) or
    (target_type = 'review' and review_id is not null)
  )
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_reporter_idx on public.reports (reporter_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('message', 'ad_approved', 'ad_rejected', 'ad_sold', 'ad_expired', 'ad_expiring', 'account_verified', 'account', 'review')),
  title_en text not null,
  title_ar text not null,
  body_en text,
  body_ar text,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, is_read, created_at desc);

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_created_idx on public.admin_audit_logs (created_at desc);
create index audit_entity_idx on public.admin_audit_logs (entity_type, entity_id);

-- ---------------------------------------------------------------------------
-- Website content (banners, homepage sections, page text, translation overrides, feature flags)
-- ---------------------------------------------------------------------------
create table public.site_settings (
  key text primary key check (key ~ '^[a-z0-9_.-]+$'),
  value jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.homepage_banners (
  id uuid primary key default gen_random_uuid(),
  title_en text not null,
  title_ar text not null,
  subtitle_en text,
  subtitle_ar text,
  image_url text,
  link text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Rate limiting log for sensitive operations
create table public.rate_limit_events (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);
create index rate_limit_idx on public.rate_limit_events (user_id, action, created_at desc);

-- updated_at triggers on every table that has the column
do $$
declare t text;
begin
  foreach t in array array[
    'governorates','cities','categories','subcategories','profiles','profile_contacts','user_roles',
    'user_blocks','stores','store_members','advertisements','advertisement_images','favorites',
    'conversations','conversation_participants','messages','reviews','reports','notifications',
    'admin_audit_logs','site_settings','homepage_banners'
  ] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
