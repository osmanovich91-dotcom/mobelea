-- Unread tracking: use wall-clock time so messages written in the same transaction as
-- the conversation (start_conversation) count as unread for the recipient.

create or replace function public.messages_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_other uuid;
begin
  new.created_at := clock_timestamp();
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
  return new;
end $$;

alter table public.conversation_participants alter column last_read_at set default '-infinity';

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void language sql security definer set search_path = '' as $$
  update public.conversation_participants set last_read_at = clock_timestamp()
   where conversation_id = p_conversation and user_id = auth.uid();
  update public.notifications set is_read = true
   where user_id = auth.uid() and type = 'message' and link = '/account/messages/' || p_conversation and not is_read;
$$;
revoke execute on function public.messages_before_insert() from public, anon, authenticated;
