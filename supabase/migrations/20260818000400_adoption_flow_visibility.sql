begin;

create policy animais_select_adotante_com_ficha
on public.animais for select to authenticated
using (
  exists (
    select 1
    from public.adocoes a
    where a.animal_id = animais.id
      and a.usuario_id = (select auth.uid())
  )
);

create or replace function public.preparar_nova_adocao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.status_animal;
begin
  select status into v_status
  from public.animais
  where id = new.animal_id
  for update;

  if not found then
    raise exception 'Animal não encontrado';
  end if;

  if v_status <> 'DISPONIVEL' then
    raise exception 'Este animal já está em processo de adoção ou indisponível';
  end if;

  if auth.uid() is not null then
    new.usuario_id := auth.uid();
  end if;
  new.status := 'RECEBIDO';
  return new;
end;
$$;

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

  if p_status in ('APROVADO', 'FINALIZADO') then
    update public.adocoes
    set status = 'REJEITADO'
    where animal_id = v_adocao.animal_id
      and id <> p_adocao_id
      and status in ('RECEBIDO', 'EM_ANALISE', 'ENTREVISTA', 'APROVADO');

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

revoke all on function public.preparar_nova_adocao() from public, anon, authenticated;
revoke all on function public.admin_atualizar_adocao(uuid, public.status_adocao, text) from public;
grant execute on function public.admin_atualizar_adocao(uuid, public.status_adocao, text) to authenticated;

commit;
