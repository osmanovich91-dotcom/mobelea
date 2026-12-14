-- Helper functions and business-rule triggers.
-- Security-definer functions pin search_path to '' and fully qualify every object.

-- ---------------------------------------------------------------------------
-- Role / status helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = p_uid and role = 'admin');
$$;

-- Admins and moderators (moderation of ads, reviews, reports)
create or replace function public.is_staff(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = p_uid and role in ('admin', 'moderator'));
$$;

create or replace function public.is_phone_verified(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select phone_confirmed_at is not null from auth.users where id = p_uid), false);
$$;

create or replace function public.is_suspended(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_suspended from public.profiles where id = p_uid), false);
$$;

-- A user may publish ads / send messages only with a verified phone and an active account.
create or replace function public.can_publish(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_uid is not null and public.is_phone_verified(p_uid) and not public.is_suspended(p_uid);
$$;

create or replace function public.is_conversation_participant(p_conversation uuid, p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversation_participants
    where conversation_id = p_conversation and user_id = p_uid
  );
$$;

create or replace function public.is_blocked_between(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a)
  );
$$;

create or replace function public.is_store_member(p_store uuid, p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.store_members where store_id = p_store and user_id = p_uid);
$$;

-- Trusted functions set this flag so guard triggers let their changes through.
create or replace function public.is_trusted_context()
returns boolean language sql stable as $$
  select coalesce(current_setting('mobelea.trusted', true), '') = 'on'
      or auth.uid() is null;   -- service role / SQL editor / cron
$$;

-- Raises if the user exceeded p_max events of p_action within p_window, else records one.
create or replace function public.check_rate_limit(p_action text, p_max int, p_window interval)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
begin
  if v_uid is null or public.is_staff(v_uid) then
    return;
  end if;
  select count(*) into v_count from public.rate_limit_events
   where user_id = v_uid and action = p_action and created_at > now() - p_window;
  if v_count >= p_max then
    raise exception 'rate_limited: too many % requests, please try again later', p_action
      using errcode = 'P0001';
  end if;
  insert into public.rate_limit_events (user_id, action) values (v_uid, p_action);
end $$;

-- Internal notification helper
create or replace function public.notify_user(
  p_user uuid, p_type text, p_title_en text, p_title_ar text,
  p_body_en text default null, p_body_ar text default null, p_link text default null
) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title_en, title_ar, body_en, body_ar, link)
  values (p_user, p_type, p_title_en, p_title_ar, p_body_en, p_body_ar, p_link);
$$;

-- ---------------------------------------------------------------------------
-- New auth users -> profile; phone confirmation -> profile.phone_verified
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_lang text := coalesce(new.raw_user_meta_data ->> 'preferred_language', 'ar');
begin
  insert into public.profiles (id, full_name, phone_verified, preferred_language)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    new.phone_confirmed_at is not null,
    case when v_lang in ('ar', 'en') then v_lang else 'ar' end
  )
  on conflict (id) do nothing;
  insert into public.profile_contacts (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_phone_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.phone_confirmed_at is not null) is distinct from (old.phone_confirmed_at is not null)
     or new.phone is distinct from old.phone then
    update public.profiles
       set phone_verified = (new.phone_confirmed_at is not null and new.phone is not null and new.phone <> '')
     where id = new.id;
    if new.phone_confirmed_at is not null and old.phone_confirmed_at is null then
      perform public.notify_user(new.id, 'account_verified',
        'Your phone number is verified', 'تم توثيق رقم هاتفك',
        'You can now publish furniture ads and message sellers.',
        'يمكنك الآن نشر إعلانات الأثاث ومراسلة البائعين.', '/account');
    end if;
  end if;
  return new;
end $$;

create trigger on_auth_user_phone_change
  after update of phone, phone_confirmed_at on auth.users
  for each row execute function public.handle_user_phone_change();

