-- OOTDed fix: let signed-in users see (list) the files in their own photos folder.
--
-- Supabase Storage only deletes files the caller is allowed to select, so without this policy
-- replacing a profile photo, or cleaning up after a failed publish, silently deleted nothing.
-- Viewing photos is unaffected: the bucket is public. Safe to re-run.

drop policy if exists "photos: users see their own files" on storage.objects;
create policy "photos: users see their own files" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
