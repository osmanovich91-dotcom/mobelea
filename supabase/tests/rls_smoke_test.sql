-- RLS / business-rule smoke test. Runs inside a transaction and rolls everything back.
-- Run in the Supabase SQL editor (or psql) as the postgres role. Every check raises on failure;
-- the final SELECT prints 'ALL CHECKS PASSED'.
begin;

-- Test users: seller + buyer (phone verified), stranger (unverified), admin
insert into auth.users (id, instance_id, aud, role, email, phone, phone_confirmed_at, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'seller@test.local', '201000000001', now(), '{"full_name":"Test Seller"}', now(), now()),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'buyer@test.local', '201000000002', now(), '{"full_name":"Test Buyer"}', now(), now()),
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stranger@test.local', null, null, '{"full_name":"Stranger"}', now(), now()),
  ('00000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@test.local', '201000000004', now(), '{"full_name":"Admin"}', now(), now());
insert into public.user_roles (user_id, role) values ('00000000-0000-4000-8000-000000000004', 'admin');

create temp table t_ctx (k text primary key, v uuid);
grant all on t_ctx to authenticated, anon;

-- ── Seller ──────────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
declare v_ad uuid; ok boolean;
begin
  if (select count(*) from public.profiles where id = auth.uid()) <> 1 then raise exception 'FAIL profile not created'; end if;

  insert into public.advertisements (seller_id, title, description, category_id, condition, used_condition, price, governorate_id, city_id, status)
  select auth.uid(), 'Test oak dining table', 'Solid oak table, seats six people.', c.id, 'used', 'good', 4500, g.id, ci.id, 'active'
  from public.categories c, public.governorates g join public.cities ci on ci.governorate_id = g.id
  where c.slug = 'dining-room' and g.slug = 'cairo' limit 1
  returning id into v_ad;
  insert into t_ctx values ('ad', v_ad);
  if (select status from public.advertisements where id = v_ad) <> 'pending' then raise exception 'FAIL new ad must be pending'; end if;

  ok := false;
  begin update public.advertisements set status = 'active' where id = v_ad; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL seller self-approved ad'; end if;

  ok := false;
  begin update public.advertisements set is_featured = true where id = v_ad; exception when others then ok := true; end;
  if not ok then raise exception 'FAIL seller featured own ad'; end if;

  ok := false;
  begin insert into public.user_roles (user_id, role) values (auth.uid(), 'admin'); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL user granted self admin'; end if;

  ok := false;
  begin update public.profiles set is_suspended = false, phone_verified = false where id = auth.uid(); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL user changed protected profile fields'; end if;

  update public.profile_contacts set whatsapp_number = '+201000000001', show_whatsapp = true where user_id = auth.uid();
end $$;

-- ── Anonymous visitor: pending ad invisible ─────────────────────────────
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
  if exists (select 1 from public.advertisements where id = (select v from t_ctx where k = 'ad')) then
    raise exception 'FAIL anon can see pending ad';
  end if;
  if (select count(*) from public.governorates) <> 27 then raise exception 'FAIL governorates count'; end if;
  if (select count(*) from public.categories) <> 13 then raise exception 'FAIL categories count'; end if;
end $$;

-- ── Unverified user cannot publish ──────────────────────────────────────
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
declare ok boolean := false;
begin
  begin
    insert into public.advertisements (seller_id, title, description, category_id, condition, price, governorate_id, city_id)
    select auth.uid(), 'Unverified sofa', 'Should never be inserted.', c.id, 'new', 100, g.id, ci.id
    from public.categories c, public.governorates g join public.cities ci on ci.governorate_id = g.id
    where c.slug = 'sofas-armchairs' and g.slug = 'giza' limit 1;
  exception when others then ok := true; end;
  if not ok then raise exception 'FAIL unverified user published an ad'; end if;
  if exists (select 1 from public.admin_audit_logs) then raise exception 'FAIL non-admin can read audit log'; end if;
end $$;