-- ---------------------------------------------------------------------------
-- Profiles guard: users cannot change verification / suspension flags
-- ---------------------------------------------------------------------------
create or replace function public.profiles_guard()
returns trigger language plpgsql as $$
begin
  if public.is_trusted_context() or public.is_admin() then
    return new;
  end if;
  if new.id <> old.id
     or new.phone_verified is distinct from old.phone_verified
     or new.is_suspended is distinct from old.is_suspended
     or new.suspended_reason is distinct from old.suspended_reason
     or new.created_at is distinct from old.created_at then
    raise exception 'forbidden: protected profile fields' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------------
-- Stores guard + owner membership
-- ---------------------------------------------------------------------------
create or replace function public.stores_guard()
returns trigger language plpgsql as $$
begin
  if public.is_trusted_context() or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.owner_id <> auth.uid() then
      raise exception 'forbidden: owner mismatch' using errcode = '42501';
    end if;
    new.is_verified := false;
    new.is_featured := false;
    new.is_active := true;
  else
    if new.owner_id <> old.owner_id
       or new.is_verified is distinct from old.is_verified
       or new.is_featured is distinct from old.is_featured
       or new.is_active is distinct from old.is_active then
      raise exception 'forbidden: protected store fields' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger stores_guard before insert or update on public.stores
  for each row execute function public.stores_guard();

create or replace function public.stores_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.store_members (store_id, user_id, role)
  values (new.id, new.owner_id, 'owner') on conflict do nothing;
  update public.profiles set seller_type = 'store' where id = new.owner_id;
  return new;
end $$;

create trigger stores_after_insert after insert on public.stores
  for each row execute function public.stores_after_insert();

-- ---------------------------------------------------------------------------
-- Advertisements guard: ownership, valid status transitions, protected fields
-- ---------------------------------------------------------------------------
create or replace function public.advertisements_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_trusted boolean := public.is_trusted_context();
  v_staff boolean := public.is_staff(v_uid);
  v_listing_days int := 60;
begin
  -- Referential consistency (always enforced)
  if new.subcategory_id is not null and not exists (
       select 1 from public.subcategories where id = new.subcategory_id and category_id = new.category_id) then
    raise exception 'invalid: subcategory does not belong to category' using errcode = '23514';
  end if;
  if not exists (select 1 from public.cities where id = new.city_id and governorate_id = new.governorate_id) then
    raise exception 'invalid: city does not belong to governorate' using errcode = '23514';
  end if;
  if new.condition = 'new' then
    new.used_condition := null;
  end if;

  if tg_op = 'INSERT' then
    if not v_trusted and not v_staff then
      if new.seller_id <> v_uid then
        raise exception 'forbidden: seller mismatch' using errcode = '42501';
      end if;
      if new.status not in ('draft', 'pending') then
        new.status := 'pending';
      end if;
      perform public.check_rate_limit('ad_create', 20, interval '1 day');
      new.is_featured := false;
      new.featured_until := null;
      new.view_count := 0;
      new.contact_count := 0;
      new.rejection_reason := null;
      new.published_at := null;
      new.expires_at := null;
      new.sold_at := null;
      new.sold_to_user_id := null;
    end if;
    if new.store_id is not null and not public.is_store_member(new.store_id, new.seller_id) then
      raise exception 'forbidden: not a member of this store' using errcode = '42501';
    end if;
    if new.status = 'active' then
      new.published_at := coalesce(new.published_at, now());
      new.expires_at := coalesce(new.expires_at, now() + make_interval(days => v_listing_days));
    end if;
    return new;
  end if;

  -- UPDATE
  if new.store_id is distinct from old.store_id and new.store_id is not null
     and not public.is_store_member(new.store_id, new.seller_id) then
    raise exception 'forbidden: not a member of this store' using errcode = '42501';
  end if;

  if not v_trusted and not v_staff then
    if new.seller_id <> old.seller_id
       or new.is_featured is distinct from old.is_featured
       or new.featured_until is distinct from old.featured_until
       or new.view_count is distinct from old.view_count
       or new.contact_count is distinct from old.contact_count
       or new.rejection_reason is distinct from old.rejection_reason
       or new.published_at is distinct from old.published_at
       or new.expires_at is distinct from old.expires_at
       or new.created_at is distinct from old.created_at then
      raise exception 'forbidden: protected advertisement fields' using errcode = '42501';
    end if;

    if new.status is distinct from old.status then
      if not (
        (old.status = 'draft'    and new.status = 'pending') or
        (old.status = 'pending'  and new.status = 'draft') or
        (old.status = 'rejected' and new.status in ('pending', 'draft')) or
        (old.status = 'active'   and new.status in ('paused', 'sold')) or
        (old.status = 'paused'   and new.status in ('active', 'sold')) or
        (old.status = 'expired'  and new.status = 'sold')
      ) then
        raise exception 'forbidden: invalid status change from % to %', old.status, new.status using errcode = '42501';
      end if;
      if old.status = 'paused' and new.status = 'active' and (old.expires_at is null or old.expires_at < now()) then
        raise exception 'forbidden: advertisement expired, renew it instead' using errcode = '42501';
      end if;
    end if;

    if old.status = 'sold' and (new.title, new.description, new.price) is distinct from (old.title, old.description, old.price) then
      raise exception 'forbidden: sold advertisements cannot be edited' using errcode = '42501';
    end if;

    -- Material content changes on a live ad go back to moderation.
    if new.status in ('active', 'paused') and (
         new.title is distinct from old.title or
         new.description is distinct from old.description or
         new.category_id is distinct from old.category_id or
         new.subcategory_id is distinct from old.subcategory_id) then
      new.status := 'pending';
    end if;
    if old.status = 'rejected' and new.status = 'pending' then
      new.rejection_reason := null;
    end if;

    if new.sold_to_user_id is distinct from old.sold_to_user_id then
      if new.sold_to_user_id is not null and not exists (
          select 1 from public.conversations c
          join public.conversation_participants p on p.conversation_id = c.id
          where c.advertisement_id = new.id and p.user_id = new.sold_to_user_id and p.user_id <> new.seller_id) then
        raise exception 'invalid: buyer must have contacted you about this advertisement' using errcode = '23514';
      end if;
    end if;
  end if;

  -- Lifecycle timestamps
  if new.status = 'active' and old.status in ('pending', 'draft', 'rejected', 'expired') then
    new.published_at := now();
    new.expires_at := now() + make_interval(days => v_listing_days);
    new.rejection_reason := null;
  end if;
  if new.status = 'sold' and old.status <> 'sold' then
    new.sold_at := now();
  end if;
  if new.status <> 'sold' then
    new.sold_to_user_id := null;
  end if;
  return new;
