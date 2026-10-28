begin;

-- Cycle 1 catalog contract, confirmed against every prior migration:
-- - atualizado_em + set_atualizado_em triggers exist on all editable resources;
-- - RLS is enabled and resource policies already separate admin/owner access;
-- - authenticated still has broad UPDATE/DELETE grants, removed only at the end of this transaction;
-- - structured address columns were added by 20260902000200;
-- - partner advertisements are owner-scoped and have an update trigger.
-- Runtime catalog assertions live in supabase/tests/security_checks.sql because migrations must remain deployable.

create or replace function public._cycle1_require_authenticated()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'AUTH_REQUIRED';
  end if;
  return v_user_id;
end;
$$;

create or replace function public._cycle1_require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public._cycle1_require_authenticated();
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  return v_user_id;
end;
$$;

create or replace function public._cycle1_assert_version(
  p_current timestamptz,
  p_expected timestamptz
)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_expected is null then
    raise exception using errcode = '22023', message = 'VERSION_REQUIRED';
  end if;
  if p_current is distinct from p_expected then
    raise exception using errcode = '40001', message = 'STALE_VERSION';
  end if;
end;
$$;

create or replace function public._cycle1_assert_text(
  p_value text,
  p_min integer,
  p_max integer
)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_value is null or char_length(btrim(p_value)) < p_min or char_length(btrim(p_value)) > p_max then
    raise exception using errcode = '22023', message = 'INVALID_TEXT';
  end if;
end;
$$;

create or replace function public._cycle1_assert_phone(p_value text)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_value is null or char_length(regexp_replace(p_value, '\D', '', 'g')) not between 10 and 13 then
    raise exception using errcode = '22023', message = 'INVALID_PHONE';
  end if;
end;
$$;

create or replace function public._cycle1_assert_address(
  p_cep text,
  p_estado text,
  p_cidade text,
  p_bairro text,
  p_logradouro text,
  p_numero text,
  p_latitude double precision,
  p_longitude double precision
)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_cep is null or regexp_replace(p_cep, '\D', '', 'g') !~ '^\d{8}$'
    or p_estado is null or upper(btrim(p_estado)) !~ '^[A-Z]{2}$'
    or nullif(btrim(p_cidade), '') is null
    or nullif(btrim(p_bairro), '') is null
    or nullif(btrim(p_logradouro), '') is null
    or nullif(btrim(p_numero), '') is null
    or p_latitude is null or p_latitude not between -90 and 90
    or p_longitude is null or p_longitude not between -180 and 180 then
    raise exception using errcode = '22023', message = 'INVALID_ADDRESS';
  end if;
end;
$$;

