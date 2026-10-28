begin;

create policy animais_select_aguardando_adocao_publico
on public.animais for select to anon, authenticated
using (status = 'EM_ANALISE');

create policy animal_fotos_select_aguardando_adocao_publico
on public.animal_fotos for select to anon, authenticated
using (exists (
  select 1
  from public.animais a
  where a.id = animal_id
    and a.status = 'EM_ANALISE'
));

create or replace function public.cancelar_minha_adocao(
  p_adocao_id uuid
)
returns public.adocoes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_adocao public.adocoes;
begin
  select * into v_adocao
  from public.adocoes
  where id = p_adocao_id
    and usuario_id = auth.uid()
  for update;

  if not found then
    raise exception 'Candidatura nao encontrada';
  end if;

  if v_adocao.status not in ('RECEBIDO', 'EM_ANALISE', 'ENTREVISTA') then
    raise exception 'Esta candidatura nao pode mais ser cancelada';
  end if;

  update public.adocoes
  set status = 'REJEITADO'
  where id = p_adocao_id
  returning * into v_adocao;

  insert into public.adocao_historico (
    adocao_id, status, atualizado_por, observacao_interna
  ) values (
    p_adocao_id, 'REJEITADO', auth.uid(), 'Candidatura cancelada pelo adotante'
  );

  if not exists (
    select 1
    from public.adocoes a
    where a.animal_id = v_adocao.animal_id
      and a.id <> p_adocao_id
      and a.status in ('RECEBIDO', 'EM_ANALISE', 'ENTREVISTA', 'APROVADO')
  ) then
    update public.animais
    set status = 'DISPONIVEL'
    where id = v_adocao.animal_id
      and status = 'EM_ANALISE';
  end if;

  return v_adocao;
end;
$$;

revoke all on function public.cancelar_minha_adocao(uuid) from public;
grant execute on function public.cancelar_minha_adocao(uuid) to authenticated;

commit;