end $$;

create trigger advertisements_guard before insert or update on public.advertisements
  for each row execute function public.advertisements_guard();

-- Notifications driven by ad status changes
create or replace function public.advertisements_after_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_link text := '/ad/' || new.id;
  v_fav record;
begin
  if new.status is distinct from old.status then
    if new.status = 'active' and old.status = 'pending' then
      perform public.notify_user(new.seller_id, 'ad_approved',
        'Your ad was approved', 'تمت الموافقة على إعلانك',
        new.title, new.title, v_link);
    elsif new.status = 'rejected' then
      perform public.notify_user(new.seller_id, 'ad_rejected',
        'Your ad was not approved', 'لم تتم الموافقة على إعلانك',
        coalesce(new.rejection_reason, new.title), coalesce(new.rejection_reason, new.title),
        '/account/ads/' || new.id || '/edit');
    elsif new.status = 'expired' then
      perform public.notify_user(new.seller_id, 'ad_expired',
        'Your ad has expired', 'انتهت صلاحية إعلانك',
        new.title, new.title, '/account/ads');
    elsif new.status = 'sold' then
      for v_fav in select user_id from public.favorites where advertisement_id = new.id and user_id <> new.seller_id loop
        perform public.notify_user(v_fav.user_id, 'ad_sold',
          'A saved item was sold', 'تم بيع منتج محفوظ لديك',
          new.title, new.title, '/account/favorites');
      end loop;
      if new.sold_to_user_id is not null then
        perform public.notify_user(new.sold_to_user_id, 'review',
          'Rate your purchase', 'قيّم عملية الشراء',
          'The seller confirmed you bought: ' || new.title,
          'أكد البائع أنك اشتريت: ' || new.title, v_link);
      end if;
    end if;
  end if;
  return new;
end $$;