revoke all on function public._cycle1_require_authenticated() from public, anon, authenticated;
revoke all on function public._cycle1_require_admin() from public, anon, authenticated;
revoke all on function public._cycle1_assert_version(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public._cycle1_assert_text(text, integer, integer) from public, anon, authenticated;
revoke all on function public._cycle1_assert_phone(text) from public, anon, authenticated;
revoke all on function public._cycle1_assert_address(text, text, text, text, text, text, double precision, double precision) from public, anon, authenticated;

create or replace function public.admin_atualizar_animal(
  p_animal_id uuid,
  p_atualizado_em_esperado timestamptz,
  p_nome text,
  p_especie text,
  p_genero text,
  p_docil boolean,
  p_raca text,
  p_idade_aproximada text,
  p_porte text,
  p_local_resgate text,
  p_cidade text,
  p_estado text,
  p_cep text,
  p_bairro text,
  p_logradouro text,
  p_numero text,
  p_complemento text,
  p_latitude double precision,
  p_longitude double precision,
  p_historia text,
  p_foto_storage_path text default null,
  p_foto_texto_alternativo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_animal public.animais;
  v_foto_anterior text;
begin
  perform public._cycle1_require_admin();
  if p_animal_id is null then raise exception using errcode = '22023', message = 'ID_REQUIRED'; end if;

  select * into v_animal from public.animais where id = p_animal_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_animal.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 2, 80);
  perform public._cycle1_assert_text(p_raca, 1, 80);
  perform public._cycle1_assert_text(p_idade_aproximada, 1, 40);
  perform public._cycle1_assert_text(p_local_resgate, 1, 120);
  perform public._cycle1_assert_text(p_historia, 10, 900);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_especie not in ('CAO', 'GATO', 'OUTRO')
    or p_genero not in ('MACHO', 'FEMEA', 'NAO_INFORMADO')
    or p_porte not in ('PORTE_PEQUENO', 'PORTE_MEDIO', 'PORTE_GRANDE') then
    raise exception using errcode = '22023', message = 'INVALID_ENUM';
  end if;
  if p_complemento is not null and char_length(btrim(p_complemento)) > 120 then
    raise exception using errcode = '22023', message = 'INVALID_COMPLEMENT';
  end if;
  if p_foto_storage_path is not null and (nullif(btrim(p_foto_storage_path), '') is null or char_length(p_foto_storage_path) > 500) then
    raise exception using errcode = '22023', message = 'INVALID_PHOTO_PATH';
  end if;

  update public.animais
  set nome = btrim(p_nome), especie = p_especie::public.especie_animal,
      genero = p_genero::public.genero_animal, docil = p_docil, raca = btrim(p_raca),
      idade_aproximada = btrim(p_idade_aproximada), porte = p_porte::public.porte_animal,
      local_resgate = btrim(p_local_resgate), cidade = btrim(p_cidade), estado = upper(btrim(p_estado)),
      cep = btrim(p_cep), bairro = btrim(p_bairro), logradouro = btrim(p_logradouro),
      numero = btrim(p_numero), complemento = nullif(btrim(p_complemento), ''),
      latitude = p_latitude, longitude = p_longitude, historia = btrim(p_historia)
  where id = p_animal_id
  returning * into v_animal;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;

  if p_foto_storage_path is not null then
    select storage_path into v_foto_anterior
    from public.animal_fotos where animal_id = p_animal_id and ordem = 0 for update;

    insert into public.animal_fotos (animal_id, storage_path, url_externa, texto_alternativo, ordem)
    values (p_animal_id, btrim(p_foto_storage_path), null, coalesce(btrim(p_foto_texto_alternativo), ''), 0)
    on conflict (animal_id, ordem) do update
      set storage_path = excluded.storage_path,
          url_externa = null,
          texto_alternativo = excluded.texto_alternativo;
  end if;

  return jsonb_build_object(
    'registro', to_jsonb(v_animal),
    'foto_anterior_storage_path', v_foto_anterior
  );
end;
$$;

create or replace function public.admin_atualizar_campanha(
  p_campanha_id uuid, p_atualizado_em_esperado timestamptz, p_titulo text, p_historia text,
  p_diagnostico text, p_valor_meta numeric, p_chave_pix text, p_nome_favorecido_pix text,
  p_animal_id uuid, p_foto_storage_path text default null, p_foto_url_externa text default null
)
returns public.campanhas
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_row public.campanhas;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.campanhas where id = p_campanha_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_titulo, 3, 120);
  perform public._cycle1_assert_text(p_historia, 10, 1200);
  perform public._cycle1_assert_text(p_diagnostico, 3, 700);
  perform public._cycle1_assert_text(p_chave_pix, 1, 120);
  perform public._cycle1_assert_text(p_nome_favorecido_pix, 1, 120);
  if p_valor_meta is null or p_valor_meta <= 0 then raise exception using errcode = '22023', message = 'INVALID_AMOUNT'; end if;
  if p_animal_id is not null and not exists (select 1 from public.animais where id = p_animal_id) then
    raise exception using errcode = 'P0002', message = 'RELATED_NOT_FOUND';
  end if;
  if (p_foto_storage_path is not null and char_length(btrim(p_foto_storage_path)) not between 1 and 500)
    or (p_foto_url_externa is not null and char_length(btrim(p_foto_url_externa)) not between 1 and 1000) then
    raise exception using errcode = '22023', message = 'INVALID_IMAGE_REFERENCE';
  end if;

  update public.campanhas set
    titulo = btrim(p_titulo), historia = btrim(p_historia), diagnostico = btrim(p_diagnostico),
    valor_meta = p_valor_meta, chave_pix = btrim(p_chave_pix),
    nome_favorecido_pix = btrim(p_nome_favorecido_pix), animal_id = p_animal_id,
    foto_storage_path = case when p_foto_storage_path is not null then btrim(p_foto_storage_path) when p_foto_url_externa is not null then null else foto_storage_path end,
    foto_url_externa = case when p_foto_url_externa is not null then btrim(p_foto_url_externa) when p_foto_storage_path is not null then null else foto_url_externa end
  where id = p_campanha_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

