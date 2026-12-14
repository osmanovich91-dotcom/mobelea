-- Storage buckets and policies.
-- Public buckets: files are readable by URL; uploads are restricted to the user's own folder "<user_id>/...".
-- Private bucket message-attachments: path "<conversation_id>/<user_id>/<file>", readable only by participants.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('ad-images', 'ad-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('store-media', 'store-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('site-media', 'site-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('message-attachments', 'message-attachments', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Own-folder uploads to public buckets
create policy "own folder insert" on storage.objects for insert to authenticated
with check (
  bucket_id in ('ad-images', 'avatars', 'store-media')
  and (storage.foldername(name))[1] = auth.uid()::text
  and (bucket_id = 'avatars' or public.can_publish())
);
create policy "own folder update" on storage.objects for update to authenticated
using (bucket_id in ('ad-images', 'avatars', 'store-media') and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id in ('ad-images', 'avatars', 'store-media') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own folder delete" on storage.objects for delete to authenticated
using (bucket_id in ('ad-images', 'avatars', 'store-media') and (storage.foldername(name))[1] = auth.uid()::text);

-- Site media: admins only
create policy "site media admin write" on storage.objects for all to authenticated
using (bucket_id = 'site-media' and public.is_admin())
with check (bucket_id = 'site-media' and public.is_admin());

-- Staff can remove images from any ad (moderation)
create policy "staff delete ad images" on storage.objects for delete to authenticated
using (bucket_id = 'ad-images' and public.is_staff());

-- Message attachments: participants only
create policy "attachments participant read" on storage.objects for select to authenticated
using (
  bucket_id = 'message-attachments'
  and public.is_conversation_participant(((storage.foldername(name))[1])::uuid)
);
create policy "attachments participant insert" on storage.objects for insert to authenticated
with check (
  bucket_id = 'message-attachments'
  and (storage.foldername(name))[2] = auth.uid()::text
  and public.is_conversation_participant(((storage.foldername(name))[1])::uuid)
  and public.can_publish()
);
