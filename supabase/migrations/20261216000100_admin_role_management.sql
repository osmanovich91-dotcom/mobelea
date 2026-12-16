-- Lets administrators grant / revoke admin and moderator roles from the admin panel.
-- Runs server-side with checks: caller must be admin, cannot change their own roles,
-- and the last administrator cannot be removed. Changes are recorded by the audit trigger on user_roles.
create or replace function public.admin_set_role(p_user uuid, p_role public.app_role, p_grant boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'forbidden: you cannot change your own roles' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'invalid: user not found' using errcode = '22023';
  end if;
  if p_grant then
    insert into public.user_roles (user_id, role) values (p_user, p_role) on conflict do nothing;
  else
    if p_role = 'admin' and (select count(*) from public.user_roles where role = 'admin') <= 1 then
      raise exception 'forbidden: cannot remove the last administrator' using errcode = '42501';
    end if;
    delete from public.user_roles where user_id = p_user and role = p_role;
  end if;
end $$;
revoke execute on function public.admin_set_role(uuid, public.app_role, boolean) from public, anon;
grant execute on function public.admin_set_role(uuid, public.app_role, boolean) to authenticated;
