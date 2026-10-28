begin;

create or replace function public.set_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger usuarios_set_atualizado_em before update on public.usuarios
for each row execute function public.set_atualizado_em();
create trigger animais_set_atualizado_em before update on public.animais
for each row execute function public.set_atualizado_em();
create trigger campanhas_set_atualizado_em before update on public.campanhas
for each row execute function public.set_atualizado_em();
create trigger adocoes_set_atualizado_em before update on public.adocoes
for each row execute function public.set_atualizado_em();
create trigger parceiros_set_atualizado_em before update on public.parceiros
for each row execute function public.set_atualizado_em();
create trigger eventos_set_atualizado_em before update on public.eventos
for each row execute function public.set_atualizado_em();
create trigger pontos_mapa_set_atualizado_em before update on public.pontos_mapa
for each row execute function public.set_atualizado_em();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.usuarios (
    id, nome, cpf, telefone, whatsapp, email, cidade, tipo
  ) values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)),
    nullif(trim(new.raw_user_meta_data ->> 'cpf'), ''),
    coalesce(new.raw_user_meta_data ->> 'telefone', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'cidade', ''),
    'ADOTANTE'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.preparar_nova_adocao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.usuario_id := auth.uid();
  end if;
  new.status := 'RECEBIDO';
  return new;
end;
$$;

create trigger adocoes_preparar_insert
before insert on public.adocoes
for each row execute function public.preparar_nova_adocao();

create or replace function public.registrar_nova_adocao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.adocao_historico (adocao_id, status, atualizado_por)
  values (new.id, 'RECEBIDO', new.usuario_id);

  update public.animais
  set status = 'EM_ANALISE'
  where id = new.animal_id
    and status = 'DISPONIVEL';

  return new;
end;
$$;

create trigger adocoes_registrar_historico
after insert on public.adocoes
for each row execute function public.registrar_nova_adocao();

create or replace function public.admin_atualizar_adocao(
  p_adocao_id uuid,
  p_status public.status_adocao,
  p_observacao text default null
)
returns public.adocoes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_adocao public.adocoes;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo necessário' using errcode = '42501';
  end if;

  if p_status = 'RECEBIDO' then
    raise exception 'Não é permitido retornar uma candidatura ao estado inicial';
  end if;

  select * into v_adocao
  from public.adocoes
  where id = p_adocao_id
  for update;

  if not found then
    raise exception 'Candidatura não encontrada';
  end if;

  update public.adocoes
  set status = p_status
  where id = p_adocao_id
  returning * into v_adocao;

  insert into public.adocao_historico (
    adocao_id, status, atualizado_por, observacao_interna
  ) values (
    p_adocao_id, p_status, auth.uid(), nullif(trim(p_observacao), '')
  );

  if p_status = 'FINALIZADO' then
    update public.animais set status = 'ADOTADO' where id = v_adocao.animal_id;
  elsif p_status = 'REJEITADO' and not exists (
    select 1 from public.adocoes a
    where a.animal_id = v_adocao.animal_id
      and a.id <> p_adocao_id
      and a.status in ('RECEBIDO', 'EM_ANALISE', 'ENTREVISTA', 'APROVADO')
  ) then
    update public.animais set status = 'DISPONIVEL' where id = v_adocao.animal_id;
  end if;

  return v_adocao;
end;
$$;

revoke all on function public.admin_atualizar_adocao(uuid, public.status_adocao, text) from public;
grant execute on function public.admin_atualizar_adocao(uuid, public.status_adocao, text) to authenticated;

create or replace function public.atualizar_contador_evento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.eventos
    set inscricoes_count = inscricoes_count + 1
    where id = new.evento_id;
    return new;
  end if;

  update public.eventos
  set inscricoes_count = greatest(0, inscricoes_count - 1)
  where id = old.evento_id;
  return old;
end;
$$;

create trigger evento_inscricoes_atualizar_contador
after insert or delete on public.evento_inscricoes
for each row execute function public.atualizar_contador_evento();

-- Feed deliberadamente limitado: somente doações confirmadas, com opt-in e
-- sem nome, e-mail, usuário ou comprovante.
create or replace function public.feed_doacoes_confirmadas(p_limite integer default 20)
returns table (
  campanha_id uuid,
  campanha_titulo text,
  doador text,
  valor numeric,
  confirmada_em timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    d.campanha_id,
    coalesce(c.titulo, 'Apoio geral'),
    'Doador anônimo'::text,
    d.valor,
    d.confirmada_em
  from public.doacoes d
  left join public.campanhas c on c.id = d.campanha_id
  where d.status = 'CONFIRMADO'
    and d.exibir_publicamente
  order by d.confirmada_em desc nulls last
  limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

revoke all on function public.feed_doacoes_confirmadas(integer) from public;
grant execute on function public.feed_doacoes_confirmadas(integer) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('animais', 'animais', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatares', 'avatares', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

commit;