create trigger advertisements_after_update after update on public.advertisements
  for each row execute function public.advertisements_after_update();

-- ---------------------------------------------------------------------------
-- Advertisement images guard (max 10, path ownership)
-- ---------------------------------------------------------------------------
create or replace function public.advertisement_images_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_seller uuid;
begin
  select seller_id into v_seller from public.advertisements where id = new.advertisement_id;
  if v_seller is null then
    raise exception 'invalid: advertisement not found' using errcode = '23503';
  end if;
  if split_part(new.storage_path, '/', 1) <> v_seller::text then
    raise exception 'forbidden: image path must be inside the seller folder' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.advertisement_images where advertisement_id = new.advertisement_id) >= 10 then
    raise exception 'invalid: maximum 10 images per advertisement' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger advertisement_images_guard before insert or update on public.advertisement_images
  for each row execute function public.advertisement_images_guard();

-- ---------------------------------------------------------------------------
-- Messaging triggers
-- ---------------------------------------------------------------------------
create or replace function public.messages_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_other uuid;
begin
  if public.is_trusted_context() then
    return new;
  end if;
  if new.sender_id <> auth.uid() then
    raise exception 'forbidden: sender mismatch' using errcode = '42501';
  end if;
  if not public.can_publish(new.sender_id) then
    raise exception 'forbidden: verify your phone number to send messages' using errcode = '42501';
  end if;
  for v_other in
    select user_id from public.conversation_participants
     where conversation_id = new.conversation_id and user_id <> new.sender_id
  loop
    if public.is_blocked_between(new.sender_id, v_other) then
      raise exception 'forbidden: messaging is blocked between these users' using errcode = '42501';
    end if;
  end loop;
  if new.attachment_path is not null and split_part(new.attachment_path, '/', 1) <> new.conversation_id::text then
    raise exception 'forbidden: attachment path must be inside the conversation folder' using errcode = '42501';
  end if;
  perform public.check_rate_limit('message', 30, interval '1 minute');
  perform public.check_rate_limit('message_daily', 500, interval '1 day');
  new.created_at := now();
  return new;
end $$;

create trigger messages_before_insert before insert on public.messages
  for each row execute function public.messages_before_insert();

create or replace function public.messages_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_p record;
  v_sender_name text;
  v_link text := '/account/messages/' || new.conversation_id;
  v_preview text := left(coalesce(nullif(trim(new.body), ''), '📷'), 140);
begin
  update public.conversations
     set last_message_at = new.created_at, last_message_preview = v_preview
   where id = new.conversation_id;
  update public.conversation_participants
     set last_read_at = new.created_at
   where conversation_id = new.conversation_id and user_id = new.sender_id;

  select full_name into v_sender_name from public.profiles where id = new.sender_id;
  for v_p in
    select user_id from public.conversation_participants
     where conversation_id = new.conversation_id and user_id <> new.sender_id
  loop
    -- Collapse into one unread notification per conversation
    update public.notifications
       set created_at = now(), body_en = v_preview, body_ar = v_preview
     where user_id = v_p.user_id and type = 'message' and link = v_link and not is_read;
    if not found then
      perform public.notify_user(v_p.user_id, 'message',
        'New message from ' || coalesce(nullif(v_sender_name, ''), 'a user'),
        'رسالة جديدة من ' || coalesce(nullif(v_sender_name, ''), 'مستخدم'),
        v_preview, v_preview, v_link);
    end if;
  end loop;
  return new;
end $$;

create trigger messages_after_insert after insert on public.messages
  for each row execute function public.messages_after_insert();

create or replace function public.conversation_participants_guard()
returns trigger language plpgsql as $$
begin
  if public.is_trusted_context() then
    return new;
  end if;
  if new.conversation_id <> old.conversation_id or new.user_id <> old.user_id then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger conversation_participants_guard before update on public.conversation_participants
  for each row execute function public.conversation_participants_guard();

-- ---------------------------------------------------------------------------
-- Reviews, reports, notifications guards
-- ---------------------------------------------------------------------------
create or replace function public.reviews_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_trusted_context() or public.is_staff() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.moderation_note := null;
    perform public.check_rate_limit('review', 10, interval '1 day');
  end if;
  return new;
