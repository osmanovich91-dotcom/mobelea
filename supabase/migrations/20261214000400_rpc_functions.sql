-- API functions (called with supabase.rpc). Each one checks its own authorization.

-- ---------------------------------------------------------------------------
-- Marketplace search (security invoker: RLS still applies)
-- ---------------------------------------------------------------------------
create or replace function public.search_advertisements(
  p_query text default null,
  p_category uuid default null,
  p_subcategory uuid default null,
  p_condition public.ad_condition default null,
  p_used_condition public.used_condition default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_governorate uuid default null,
  p_city uuid default null,
  p_seller_type public.seller_type default null,
  p_published_within_days int default null,
  p_store uuid default null,
  p_seller uuid default null,
  p_featured_only boolean default false,
  p_sort text default 'newest',
  p_limit int default 24,
  p_offset int default 0
)
returns table (
  id uuid, title text, price numeric, condition public.ad_condition, used_condition public.used_condition,
  governorate_id uuid, city_id uuid, area text, published_at timestamptz, is_featured boolean,
  store_id uuid, seller_id uuid, status public.ad_status, main_image text, total_count bigint
)
language plpgsql stable security invoker set search_path = public, extensions as $$
declare
  v_q text := nullif(trim(p_query), '');
  v_tsq tsquery := case when v_q is null then null else websearch_to_tsquery('simple', v_q) end;
begin
  p_limit := least(greatest(coalesce(p_limit, 24), 1), 60);
  p_offset := greatest(coalesce(p_offset, 0), 0);
  return query
  with filtered as (
    select a.*,
      case when v_q is null then 0
           else ts_rank(a.search_vector, v_tsq) + similarity(a.title, v_q) end as rank
    from public.advertisements a
    where a.status = 'active' and a.expires_at > now()
      and (v_q is null or a.search_vector @@ v_tsq or a.title ilike '%' || v_q || '%' or a.title % v_q)
      and (p_category is null or a.category_id = p_category)
      and (p_subcategory is null or a.subcategory_id = p_subcategory)
      and (p_condition is null or a.condition = p_condition)
      and (p_used_condition is null or a.used_condition = p_used_condition)
      and (p_min_price is null or a.price >= p_min_price)
      and (p_max_price is null or a.price <= p_max_price)
      and (p_governorate is null or a.governorate_id = p_governorate)
      and (p_city is null or a.city_id = p_city)
      and (p_seller_type is null
           or (p_seller_type = 'store' and a.store_id is not null)
           or (p_seller_type = 'individual' and a.store_id is null))
      and (p_published_within_days is null or a.published_at > now() - make_interval(days => p_published_within_days))
      and (p_store is null or a.store_id = p_store)
      and (p_seller is null or a.seller_id = p_seller)
      and (not coalesce(p_featured_only, false) or (a.is_featured and (a.featured_until is null or a.featured_until > now())))
  )
  select f.id, f.title, f.price, f.condition, f.used_condition, f.governorate_id, f.city_id, f.area,
         f.published_at, f.is_featured, f.store_id, f.seller_id, f.status,
         (select i.storage_path from public.advertisement_images i
           where i.advertisement_id = f.id order by i.is_main desc, i.position limit 1),
         count(*) over ()
  from filtered f
  order by
    case when p_sort = 'price_asc' then f.price end asc nulls last,
    case when p_sort = 'price_desc' then f.price end desc nulls last,
    case when p_sort = 'oldest' then f.published_at end asc,
    case when p_sort = 'relevance' then f.rank end desc,
    f.published_at desc
  limit p_limit offset p_offset;
end $$;

