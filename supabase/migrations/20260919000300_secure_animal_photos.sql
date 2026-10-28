begin;

-- Animal edit already replaces the primary photo metadata inside admin_atualizar_animal.
-- This separate contract covers the initial photo after animal creation without reopening direct table writes.
create or replace function public.admin_definir_foto_animal(
  p_animal_id uuid,
  p_atualizado_em_esperado timestamptz,
  p_storage_path text,
  p_texto_alternativo text
)
returns public.animal_fotos
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_animal public.animais;
  v_foto public.animal_fotos;
begin
  perform public._cycle1_require_admin();
  if p_animal_id is null then
    raise exception using errcode = '22023', message = 'ID_REQUIRED';
  end if;

  select * into v_animal
  from public.animais
  where id = p_animal_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'NOT_FOUND';
  end if;
  perform public._cycle1_assert_version(v_animal.atualizado_em, p_atualizado_em_esperado);

  if p_storage_path is null
    or char_length(btrim(p_storage_path)) not between 1 and 500
    or p_storage_path !~ '^animais/[A-Za-z0-9_-]+/[A-Za-z0-9._-]+$' then
    raise exception using errcode = '22023', message = 'INVALID_PHOTO_PATH';
  end if;
  if p_texto_alternativo is not null and char_length(btrim(p_texto_alternativo)) > 200 then
    raise exception using errcode = '22023', message = 'INVALID_ALT_TEXT';
  end if;

  insert into public.animal_fotos (
    animal_id, storage_path, url_externa, texto_alternativo, ordem
  )
  values (
    p_animal_id, btrim(p_storage_path), null, coalesce(btrim(p_texto_alternativo), ''), 0
  )
  on conflict (animal_id, ordem) do update
  set storage_path = excluded.storage_path,
      url_externa = null,
      texto_alternativo = excluded.texto_alternativo
  returning * into v_foto;

  if not found then
    raise exception using errcode = 'P0002', message = 'PHOTO_WRITE_NOT_CONFIRMED';
  end if;
  return v_foto;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'animal_fotos_cycle1_storage_path_check') then
    alter table public.animal_fotos
      add constraint animal_fotos_cycle1_storage_path_check
      check (storage_path is null or char_length(btrim(storage_path)) between 1 and 500) not valid;
  end if;
end;
$$;

revoke all on function public.admin_definir_foto_animal(uuid, timestamptz, text, text) from public;
grant execute on function public.admin_definir_foto_animal(uuid, timestamptz, text, text) to authenticated;

-- Both legitimate paths now exist: admin_atualizar_animal for edits and this RPC after creation.
revoke insert, update, delete on table public.animal_fotos from authenticated;

commit;
