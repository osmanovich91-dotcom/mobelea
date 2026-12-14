-- Pre-authorised staff phone numbers. When a user with one of these numbers confirms it by SMS OTP,
-- they receive the role automatically. Managed only from the SQL editor (no API access at all).
create table public.admin_invites (
  phone text primary key check (phone ~ '^20[0-9]{10}$'),   -- auth.users.phone format, e.g. 201001234567
  role public.app_role not null default 'admin',
  created_at timestamptz not null default now(),
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz
);
alter table public.admin_invites enable row level security;
revoke all on public.admin_invites from anon, authenticated;

create or replace function public.claim_admin_invite(p_uid uuid, p_phone text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_invite public.admin_invites;
begin
  select * into v_invite from public.admin_invites
   where phone = p_phone and claimed_by is null
   for update;
  if not found then
    return;
  end if;
  insert into public.user_roles (user_id, role) values (p_uid, v_invite.role) on conflict do nothing;
  update public.admin_invites set claimed_by = p_uid, claimed_at = now() where phone = p_phone;
end $$;
revoke execute on function public.claim_admin_invite(uuid, text) from public, anon, authenticated;

-- Only a confirmed (OTP-verified) phone can claim an invite.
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
  if new.phone_confirmed_at is not null and new.phone is not null then
    perform public.claim_admin_invite(new.id, new.phone);
  end if;
  return new;
end $$;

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
    if new.phone_confirmed_at is not null and new.phone is not null and new.phone <> '' then
      perform public.claim_admin_invite(new.id, new.phone);
    end if;
  end if;
  return new;
end $$;

-- Site owner's number (01001121612).
insert into public.admin_invites (phone, role) values ('201001121612', 'admin') on conflict do nothing;