-- ---------------------------------------------------------------------------
-- Ad statistics and contact
-- ---------------------------------------------------------------------------
create or replace function public.record_ad_view(p_ad uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('mobelea.trusted', 'on', true);
  update public.advertisements set view_count = view_count + 1
   where id = p_ad and status = 'active' and seller_id is distinct from auth.uid();
end $$;

-- Returns the WhatsApp number for an active ad if the seller opted in. Requires sign-in.
create or replace function public.get_whatsapp_contact(p_ad uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_ad public.advertisements;
  v_number text;
begin
  if auth.uid() is null then
    raise exception 'auth_required' using errcode = '42501';
  end if;
  perform public.check_rate_limit('whatsapp_contact', 60, interval '1 day');
  select * into v_ad from public.advertisements where id = p_ad and status = 'active' and expires_at > now();
  if v_ad.id is null then
    return null;
  end if;
  if v_ad.store_id is not null then
    select whatsapp into v_number from public.stores where id = v_ad.store_id and is_active;
  end if;
  if v_number is null then
    select whatsapp_number into v_number from public.profile_contacts
     where user_id = v_ad.seller_id and show_whatsapp;
  end if;
  if v_number is not null and v_ad.seller_id <> auth.uid() then
    perform set_config('mobelea.trusted', 'on', true);
    update public.advertisements set contact_count = contact_count + 1 where id = p_ad;
  end if;
  return v_number;
end $$;

-- Whether the seller of an ad offers WhatsApp (without revealing the number)
create or replace function public.ad_has_whatsapp(p_ad uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.advertisements a
    left join public.stores s on s.id = a.store_id and s.is_active
    left join public.profile_contacts c on c.user_id = a.seller_id
    where a.id = p_ad and a.status = 'active'
      and (s.whatsapp is not null or (c.show_whatsapp and c.whatsapp_number is not null))
  );
$$;

-- ---------------------------------------------------------------------------
-- Seller ad lifecycle
-- ---------------------------------------------------------------------------
create or replace function public.renew_advertisement(p_ad uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_ad public.advertisements;
begin
  select * into v_ad from public.advertisements where id = p_ad;
  if v_ad.id is null or v_ad.seller_id <> auth.uid() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.can_publish() then
    raise exception 'forbidden: account cannot publish' using errcode = '42501';
  end if;
  if v_ad.status not in ('expired', 'active') or v_ad.published_at is null then
    raise exception 'invalid: only expired or active approved ads can be renewed' using errcode = '23514';
  end if;
  perform public.check_rate_limit('ad_renew', 30, interval '1 day');
  perform set_config('mobelea.trusted', 'on', true);
  update public.advertisements
     set status = 'active', published_at = now(), expires_at = now() + interval '60 days'
   where id = p_ad;
end $$;

create or replace function public.ad_buyer_candidates(p_ad uuid)
returns table (user_id uuid, full_name text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select distinct p.id, p.full_name, p.avatar_url
  from public.advertisements a
  join public.conversations c on c.advertisement_id = a.id
  join public.conversation_participants cp on cp.conversation_id = c.id
  join public.profiles p on p.id = cp.user_id
  where a.id = p_ad and a.seller_id = auth.uid() and cp.user_id <> a.seller_id;
$$;

-- Expire listings past their expiry date (scheduled hourly with pg_cron)
create or replace function public.expire_advertisements()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  perform set_config('mobelea.trusted', 'on', true);
  update public.advertisements set status = 'expired'
   where status in ('active', 'paused') and expires_at < now();
  get diagnostics v_count = row_count;
  delete from public.rate_limit_events where created_at < now() - interval '2 days';
  return v_count;
end $$;
revoke execute on function public.expire_advertisements() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Messaging
-- ---------------------------------------------------------------------------
create or replace function public.start_conversation(p_ad uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_ad public.advertisements;
  v_conv uuid;
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = '42501';
  end if;
  if not public.can_publish(v_uid) then
    raise exception 'forbidden: verify your phone number to message sellers' using errcode = '42501';
  end if;
  select * into v_ad from public.advertisements where id = p_ad and status in ('active', 'paused');
  if v_ad.id is null then
    raise exception 'invalid: advertisement is not available' using errcode = '23514';
  end if;
  if v_ad.seller_id = v_uid then
    raise exception 'invalid: you cannot message yourself' using errcode = '23514';
  end if;
  if public.is_blocked_between(v_uid, v_ad.seller_id) then
    raise exception 'forbidden: messaging is blocked between these users' using errcode = '42501';
  end if;

  select c.id into v_conv
    from public.conversations c
    join public.conversation_participants me on me.conversation_id = c.id and me.user_id = v_uid
    join public.conversation_participants s on s.conversation_id = c.id and s.user_id = v_ad.seller_id
   where c.advertisement_id = p_ad
   limit 1;

  if v_conv is null then
    perform public.check_rate_limit('conversation_start', 30, interval '1 day');
    insert into public.conversations (advertisement_id, created_by) values (p_ad, v_uid) returning id into v_conv;
    insert into public.conversation_participants (conversation_id, user_id) values (v_conv, v_uid), (v_conv, v_ad.seller_id);
    perform set_config('mobelea.trusted', 'on', true);
    update public.advertisements set contact_count = contact_count + 1 where id = p_ad;
    perform set_config('mobelea.trusted', 'off', true);
  end if;

  if nullif(trim(p_body), '') is not null then
    insert into public.messages (conversation_id, sender_id, body) values (v_conv, v_uid, left(p_body, 4000));
  end if;
  return v_conv;
end $$;

create or replace function public.my_conversations()
returns table (
  conversation_id uuid, advertisement_id uuid, ad_title text, ad_image text, ad_status public.ad_status,
  other_user_id uuid, other_name text, other_avatar text,
  last_message_at timestamptz, last_message_preview text, unread_count bigint, is_blocked boolean
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.advertisement_id, a.title,
         (select i.storage_path from public.advertisement_images i where i.advertisement_id = a.id order by i.is_main desc, i.position limit 1),
         a.status,
         o.user_id, op.full_name, op.avatar_url,
         c.last_message_at, c.last_message_preview,
         (select count(*) from public.messages m
           where m.conversation_id = c.id and m.sender_id <> auth.uid() and m.created_at > me.last_read_at),
         exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = o.user_id)
  from public.conversation_participants me
  join public.conversations c on c.id = me.conversation_id
  left join public.advertisements a on a.id = c.advertisement_id
  left join public.conversation_participants o on o.conversation_id = c.id and o.user_id <> me.user_id
  left join public.profiles op on op.id = o.user_id
  where me.user_id = auth.uid()
  order by c.last_message_at desc;
$$;

create or replace function public.unread_message_count()
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.messages m
  join public.conversation_participants me on me.conversation_id = m.conversation_id and me.user_id = auth.uid()
  where m.sender_id <> auth.uid() and m.created_at > me.last_read_at;
$$;

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void language sql security definer set search_path = '' as $$
  update public.conversation_participants set last_read_at = now()
   where conversation_id = p_conversation and user_id = auth.uid();
  update public.notifications set is_read = true
   where user_id = auth.uid() and type = 'message' and link = '/account/messages/' || p_conversation and not is_read;
$$;

-- ---------------------------------------------------------------------------
-- Public profile data
-- ---------------------------------------------------------------------------
create or replace function public.seller_summary(p_seller uuid)
returns table (active_ads bigint, sold_ads bigint, rating_avg numeric, rating_count bigint)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*) from public.advertisements where seller_id = p_seller and status = 'active' and expires_at > now()),
    (select count(*) from public.advertisements where seller_id = p_seller and status = 'sold'),
    (select round(avg(rating)::numeric, 1) from public.reviews where seller_id = p_seller and status = 'approved'),
    (select count(*) from public.reviews where seller_id = p_seller and status = 'approved');
$$;

-- Sitemap data (active ads + stores), used by the /sitemap.xml serverless function
create or replace function public.sitemap_entries()
returns table (kind text, ref text, title text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  (select 'ad', a.id::text, a.title, a.updated_at from public.advertisements a
    where a.status = 'active' and a.expires_at > now() order by a.updated_at desc limit 45000)
  union all
  (select 'store', s.slug, s.name, s.updated_at from public.stores s where s.is_active)
  union all
  (select 'category', c.slug, c.name_en, c.updated_at from public.categories c where c.is_active);
$$;

-- ---------------------------------------------------------------------------
-- Admin functions
-- ---------------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users_total', (select count(*) from public.profiles),
    'users_verified', (select count(*) from public.profiles where phone_verified),
    'users_suspended', (select count(*) from public.profiles where is_suspended),
    'ads_total', (select count(*) from public.advertisements),
    'ads_active', (select count(*) from public.advertisements where status = 'active' and expires_at > now()),
    'ads_pending', (select count(*) from public.advertisements where status = 'pending'),
    'ads_sold', (select count(*) from public.advertisements where status = 'sold'),
    'ads_expired', (select count(*) from public.advertisements where status = 'expired'),
    'sellers_individual', (select count(distinct seller_id) from public.advertisements where store_id is null),
    'stores_total', (select count(*) from public.stores),
    'reports_ads_open', (select count(*) from public.reports where target_type = 'advertisement' and status in ('open', 'reviewing')),
    'reports_users_open', (select count(*) from public.reports where target_type = 'user' and status in ('open', 'reviewing')),
    'reports_open', (select count(*) from public.reports where status in ('open', 'reviewing')),
    'reviews_pending', (select count(*) from public.reviews where status = 'pending')
  );
end $$;

create or replace function public.admin_timeseries(p_days int default 30)
returns table (day date, registrations bigint, listings bigint, sold bigint, messages bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  p_days := least(greatest(p_days, 1), 365);
  return query
  select d::date,
    (select count(*) from public.profiles p where p.created_at::date = d::date),
    (select count(*) from public.advertisements a where a.created_at::date = d::date),
    (select count(*) from public.advertisements a where a.sold_at::date = d::date),
    (select count(*) from public.messages m where m.created_at::date = d::date)
  from generate_series(current_date - (p_days - 1), current_date, interval '1 day') d
  order by 1;
end $$;

create or replace function public.admin_list_users(p_query text default null, p_limit int default 25, p_offset int default 0)
returns table (
  id uuid, full_name text, email text, phone text, phone_verified boolean, seller_type public.seller_type,
  is_suspended boolean, suspended_reason text, roles public.app_role[], ads_count bigint,
  created_at timestamptz, last_sign_in_at timestamptz, total_count bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select p.id, p.full_name, u.email::text, u.phone::text, (u.phone_confirmed_at is not null), p.seller_type,
         p.is_suspended, p.suspended_reason,
         coalesce((select array_agg(r.role) from public.user_roles r where r.user_id = p.id), '{}'),
         (select count(*) from public.advertisements a where a.seller_id = p.id),
         p.created_at, u.last_sign_in_at, count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  where p_query is null or p_query = ''
     or p.full_name ilike '%' || p_query || '%' or u.email ilike '%' || p_query || '%' or u.phone ilike '%' || p_query || '%'
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end $$;

-- Reported-message lookup: staff can see only messages that were reported
create or replace function public.admin_reported_message(p_report uuid)
returns table (message_id uuid, body text, sender_id uuid, sender_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select m.id, m.body, m.sender_id, p.full_name, m.created_at
  from public.reports r
  join public.messages m on m.id = r.message_id
  join public.profiles p on p.id = m.sender_id
  where r.id = p_report;
end $$;

-- ---------------------------------------------------------------------------
-- Scheduling: expire ads hourly (pg_cron is available on Supabase)
-- ---------------------------------------------------------------------------
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('mobelea-expire-ads', '7 * * * *', 'select public.expire_advertisements()');
exception when others then
  raise notice 'pg_cron not available, schedule expire_advertisements() manually: %', sqlerrm;
end $$;
