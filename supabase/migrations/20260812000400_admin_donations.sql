begin;

-- Confirmação atômica de doação: só admin, marca a doação como CONFIRMADO e
-- soma o valor em campanhas.valor_arrecadado na mesma transação (evita
-- condição de corrida entre as duas escritas separadas).
create or replace function public.admin_confirmar_doacao(
  p_doacao_id uuid
)
returns public.doacoes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doacao public.doacoes;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo necessário' using errcode = '42501';
  end if;

  select * into v_doacao
  from public.doacoes
  where id = p_doacao_id
  for update;

  if not found then
    raise exception 'Doação não encontrada';
  end if;

  if v_doacao.status <> 'PENDENTE' then
    raise exception 'Somente doações pendentes podem ser confirmadas';
  end if;

  update public.doacoes
  set status = 'CONFIRMADO',
      confirmada_por = auth.uid(),
      confirmada_em = now()
  where id = p_doacao_id
  returning * into v_doacao;

  if v_doacao.campanha_id is not null then
    update public.campanhas
    set valor_arrecadado = valor_arrecadado + v_doacao.valor
    where id = v_doacao.campanha_id;
  end if;

  return v_doacao;
end;
$$;

revoke all on function public.admin_confirmar_doacao(uuid) from public;
grant execute on function public.admin_confirmar_doacao(uuid) to authenticated;

-- Rejeição de doação: só admin, marca como REJEITADO sem mexer na campanha.
create or replace function public.admin_rejeitar_doacao(
  p_doacao_id uuid
)
returns public.doacoes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doacao public.doacoes;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo necessário' using errcode = '42501';
  end if;

  select * into v_doacao
  from public.doacoes
  where id = p_doacao_id
  for update;

  if not found then
    raise exception 'Doação não encontrada';
  end if;

  if v_doacao.status <> 'PENDENTE' then
    raise exception 'Somente doações pendentes podem ser rejeitadas';
  end if;

  update public.doacoes
  set status = 'REJEITADO',
      confirmada_por = auth.uid(),
      confirmada_em = now()
  where id = p_doacao_id
  returning * into v_doacao;

  return v_doacao;
end;
$$;

revoke all on function public.admin_rejeitar_doacao(uuid) from public;
grant execute on function public.admin_rejeitar_doacao(uuid) to authenticated;

commit;