create or replace function public.admin_atualizar_evento(
  p_evento_id uuid, p_atualizado_em_esperado timestamptz, p_nome text, p_data text,
  p_horario text, p_local text, p_endereco text, p_cep text, p_estado text, p_cidade text,
  p_bairro text, p_logradouro text, p_numero text, p_complemento text,
  p_latitude double precision, p_longitude double precision, p_descricao text, p_tipo text,
  p_imagem_storage_path text default null, p_imagem_url_externa text default null
)
returns public.eventos
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_row public.eventos;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.eventos where id = p_evento_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 3, 120);
  perform public._cycle1_assert_text(p_local, 1, 120);
  perform public._cycle1_assert_text(p_endereco, 1, 300);
  perform public._cycle1_assert_text(p_descricao, 10, 900);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_data is null or p_data !~ '^\d{4}-\d{2}-\d{2}$' then raise exception using errcode = '22023', message = 'INVALID_DATE'; end if;
  if p_horario is null or p_horario !~ '^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$' then raise exception using errcode = '22023', message = 'INVALID_TIME'; end if;
  if p_tipo not in ('FEIRA_ADOCAO', 'MUTIRAO_CASTRACAO', 'BAZAR', 'EVENTO_BENEFICENTE') then raise exception using errcode = '22023', message = 'INVALID_ENUM'; end if;
  if (p_imagem_storage_path is not null and char_length(btrim(p_imagem_storage_path)) not between 1 and 500)
    or (p_imagem_url_externa is not null and char_length(btrim(p_imagem_url_externa)) not between 1 and 1000) then
    raise exception using errcode = '22023', message = 'INVALID_IMAGE_REFERENCE';
  end if;

  update public.eventos set nome = btrim(p_nome), data = p_data::date, horario = p_horario::time,
    local = btrim(p_local), endereco = btrim(p_endereco), cep = btrim(p_cep), estado = upper(btrim(p_estado)),
    cidade = btrim(p_cidade), bairro = btrim(p_bairro), logradouro = btrim(p_logradouro),
    numero = btrim(p_numero), complemento = nullif(btrim(p_complemento), ''), latitude = p_latitude,
    longitude = p_longitude, descricao = btrim(p_descricao), tipo = p_tipo::public.tipo_evento,
    imagem_storage_path = case when p_imagem_storage_path is not null then btrim(p_imagem_storage_path) when p_imagem_url_externa is not null then null else imagem_storage_path end,
    imagem_url_externa = case when p_imagem_url_externa is not null then btrim(p_imagem_url_externa) when p_imagem_storage_path is not null then null else imagem_url_externa end
  where id = p_evento_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
exception when datetime_field_overflow or invalid_datetime_format then
  raise exception using errcode = '22023', message = 'INVALID_DATE_TIME';
end;
$$;

