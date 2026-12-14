-- Site owner decision (2026-12-14): allow accounts without SMS verification until an SMS provider is set up.
-- Accounts sign up with phone number + password. Under the hood the phone maps to a login email
-- "<20XXXXXXXXXX>@phone.mobelea.com" (no email is ever sent). Turn SMS verification back on by setting
-- site_settings 'auth.require_phone_verification' to true (and VITE_REQUIRE_PHONE_VERIFICATION=true in the frontend).
-- Admin invites (admin_invites) still require an SMS-confirmed phone; unverified accounts never get roles automatically.

insert into public.site_settings (key, value) values ('auth.require_phone_verification', 'false')
on conflict (key) do nothing;

create or replace function public.phone_verification_required()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select (value)::text = 'true' from public.site_settings where key = 'auth.require_phone_verification'), true);
$$;
revoke execute on function public.phone_verification_required() from public, anon;

create or replace function public.can_publish(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select p_uid is not null
     and not public.is_suspended(p_uid)
     and (not public.phone_verification_required() or public.is_phone_verified(p_uid));
$$;

-- Phone (20XXXXXXXXXX) behind a phone-login email, or null.
create or replace function public.phone_from_login_email(p_email text)
returns text language sql immutable set search_path = '' as $$
  select case when p_email ~ '^20[0-9]{10}@phone\.mobelea\.com$' then split_part(p_email, '@', 1) end;
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_lang text := coalesce(new.raw_user_meta_data ->> 'preferred_language', 'ar');
  v_login_phone text := public.phone_from_login_email(new.email);
begin
  insert into public.profiles (id, full_name, phone_verified, preferred_language)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    new.phone_confirmed_at is not null,
    case when v_lang in ('ar', 'en') then v_lang else 'ar' end
  )
  on conflict (id) do nothing;
  -- The sign-up phone becomes the default WhatsApp number (hidden until the user turns it on).
  insert into public.profile_contacts (user_id, whatsapp_number)
  values (new.id, case when v_login_phone is not null then '+' || v_login_phone end)
  on conflict do nothing;
  if new.phone_confirmed_at is not null and new.phone is not null then
    perform public.claim_admin_invite(new.id, new.phone);
  end if;
  return new;
end $$;