end $$;

create trigger reviews_guard before insert or update on public.reviews
  for each row execute function public.reviews_guard();

create or replace function public.reviews_after_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'approved' and old.status <> 'approved' then
    perform public.notify_user(new.seller_id, 'review',
      'You received a new review', 'لقد حصلت على تقييم جديد',
      repeat('★', new.rating), repeat('★', new.rating), '/seller/' || new.seller_id);
  end if;
  return new;
end $$;

create trigger reviews_after_update after update on public.reviews
  for each row execute function public.reviews_after_update();

create or replace function public.reports_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.is_trusted_context() or public.is_staff() then
    if tg_op = 'UPDATE' and new.status in ('resolved', 'dismissed') and old.status not in ('resolved', 'dismissed') then
      new.resolved_by := auth.uid();
      new.resolved_at := now();
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.reporter_id <> auth.uid() then
      raise exception 'forbidden: reporter mismatch' using errcode = '42501';
    end if;
    new.status := 'open';
    new.admin_note := null;
    new.resolved_by := null;
    new.resolved_at := null;
    perform public.check_rate_limit('report', 20, interval '1 day');
  end if;
  return new;
end $$;

create trigger reports_guard before insert or update on public.reports
  for each row execute function public.reports_guard();

create or replace function public.notifications_guard()
returns trigger language plpgsql as $$
begin
  if public.is_trusted_context() then
    return new;
  end if;
  if (new.user_id, new.type, new.title_en, new.title_ar, new.body_en, new.body_ar, new.link)
     is distinct from (old.user_id, old.type, old.title_en, old.title_ar, old.body_en, old.body_ar, old.link) then
    raise exception 'forbidden: only the read flag can be changed' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger notifications_guard before update on public.notifications
  for each row execute function public.notifications_guard();

-- ---------------------------------------------------------------------------
-- Admin audit log: every write by staff to moderated / managed tables.
-- TG_ARGV[0] = owner column; writes by staff to their own rows are not logged.
-- ---------------------------------------------------------------------------
create or replace function public.audit_admin_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_owner_col text := nullif(tg_argv[0], '');
  v_changes jsonb := '{}';
  v_key text;
begin
  if v_uid is null or not public.is_staff(v_uid) then
    return null;
  end if;
  if v_owner_col is not null and (v_row ->> v_owner_col) = v_uid::text then
    return null;
  end if;
  if tg_op = 'UPDATE' then
    for v_key in select jsonb_object_keys(to_jsonb(new)) loop
      if v_key not in ('updated_at', 'search_vector')
         and (to_jsonb(new) -> v_key) is distinct from (to_jsonb(old) -> v_key) then
        v_changes := v_changes || jsonb_build_object(v_key, jsonb_build_object('from', to_jsonb(old) -> v_key, 'to', to_jsonb(new) -> v_key));
      end if;
    end loop;
    if v_changes = '{}'::jsonb then
      return null;
    end if;
  elsif tg_op = 'INSERT' then
    v_changes := v_row - 'search_vector';
  else
    v_changes := v_row - 'search_vector';
  end if;
  insert into public.admin_audit_logs (admin_id, action, entity_type, entity_id, details)
  values (v_uid, lower(tg_op), tg_table_name, coalesce(v_row ->> 'id', v_row ->> 'key'), v_changes);
  return null;
end $$;

do $$
declare
  r record;
begin
  for r in select * from (values
    ('categories', ''), ('subcategories', ''), ('governorates', ''), ('cities', ''),
    ('site_settings', ''), ('homepage_banners', ''), ('user_roles', ''),
    ('stores', 'owner_id'), ('advertisements', 'seller_id'), ('profiles', 'id'),
    ('profile_contacts', 'user_id'), ('reviews', 'reviewer_id'), ('reports', ''),
    ('advertisement_images', '')
  ) as t(tbl, owner_col) loop
    execute format(
      'create trigger audit_admin_change after insert or update or delete on public.%I for each row execute function public.audit_admin_change(%L)',
      r.tbl, r.owner_col);
  end loop;
end $$;