create or replace function public.admin_atualizar_parceiro(
  p_parceiro_id uuid, p_atualizado_em_esperado timestamptz, p_nome text, p_tipo text,
  p_contato text, p_telefone text, p_whatsapp text, p_endereco text, p_cep text, p_estado text,
  p_cidade text, p_bairro text, p_logradouro text, p_numero text, p_complemento text,
  p_latitude double precision, p_longitude double precision, p_link_externo text,
  p_logo_storage_path text default null, p_logo_url_externa text default null
)
returns public.parceiros
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_row public.parceiros;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.parceiros where id = p_parceiro_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 3, 120);
  perform public._cycle1_assert_text(p_contato, 1, 80);
  perform public._cycle1_assert_text(p_endereco, 1, 300);
  perform public._cycle1_assert_phone(p_telefone);
  perform public._cycle1_assert_phone(p_whatsapp);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_tipo not in ('PETSHOP', 'CLINICA_VET', 'ALIMENTOS', 'SERVICOS', 'OUTROS') then raise exception using errcode = '22023', message = 'INVALID_ENUM'; end if;
  if p_link_externo is not null and char_length(btrim(p_link_externo)) > 500 then raise exception using errcode = '22023', message = 'INVALID_LINK'; end if;
  if (p_logo_storage_path is not null and char_length(btrim(p_logo_storage_path)) not between 1 and 500)
    or (p_logo_url_externa is not null and char_length(btrim(p_logo_url_externa)) not between 1 and 1000) then
    raise exception using errcode = '22023', message = 'INVALID_IMAGE_REFERENCE';
  end if;

  update public.parceiros set nome = btrim(p_nome), tipo = p_tipo::public.tipo_parceiro,
    contato = btrim(p_contato), telefone = btrim(p_telefone), whatsapp = btrim(p_whatsapp),
    endereco = btrim(p_endereco), cep = btrim(p_cep), estado = upper(btrim(p_estado)), cidade = btrim(p_cidade),
    bairro = btrim(p_bairro), logradouro = btrim(p_logradouro), numero = btrim(p_numero),
    complemento = nullif(btrim(p_complemento), ''), latitude = p_latitude, longitude = p_longitude,
    link_externo = nullif(btrim(p_link_externo), ''),
    logo_storage_path = case when p_logo_storage_path is not null then btrim(p_logo_storage_path) when p_logo_url_externa is not null then null else logo_storage_path end,
    logo_url_externa = case when p_logo_url_externa is not null then btrim(p_logo_url_externa) when p_logo_storage_path is not null then null else logo_url_externa end
  where id = p_parceiro_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

create or replace function public.admin_atualizar_ponto_mapa(
  p_ponto_id uuid, p_atualizado_em_esperado timestamptz, p_tipo text, p_nome text,
  p_endereco text, p_cep text, p_estado text, p_cidade text, p_bairro text, p_logradouro text,
  p_numero text, p_complemento text, p_latitude double precision, p_longitude double precision,
  p_contato text, p_telefone text, p_whatsapp text, p_horarios text, p_descricao text
)
returns public.pontos_mapa
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_row public.pontos_mapa;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.pontos_mapa where id = p_ponto_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 2, 100);
  perform public._cycle1_assert_text(p_endereco, 1, 300);
  perform public._cycle1_assert_text(p_contato, 1, 80);
  perform public._cycle1_assert_text(p_horarios, 1, 120);
  perform public._cycle1_assert_text(p_descricao, 10, 700);
  perform public._cycle1_assert_phone(p_telefone);
  perform public._cycle1_assert_phone(p_whatsapp);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_tipo not in ('ABRIGO', 'CLINICA', 'PONTO_ENTREGA', 'EVENTO', 'PETSHOP', 'PARCEIRO') then raise exception using errcode = '22023', message = 'INVALID_ENUM'; end if;

  update public.pontos_mapa set tipo = p_tipo::public.tipo_ponto_mapa, nome = btrim(p_nome),
    endereco = btrim(p_endereco), cep = btrim(p_cep), estado = upper(btrim(p_estado)), cidade = btrim(p_cidade),
    bairro = btrim(p_bairro), logradouro = btrim(p_logradouro), numero = btrim(p_numero),
    complemento = nullif(btrim(p_complemento), ''), latitude = p_latitude, longitude = p_longitude,
    contato = btrim(p_contato), telefone = btrim(p_telefone), whatsapp = btrim(p_whatsapp),
    horarios = btrim(p_horarios), descricao = btrim(p_descricao)
  where id = p_ponto_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