-- ── Admin approves ──────────────────────────────────────────────────────
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
do $$
declare v_ad uuid := (select v from t_ctx where k = 'ad');
begin
  update public.advertisements set status = 'active' where id = v_ad;
  if (select expires_at from public.advertisements where id = v_ad) is null then raise exception 'FAIL expiry not set'; end if;
  if not exists (select 1 from public.admin_audit_logs where entity_id = v_ad::text) then raise exception 'FAIL approval not audited'; end if;
  if (public.admin_dashboard_stats() ->> 'ads_active')::int < 1 then raise exception 'FAIL stats'; end if;
end $$;

-- ── Anonymous: active ad visible and searchable ─────────────────────────
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
declare ok boolean := false;
begin
  if not exists (select 1 from public.search_advertisements(p_query => 'oak')) then raise exception 'FAIL search'; end if;
  if exists (select 1 from public.profile_contacts) then raise exception 'FAIL anon read contacts'; end if;
  begin perform public.admin_dashboard_stats(); exception when others then ok := true; end;
  if not ok then raise exception 'FAIL anon read admin stats'; end if;
end $$;

-- ── Buyer contacts seller ───────────────────────────────────────────────
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$
declare v_ad uuid := (select v from t_ctx where k = 'ad'); v_conv uuid;
begin
  if public.get_whatsapp_contact(v_ad) <> '+201000000001' then raise exception 'FAIL whatsapp contact'; end if;
  v_conv := public.start_conversation(v_ad, 'Is it still available?');
  insert into t_ctx values ('conv', v_conv);
  if (select count(*) from public.messages where conversation_id = v_conv) <> 1 then raise exception 'FAIL message not stored'; end if;
  insert into public.favorites (user_id, advertisement_id) values (auth.uid(), v_ad);
end $$;

-- ── Stranger cannot read the conversation ───────────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
declare ok boolean := false;
begin
  if exists (select 1 from public.messages) then raise exception 'FAIL stranger reads messages'; end if;
  begin
    insert into public.messages (conversation_id, sender_id, body) values ((select v from t_ctx where k = 'conv'), auth.uid(), 'hi');
  exception when others then ok := true; end;
  if not ok then raise exception 'FAIL stranger posted into conversation'; end if;
end $$;

-- ── Seller: unread, reply, mark sold to buyer ───────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
declare v_ad uuid := (select v from t_ctx where k = 'ad'); v_conv uuid := (select v from t_ctx where k = 'conv');
begin
  if public.unread_message_count() <> 1 then raise exception 'FAIL unread count'; end if;
  if not exists (select 1 from public.notifications where type = 'message') then raise exception 'FAIL message notification'; end if;
  insert into public.messages (conversation_id, sender_id, body) values (v_conv, auth.uid(), 'Yes, it is.');
  perform public.mark_conversation_read(v_conv);
  if public.unread_message_count() <> 0 then raise exception 'FAIL mark read'; end if;
  update public.advertisements set status = 'sold', sold_to_user_id = '00000000-0000-4000-8000-000000000002' where id = v_ad;
end $$;

-- ── Buyer reviews seller; stranger cannot ───────────────────────────────
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$
declare v_ad uuid := (select v from t_ctx where k = 'ad');
begin
  if not exists (select 1 from public.notifications where type = 'ad_sold') then raise exception 'FAIL sold notification to favoriter'; end if;
  insert into public.reviews (seller_id, reviewer_id, advertisement_id, rating, comment, status)
  values ('00000000-0000-4000-8000-000000000001', auth.uid(), v_ad, 5, 'Great seller', 'approved');
  if (select status from public.reviews where reviewer_id = auth.uid()) <> 'pending' then raise exception 'FAIL review must start pending'; end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
do $$
declare ok boolean := false;
begin
  -- admin is verified but never bought: not eligible
  begin
    insert into public.reviews (seller_id, reviewer_id, advertisement_id, rating)
    values ('00000000-0000-4000-8000-000000000001', auth.uid(), (select v from t_ctx where k = 'ad'), 1);
  exception when others then ok := true; end;
  if not ok then raise exception 'FAIL ineligible user reviewed seller'; end if;
end $$;

reset role;
select 'ALL CHECKS PASSED' as result;
rollback;
