begin;

-- 1) As migrations anteriores usavam "revoke ... from public", mas o Supabase concede
-- EXECUTE direto a anon e authenticated. Sem este revoke explicito, qualquer visitante
-- sem login consegue chamar as RPCs. O unico endpoint publico de proposito e o mural de
-- doacoes confirmadas.
do $$
declare
  v_fn record;
begin
  for v_fn in
    select p.oid::regprocedure as assinatura
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname <> 'feed_doacoes_confirmadas'
      and not exists (
        select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
      )
  loop
    execute format('revoke execute on function %s from anon', v_fn.assinatura);
  end loop;
end;
$$;

-- Funcoes novas no schema public nao devem nascer executaveis por anon.
alter default privileges in schema public revoke execute on functions from anon;

-- 2) Cadastro: coordenadas e CPF vem de metadados controlados pelo cliente. Valor invalido
-- ou CPF ja usado fazia o trigger falhar e o Auth devolver "Database error saving new user".
-- Agora coordenadas invalidas viram null e um CPF ja cadastrado nao bloqueia a criacao da
-- conta (o perfil fica sem CPF).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cpf text := nullif(trim(new.raw_user_meta_data ->> 'cpf'), '');
  v_lat text := nullif(trim(new.raw_user_meta_data ->> 'latitude'), '');
  v_lng text := nullif(trim(new.raw_user_meta_data ->> 'longitude'), '');
  v_latitude double precision;
  v_longitude double precision;
begin
  if v_cpf is not null and exists (select 1 from public.usuarios where cpf = v_cpf) then
    v_cpf := null;
  end if;

  if v_lat ~ '^-?[0-9]+(\.[0-9]+)?$' and v_lng ~ '^-?[0-9]+(\.[0-9]+)?$' then
    v_latitude := v_lat::double precision;
    v_longitude := v_lng::double precision;
    if v_latitude not between -90 and 90 or v_longitude not between -180 and 180 then
      v_latitude := null;
      v_longitude := null;
    end if;
  end if;

  insert into public.usuarios (
    id, nome, cpf, telefone, whatsapp, email, cidade, estado,
    cep, bairro, logradouro, numero, complemento, latitude, longitude, tipo
  ) values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)),
    v_cpf,
    coalesce(new.raw_user_meta_data ->> 'telefone', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'cidade', ''),
    nullif(trim(new.raw_user_meta_data ->> 'estado'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'cep'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'bairro'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'logradouro'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'numero'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'complemento'), ''),
    v_latitude,
    v_longitude,
    'ADOTANTE'
  );
  return new;
end;
$$;

-- 3) Indices para chaves estrangeiras apontadas pelo advisor de performance.
create index if not exists adocao_historico_atualizado_por_idx on public.adocao_historico (atualizado_por);
create index if not exists adocao_notas_autor_idx on public.adocao_notas_internas (autor_id);
create index if not exists campanha_atualizacoes_autor_idx on public.campanha_atualizacoes (autor_id);
create index if not exists doacoes_confirmada_por_idx on public.doacoes (confirmada_por);

commit;
