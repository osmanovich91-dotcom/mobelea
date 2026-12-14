-- Row Level Security. Every table has RLS enabled; nothing is readable or writable unless a policy says so.

do $$
declare t text;
begin
  foreach t in array array[
    'governorates','cities','categories','subcategories','profiles','profile_contacts','user_roles',
    'user_blocks','stores','store_members','advertisements','advertisement_images','favorites',
    'conversations','conversation_participants','messages','reviews','reports','notifications',
    'admin_audit_logs','site_settings','homepage_banners','rate_limit_events'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Reference data: public read of active rows, admin write -----------------------------
create policy "governorates readable" on public.governorates for select using (is_active or public.is_admin());
create policy "governorates admin write" on public.governorates for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "cities readable" on public.cities for select using (is_active or public.is_admin());
create policy "cities admin write" on public.cities for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "categories readable" on public.categories for select using (is_active or public.is_admin());
create policy "categories admin write" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "subcategories readable" on public.subcategories for select using (is_active or public.is_admin());
create policy "subcategories admin write" on public.subcategories for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Profiles: public card data readable by all; owners update their own row ----------------
create policy "profiles readable" on public.profiles for select using (true);
create policy "profiles self update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

create policy "contacts self read" on public.profile_contacts for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "contacts self update" on public.profile_contacts for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

-- Roles: read own only. No write policies: roles are granted via SQL / service role only.
create policy "roles self read" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Blocks
create policy "blocks own read" on public.user_blocks for select to authenticated using (blocker_id = auth.uid());
create policy "blocks own insert" on public.user_blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "blocks own delete" on public.user_blocks for delete to authenticated using (blocker_id = auth.uid());

-- Stores
create policy "stores readable" on public.stores for select
  using (is_active or owner_id = auth.uid() or public.is_admin());
create policy "stores owner insert" on public.stores for insert to authenticated
  with check (owner_id = auth.uid() and public.can_publish());
create policy "stores owner update" on public.stores for update to authenticated
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy "stores admin delete" on public.stores for delete to authenticated using (public.is_admin());

create policy "store members readable" on public.store_members for select
  using (true);
create policy "store members owner manage" on public.store_members for all to authenticated
  using (public.is_admin() or exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()))
  with check (public.is_admin() or exists (select 1 from public.stores s where s.id = store_id and s.owner_id = auth.uid()));

-- Advertisements ------------------------------------------------------------------------
create policy "ads public or own" on public.advertisements for select using (
  (status = 'active' and expires_at > now() and not public.is_suspended(seller_id))
  or status = 'sold'
  or seller_id = auth.uid()
  or public.is_staff()
);
create policy "ads verified insert" on public.advertisements for insert to authenticated
  with check (seller_id = auth.uid() and public.can_publish());
create policy "ads owner or staff update" on public.advertisements for update to authenticated
  using (seller_id = auth.uid() or public.is_staff())
  with check (seller_id = auth.uid() or public.is_staff());
create policy "ads owner or admin delete" on public.advertisements for delete to authenticated
  using (seller_id = auth.uid() or public.is_admin());

create policy "ad images follow ad" on public.advertisement_images for select
  using (exists (select 1 from public.advertisements a where a.id = advertisement_id));
create policy "ad images owner insert" on public.advertisement_images for insert to authenticated
  with check (exists (select 1 from public.advertisements a where a.id = advertisement_id and (a.seller_id = auth.uid() or public.is_staff())));
create policy "ad images owner update" on public.advertisement_images for update to authenticated
  using (exists (select 1 from public.advertisements a where a.id = advertisement_id and (a.seller_id = auth.uid() or public.is_staff())))
  with check (exists (select 1 from public.advertisements a where a.id = advertisement_id and (a.seller_id = auth.uid() or public.is_staff())));
create policy "ad images owner delete" on public.advertisement_images for delete to authenticated
  using (exists (select 1 from public.advertisements a where a.id = advertisement_id and (a.seller_id = auth.uid() or public.is_staff())));

-- Favorites
create policy "favorites own" on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Messaging: participants only. Conversations are created through start_conversation().
create policy "conversations participants read" on public.conversations for select to authenticated
  using (public.is_conversation_participant(id));
create policy "participants read" on public.conversation_participants for select to authenticated
  using (public.is_conversation_participant(conversation_id));
create policy "participants update own" on public.conversation_participants for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "messages participants read" on public.messages for select to authenticated
  using (public.is_conversation_participant(conversation_id));
create policy "messages participants insert" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_conversation_participant(conversation_id));

-- Reviews: approved ones are public. Eligibility = seller marked the ad sold to this buyer.
create policy "reviews readable" on public.reviews for select using (
  status = 'approved' or reviewer_id = auth.uid() or seller_id = auth.uid() or public.is_staff()
);
create policy "reviews eligible insert" on public.reviews for insert to authenticated with check (
  reviewer_id = auth.uid()
  and public.can_publish()
  and exists (
    select 1 from public.advertisements a
    where a.id = advertisement_id and a.seller_id = reviews.seller_id
      and a.status = 'sold' and a.sold_to_user_id = auth.uid()
  )
);
create policy "reviews staff update" on public.reviews for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "reviews delete" on public.reviews for delete to authenticated
  using (public.is_staff() or (reviewer_id = auth.uid() and status = 'pending'));

-- Reports
create policy "reports insert" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "reports own or staff read" on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_staff());
create policy "reports staff update" on public.reports for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Notifications: written only by trusted triggers
create policy "notifications own read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications own update" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications own delete" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- Audit log: admins read; written only by the audit trigger
create policy "audit admin read" on public.admin_audit_logs for select to authenticated using (public.is_admin());

-- Website content
create policy "settings readable" on public.site_settings for select using (true);
create policy "settings admin write" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "banners readable" on public.homepage_banners for select using (is_active or public.is_admin());
create policy "banners admin write" on public.homepage_banners for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- rate_limit_events: no policies (only security-definer functions touch it)

-- Lock down internal helper functions that should never be called directly over the API
revoke execute on function public.notify_user(uuid, text, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.check_rate_limit(text, int, interval) from public, anon, authenticated;
