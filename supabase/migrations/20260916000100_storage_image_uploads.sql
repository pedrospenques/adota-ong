begin;

alter table public.anuncios_parceiros
  add column if not exists imagem_storage_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('imagens', 'imagens', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists storage_imagens_bucket_leitura_publica on storage.objects;
create policy storage_imagens_bucket_leitura_publica
on storage.objects for select to anon, authenticated
using (bucket_id = 'imagens');

drop policy if exists storage_imagens_admin_insert on storage.objects;
create policy storage_imagens_admin_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'imagens'
  and (select public.is_admin())
  and (storage.foldername(name))[1] in ('animais', 'campanhas', 'eventos', 'parceiros')
  and storage.extension(name) in ('jpg', 'jpeg', 'png', 'webp')
);

drop policy if exists storage_imagens_admin_update on storage.objects;
create policy storage_imagens_admin_update
on storage.objects for update to authenticated
using (
  bucket_id = 'imagens'
  and (select public.is_admin())
  and (storage.foldername(name))[1] in ('animais', 'campanhas', 'eventos', 'parceiros')
)
with check (
  bucket_id = 'imagens'
  and (select public.is_admin())
  and (storage.foldername(name))[1] in ('animais', 'campanhas', 'eventos', 'parceiros')
);

drop policy if exists storage_imagens_admin_delete on storage.objects;
create policy storage_imagens_admin_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'imagens'
  and (select public.is_admin())
  and (storage.foldername(name))[1] in ('animais', 'campanhas', 'eventos', 'parceiros')
);

drop policy if exists storage_imagens_partner_ads_insert on storage.objects;
create policy storage_imagens_partner_ads_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'imagens'
  and (select public.is_parceiro())
  and (storage.foldername(name))[1] = 'anuncios-parceiros'
  and (
    (select public.is_admin())
    or (storage.foldername(name))[2] = (select auth.uid())::text
  )
  and storage.extension(name) in ('jpg', 'jpeg', 'png', 'webp')
);

drop policy if exists storage_imagens_partner_ads_update on storage.objects;
create policy storage_imagens_partner_ads_update
on storage.objects for update to authenticated
using (
  bucket_id = 'imagens'
  and (storage.foldername(name))[1] = 'anuncios-parceiros'
  and (
    (select public.is_admin())
    or ((select public.is_parceiro()) and (storage.foldername(name))[2] = (select auth.uid())::text)
  )
)
with check (
  bucket_id = 'imagens'
  and (storage.foldername(name))[1] = 'anuncios-parceiros'
  and (
    (select public.is_admin())
    or ((select public.is_parceiro()) and (storage.foldername(name))[2] = (select auth.uid())::text)
  )
);

drop policy if exists storage_imagens_partner_ads_delete on storage.objects;
create policy storage_imagens_partner_ads_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'imagens'
  and (storage.foldername(name))[1] = 'anuncios-parceiros'
  and (
    (select public.is_admin())
    or ((select public.is_parceiro()) and (storage.foldername(name))[2] = (select auth.uid())::text)
  )
);

commit;
