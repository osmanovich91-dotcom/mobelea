-- Hardening after the Supabase security advisor review.

-- Pin search_path on the remaining functions
alter function public.set_updated_at() set search_path = '';
alter function public.is_trusted_context() set search_path = '';
alter function public.profiles_guard() set search_path = '';
alter function public.stores_guard() set search_path = '';
alter function public.conversation_participants_guard() set search_path = '';
alter function public.notifications_guard() set search_path = '';

-- Trigger functions are never called over the API
do $$
declare f text;
begin
  foreach f in array array[
    'handle_new_user()', 'handle_user_phone_change()', 'profiles_guard()', 'stores_guard()',
    'stores_after_insert()', 'advertisements_guard()', 'advertisements_after_update()',
    'advertisement_images_guard()', 'messages_before_insert()', 'messages_after_insert()',
    'conversation_participants_guard()', 'reviews_guard()', 'reviews_after_update()',
    'reports_guard()', 'notifications_guard()', 'audit_admin_change()', 'set_updated_at()',
    'is_blocked_between(uuid, uuid)', 'is_store_member(uuid, uuid)', 'is_phone_verified(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;

-- Signed-in only
do $$
declare f text;
begin
  foreach f in array array[
    'admin_dashboard_stats()', 'admin_timeseries(int)', 'admin_list_users(text, int, int)',
    'admin_reported_message(uuid)', 'my_conversations()', 'unread_message_count()',
    'mark_conversation_read(uuid)', 'start_conversation(uuid, text)', 'renew_advertisement(uuid)',
    'ad_buyer_candidates(uuid)', 'get_whatsapp_contact(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- Rate-limit log is internal: no API access at all
revoke all on public.rate_limit_events from anon, authenticated;
