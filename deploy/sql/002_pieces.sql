-- Pièces jointes des propositions (audio, PDF, Word, images) : dépôt PRIVÉ.
-- Les visiteurs peuvent seulement déposer (noms aléatoires, 15 Mo max, types contrôlés) ;
-- seul l'administrateur peut les lire ou les supprimer. Script idempotent.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mayotte-pieces', 'mayotte-pieces', false, 15728640, array[
  'image/jpeg','image/png','image/webp','image/heic',
  'application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.oasis.opendocument.text',
  'audio/mpeg','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/wav','audio/x-wav','audio/webm','audio/opus'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists mayotte_pieces_depot on storage.objects;
create policy mayotte_pieces_depot on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'mayotte-pieces' and name ~ '^[0-9a-f-]{36}\.(jpg|png|webp|heic|pdf|doc|docx|odt|mp3|m4a|aac|ogg|oga|opus|wav|webm)$');
drop policy if exists mayotte_pieces_lecture on storage.objects;
create policy mayotte_pieces_lecture on storage.objects for select to authenticated
  using (bucket_id = 'mayotte-pieces' and public.mayotte_est_admin());
drop policy if exists mayotte_pieces_suppr on storage.objects;
create policy mayotte_pieces_suppr on storage.objects for delete to authenticated
  using (bucket_id = 'mayotte-pieces' and public.mayotte_est_admin());

select 'PIECES_SQL_OK' as resultat;