create or replace function public.atualizar_meu_anuncio_parceiro(
  p_anuncio_id uuid, p_atualizado_em_esperado timestamptz, p_titulo text, p_descricao text,
  p_categoria text, p_telefone text, p_link_externo text,
  p_imagem_storage_path text default null, p_imagem_url_externa text default null
)
returns public.anuncios_parceiros
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public._cycle1_require_authenticated();
  v_row public.anuncios_parceiros;
begin
  if not public.is_parceiro() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select * into v_row from public.anuncios_parceiros where id = p_anuncio_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  if v_row.usuario_id <> v_user_id and not public.is_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_titulo, 3, 90);
  perform public._cycle1_assert_text(p_descricao, 10, 600);
  perform public._cycle1_assert_phone(p_telefone);
  if p_categoria is not null and char_length(btrim(p_categoria)) > 60 then raise exception using errcode = '22023', message = 'INVALID_CATEGORY'; end if;
  if p_link_externo is not null and char_length(btrim(p_link_externo)) > 500 then raise exception using errcode = '22023', message = 'INVALID_LINK'; end if;
  if (p_imagem_storage_path is not null and char_length(btrim(p_imagem_storage_path)) not between 1 and 500)
    or (p_imagem_url_externa is not null and char_length(btrim(p_imagem_url_externa)) not between 1 and 1000) then
    raise exception using errcode = '22023', message = 'INVALID_IMAGE_REFERENCE';
  end if;

  update public.anuncios_parceiros set titulo = btrim(p_titulo), descricao = btrim(p_descricao),
    categoria = nullif(btrim(p_categoria), ''), telefone = btrim(p_telefone),
    link_externo = nullif(btrim(p_link_externo), ''),
    imagem_storage_path = case when p_imagem_storage_path is not null then btrim(p_imagem_storage_path) when p_imagem_url_externa is not null then null else imagem_storage_path end,
    imagem_url_externa = case when p_imagem_url_externa is not null then btrim(p_imagem_url_externa) when p_imagem_storage_path is not null then null else imagem_url_externa end
  where id = p_anuncio_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

create or replace function public.atualizar_meu_perfil(
  p_atualizado_em_esperado timestamptz, p_nome text, p_telefone text, p_whatsapp text,
  p_cep text, p_estado text, p_cidade text, p_bairro text, p_logradouro text, p_numero text,
  p_complemento text, p_latitude double precision, p_longitude double precision
)
returns public.usuarios
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public._cycle1_require_authenticated();
  v_row public.usuarios;
begin
  select * into v_row from public.usuarios where id = v_user_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 2, 120);
  perform public._cycle1_assert_phone(p_telefone);
  perform public._cycle1_assert_phone(p_whatsapp);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);

  update public.usuarios set nome = btrim(p_nome), telefone = btrim(p_telefone), whatsapp = btrim(p_whatsapp),
    cep = btrim(p_cep), estado = upper(btrim(p_estado)), cidade = btrim(p_cidade), bairro = btrim(p_bairro),
    logradouro = btrim(p_logradouro), numero = btrim(p_numero), complemento = nullif(btrim(p_complemento), ''),
    latitude = p_latitude, longitude = p_longitude
  where id = v_user_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

-- State transitions remain separate from editable fields.
create or replace function public.admin_alterar_status_animal(p_animal_id uuid, p_atualizado_em_esperado timestamptz, p_status text)
returns public.animais language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.animais;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.animais where id = p_animal_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_status not in ('DISPONIVEL', 'EM_TRATAMENTO', 'EM_ANALISE', 'ADOTADO', 'INATIVO') then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.animais set status = p_status::public.status_animal where id = p_animal_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

create or replace function public.admin_alterar_status_campanha(p_campanha_id uuid, p_atualizado_em_esperado timestamptz, p_status text)
returns public.campanhas language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.campanhas;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.campanhas where id = p_campanha_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_status not in ('ATIVA', 'CONCLUIDA', 'PAUSADA') then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.campanhas set status = p_status::public.status_campanha where id = p_campanha_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

