begin;

alter type public.genero_animal add value if not exists 'NAO_INFORMADO';

alter table public.animais
  add column if not exists docil boolean;

create table if not exists public.anuncios_parceiros (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  titulo text not null check (char_length(trim(titulo)) between 3 and 90),
  descricao text not null check (char_length(trim(descricao)) between 10 and 600),
  imagem_url_externa text,
  categoria text check (categoria is null or char_length(trim(categoria)) <= 60),
  telefone text not null check (char_length(regexp_replace(telefone, '\D', '', 'g')) between 10 and 13),
  link_externo text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists anuncios_parceiros_usuario_idx
  on public.anuncios_parceiros(usuario_id, criado_em desc);

drop trigger if exists anuncios_parceiros_set_atualizado_em on public.anuncios_parceiros;
create trigger anuncios_parceiros_set_atualizado_em before update on public.anuncios_parceiros
for each row execute function public.set_atualizado_em();

alter table public.anuncios_parceiros enable row level security;

grant select, insert, update, delete on public.anuncios_parceiros to authenticated;

create or replace function public.is_parceiro()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.usuarios
    where id = (select auth.uid())
      and tipo in ('PARCEIRO', 'ADMIN')
  );
$$;

revoke all on function public.is_parceiro() from public;
grant execute on function public.is_parceiro() to authenticated;

create or replace function public.validar_limite_anuncios_parceiro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  if auth.uid() is not null and not public.is_admin() then
    new.usuario_id := auth.uid();
  end if;

  if not public.is_parceiro() then
    raise exception 'Acesso de parceiro necessario' using errcode = '42501';
  end if;

  if new.ativo then
    select count(*)
      into v_total
    from public.anuncios_parceiros
    where usuario_id = new.usuario_id
      and ativo
      and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

    if v_total >= 5 then
      raise exception 'Voce atingiu o limite maximo de 5 anuncios.' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.validar_limite_anuncios_parceiro() from public;

drop trigger if exists anuncios_parceiros_validar_limite on public.anuncios_parceiros;
create trigger anuncios_parceiros_validar_limite
before insert or update on public.anuncios_parceiros
for each row execute function public.validar_limite_anuncios_parceiro();

create policy anuncios_parceiros_select_proprio_ou_admin
on public.anuncios_parceiros for select to authenticated
using ((select auth.uid()) = usuario_id or (select public.is_admin()));

create policy anuncios_parceiros_insert_proprio_parceiro
on public.anuncios_parceiros for insert to authenticated
with check ((select public.is_parceiro()) and ((select auth.uid()) = usuario_id or (select public.is_admin())));

create policy anuncios_parceiros_update_proprio_ou_admin
on public.anuncios_parceiros for update to authenticated
using (((select auth.uid()) = usuario_id and (select public.is_parceiro())) or (select public.is_admin()))
with check (((select auth.uid()) = usuario_id and (select public.is_parceiro())) or (select public.is_admin()));

create policy anuncios_parceiros_delete_proprio_ou_admin
on public.anuncios_parceiros for delete to authenticated
using (((select auth.uid()) = usuario_id and (select public.is_parceiro())) or (select public.is_admin()));

commit;
