-- Attachments: private bucket "tyd", 50 MB per file.
-- Paths are files/<user id>/<name> and images/<user id>/<name>; users only ever reach their own folder.

insert into storage.buckets (id, name, public, file_size_limit)
values ('tyd', 'tyd', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "tyd own files" on storage.objects;

create policy "tyd own files" on storage.objects for all to authenticated
using (
  bucket_id = 'tyd'
  and (storage.foldername(name))[1] in ('files', 'images')
  and (storage.foldername(name))[2] = (select auth.uid())::text
)
with check (
  bucket_id = 'tyd'
  and (storage.foldername(name))[1] in ('files', 'images')
  and (storage.foldername(name))[2] = (select auth.uid())::text
);