create or replace function public.admin_alterar_status_parceiro(p_parceiro_id uuid, p_atualizado_em_esperado timestamptz, p_ativo boolean)
returns public.parceiros language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.parceiros;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.parceiros where id = p_parceiro_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_ativo is null then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.parceiros set ativo = p_ativo where id = p_parceiro_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

create or replace function public.admin_alterar_status_ponto_mapa(p_ponto_id uuid, p_atualizado_em_esperado timestamptz, p_ativo boolean)
returns public.pontos_mapa language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.pontos_mapa;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.pontos_mapa where id = p_ponto_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_ativo is null then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.pontos_mapa set ativo = p_ativo where id = p_ponto_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

create or replace function public.alterar_status_meu_anuncio_parceiro(p_anuncio_id uuid, p_atualizado_em_esperado timestamptz, p_ativo boolean)
returns public.anuncios_parceiros language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := public._cycle1_require_authenticated(); v_row public.anuncios_parceiros;
begin
  if not public.is_parceiro() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select * into v_row from public.anuncios_parceiros where id = p_anuncio_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  if v_row.usuario_id <> v_user_id and not public.is_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_ativo is null then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.anuncios_parceiros set ativo = p_ativo where id = p_anuncio_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

-- Version-aware delete contracts. FK violations retain SQLSTATE 23503 for the error adapter.
create or replace function public.admin_excluir_animal(p_animal_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.animais; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.animais where id = p_animal_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.animais where id = p_animal_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.admin_excluir_campanha(p_campanha_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.campanhas; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.campanhas where id = p_campanha_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.campanhas where id = p_campanha_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.admin_excluir_evento(p_evento_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.eventos; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.eventos where id = p_evento_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.eventos where id = p_evento_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.admin_excluir_parceiro(p_parceiro_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.parceiros; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.parceiros where id = p_parceiro_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.parceiros where id = p_parceiro_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.admin_excluir_ponto_mapa(p_ponto_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.pontos_mapa; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.pontos_mapa where id = p_ponto_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.pontos_mapa where id = p_ponto_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.excluir_meu_anuncio_parceiro(p_anuncio_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := public._cycle1_require_authenticated(); v_row public.anuncios_parceiros; v_id uuid;
begin
  if not public.is_parceiro() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select * into v_row from public.anuncios_parceiros where id = p_anuncio_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  if v_row.usuario_id <> v_user_id and not public.is_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.anuncios_parceiros where id = p_anuncio_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

-- New writes receive database-level safeguards without rejecting unknown legacy rows at deploy time.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'animais_cycle1_nome_check') then
    alter table public.animais add constraint animais_cycle1_nome_check check (char_length(btrim(nome)) between 2 and 80) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'campanhas_cycle1_titulo_check') then
    alter table public.campanhas add constraint campanhas_cycle1_titulo_check check (char_length(btrim(titulo)) between 3 and 120) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'eventos_cycle1_nome_check') then
    alter table public.eventos add constraint eventos_cycle1_nome_check check (char_length(btrim(nome)) between 3 and 120) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'parceiros_cycle1_telefone_check') then
    alter table public.parceiros add constraint parceiros_cycle1_telefone_check check (char_length(regexp_replace(telefone, '\D', '', 'g')) between 10 and 13) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pontos_mapa_cycle1_telefone_check') then
    alter table public.pontos_mapa add constraint pontos_mapa_cycle1_telefone_check check (char_length(regexp_replace(telefone, '\D', '', 'g')) between 10 and 13) not valid;
  end if;
end;
$$;

-- PostgreSQL grants EXECUTE to PUBLIC by default; close it before opening only to authenticated.
revoke all on function public.admin_atualizar_animal(uuid, timestamptz, text, text, text, boolean, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text) from public;
grant execute on function public.admin_atualizar_animal(uuid, timestamptz, text, text, text, boolean, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text) to authenticated;
revoke all on function public.admin_atualizar_campanha(uuid, timestamptz, text, text, text, numeric, text, text, uuid, text, text) from public;
grant execute on function public.admin_atualizar_campanha(uuid, timestamptz, text, text, text, numeric, text, text, uuid, text, text) to authenticated;
revoke all on function public.admin_atualizar_evento(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text, text) from public;
grant execute on function public.admin_atualizar_evento(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text, text) to authenticated;
revoke all on function public.admin_atualizar_parceiro(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text) from public;
grant execute on function public.admin_atualizar_parceiro(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text) to authenticated;
revoke all on function public.admin_atualizar_ponto_mapa(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text, text, text) from public;
grant execute on function public.admin_atualizar_ponto_mapa(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text, text, text) to authenticated;
revoke all on function public.atualizar_meu_anuncio_parceiro(uuid, timestamptz, text, text, text, text, text, text, text) from public;
grant execute on function public.atualizar_meu_anuncio_parceiro(uuid, timestamptz, text, text, text, text, text, text, text) to authenticated;
revoke all on function public.atualizar_meu_perfil(timestamptz, text, text, text, text, text, text, text, text, text, text, double precision, double precision) from public;
grant execute on function public.atualizar_meu_perfil(timestamptz, text, text, text, text, text, text, text, text, text, text, double precision, double precision) to authenticated;
revoke all on function public.admin_alterar_status_animal(uuid, timestamptz, text) from public;
grant execute on function public.admin_alterar_status_animal(uuid, timestamptz, text) to authenticated;
revoke all on function public.admin_alterar_status_campanha(uuid, timestamptz, text) from public;
grant execute on function public.admin_alterar_status_campanha(uuid, timestamptz, text) to authenticated;
revoke all on function public.admin_alterar_status_parceiro(uuid, timestamptz, boolean) from public;
grant execute on function public.admin_alterar_status_parceiro(uuid, timestamptz, boolean) to authenticated;
revoke all on function public.admin_alterar_status_ponto_mapa(uuid, timestamptz, boolean) from public;
grant execute on function public.admin_alterar_status_ponto_mapa(uuid, timestamptz, boolean) to authenticated;
revoke all on function public.alterar_status_meu_anuncio_parceiro(uuid, timestamptz, boolean) from public;
grant execute on function public.alterar_status_meu_anuncio_parceiro(uuid, timestamptz, boolean) to authenticated;
revoke all on function public.admin_excluir_animal(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_animal(uuid, timestamptz) to authenticated;
revoke all on function public.admin_excluir_campanha(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_campanha(uuid, timestamptz) to authenticated;
revoke all on function public.admin_excluir_evento(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_evento(uuid, timestamptz) to authenticated;
revoke all on function public.admin_excluir_parceiro(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_parceiro(uuid, timestamptz) to authenticated;
revoke all on function public.admin_excluir_ponto_mapa(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_ponto_mapa(uuid, timestamptz) to authenticated;
revoke all on function public.excluir_meu_anuncio_parceiro(uuid, timestamptz) from public;
grant execute on function public.excluir_meu_anuncio_parceiro(uuid, timestamptz) to authenticated;

-- Replacement functions are live before these revocations occur in the same transaction.
revoke update, delete on table public.animais from authenticated;
revoke update, delete on table public.campanhas from authenticated;
revoke update, delete on table public.eventos from authenticated;
revoke update, delete on table public.parceiros from authenticated;
revoke update, delete on table public.pontos_mapa from authenticated;
revoke update, delete on table public.anuncios_parceiros from authenticated;
-- UPDATE was historically granted per column on usuarios; table-level REVOKE alone does not remove it.
revoke update (
  nome, data_nascimento, telefone, whatsapp, endereco, cidade, avatar_url,
  cep, estado, bairro, logradouro, numero, complemento, latitude, longitude
) on table public.usuarios from authenticated;
revoke update on table public.usuarios from authenticated;

commit;
