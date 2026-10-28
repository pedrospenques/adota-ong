begin;

-- Endereco, raca, idade e local de resgate do animal passam a ser opcionais. Quando informados,
-- continuam validados (CEP com 8 digitos, UF com 2 letras, coordenadas em par e dentro do intervalo).
create or replace function public._assert_animal_address(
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
  if (nullif(btrim(p_cep), '') is not null and regexp_replace(p_cep, '\D', '', 'g') !~ '^\d{8}$')
    or (nullif(btrim(p_estado), '') is not null and upper(btrim(p_estado)) !~ '^[A-Z]{2}$')
    or char_length(coalesce(btrim(p_cidade), '')) > 120
    or char_length(coalesce(btrim(p_bairro), '')) > 120
    or char_length(coalesce(btrim(p_logradouro), '')) > 180
    or char_length(coalesce(btrim(p_numero), '')) > 30
    or (p_latitude is null) <> (p_longitude is null)
    or (p_latitude is not null and p_latitude not between -90 and 90)
    or (p_longitude is not null and p_longitude not between -180 and 180) then
    raise exception using errcode = '22023', message = 'INVALID_ADDRESS';
  end if;
end;
$$;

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
  if char_length(coalesce(btrim(p_raca), '')) > 80
    or char_length(coalesce(btrim(p_idade_aproximada), '')) > 40
    or char_length(coalesce(btrim(p_local_resgate), '')) > 120 then
    raise exception using errcode = '22023', message = 'INVALID_TEXT';
  end if;
  perform public._cycle1_assert_text(p_historia, 10, 900);
  perform public._assert_animal_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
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
      genero = p_genero::public.genero_animal, docil = p_docil, raca = coalesce(btrim(p_raca), ''),
      idade_aproximada = coalesce(btrim(p_idade_aproximada), ''), porte = p_porte::public.porte_animal,
      local_resgate = coalesce(btrim(p_local_resgate), ''), cidade = coalesce(btrim(p_cidade), ''),
      estado = nullif(upper(btrim(p_estado)), ''),
      cep = nullif(btrim(p_cep), ''), bairro = nullif(btrim(p_bairro), ''), logradouro = nullif(btrim(p_logradouro), ''),
      numero = nullif(btrim(p_numero), ''), complemento = nullif(btrim(p_complemento), ''),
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


commit;
