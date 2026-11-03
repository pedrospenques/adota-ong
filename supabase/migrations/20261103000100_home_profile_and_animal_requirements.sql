begin;

-- Perfil do lar do adotante ("Como é o seu lar") e requisitos do animal para o lar.
-- Estes objetos ja foram criados direto no banco de producao; a migration e idempotente
-- (if not exists / create or replace) para que bancos novos fiquem iguais a producao.

alter table public.usuarios add column if not exists lar jsonb;
alter table public.animais add column if not exists requisitos_lar jsonb;

create or replace function public.atualizar_meu_lar(p_lar jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  if p_lar is not null and jsonb_typeof(p_lar) <> 'object' then
    raise exception 'O lar deve ser um objeto JSON.' using errcode = '22023';
  end if;

  update public.usuarios set lar = p_lar where id = auth.uid();
end;
$function$;

create or replace function public.atualizar_requisitos_animal(p_animal_id uuid, p_requisitos jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  if not exists (select 1 from public.usuarios where id = auth.uid() and tipo = 'ADMIN') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_requisitos is not null and jsonb_typeof(p_requisitos) <> 'object' then
    raise exception 'Os requisitos devem ser um objeto JSON.' using errcode = '22023';
  end if;

  update public.animais
     set requisitos_lar = p_requisitos,
         compativel_criancas = coalesce(
           case p_requisitos ->> 'criancas' when 'SIM' then true when 'SUPERVISAO' then true when 'NAO' then false end,
           compativel_criancas),
         compativel_outros_animais = coalesce(
           case p_requisitos ->> 'outrosAnimais' when 'SIM' then true when 'SELETIVO' then true when 'NAO' then false end,
           compativel_outros_animais),
         compativel_apartamento = coalesce(
           case p_requisitos ->> 'apartamento' when 'SIM' then true when 'NAO' then false end,
           compativel_apartamento),
         compativel_quintal = coalesce(
           case p_requisitos ->> 'quintal' when 'NAO' then false when 'DESEJAVEL' then true when 'OBRIGATORIO' then true end,
           compativel_quintal)
   where id = p_animal_id;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$function$;

revoke execute on function public.atualizar_meu_lar(jsonb) from public, anon;
revoke execute on function public.atualizar_requisitos_animal(uuid, jsonb) from public, anon;
grant execute on function public.atualizar_meu_lar(jsonb) to authenticated;
grant execute on function public.atualizar_requisitos_animal(uuid, jsonb) to authenticated;

commit;
