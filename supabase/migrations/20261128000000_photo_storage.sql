-- OOTDed Phase 3: photo storage for outfit, piece and profile photos.
--
-- Run after the earlier migrations in Dashboard -> SQL Editor. Safe to re-run.
--
-- One public bucket. Anyone can view the photos (they appear on public listings), but a signed-in
-- user can only add, replace or delete files inside their own folder: <their user id>/...

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "photos: users upload to their own folder" on storage.objects;
create policy "photos: users upload to their own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "photos: users update their own files" on storage.objects;
create policy "photos: users update their own files" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "photos: users delete their own files" on storage.objects;
create policy "photos: users delete their own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
