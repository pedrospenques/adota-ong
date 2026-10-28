begin;

-- Confirmed schema contract: doacoes stores donor email, public-feed opt-in and receipt code;
-- campanha_id is nullable with ON DELETE SET NULL; no INSERT grant existed despite the legacy policy.
create or replace function public.registrar_doacao_pix(
  p_valor numeric,
  p_campanha_id uuid,
  p_nome_doador text,
  p_email_doador text,
  p_exibir_publicamente boolean,
  p_codigo_comprovante text
)
returns public.doacoes
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_row public.doacoes;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'AUTH_REQUIRED';
  end if;
  if p_valor is null or p_valor <= 0 or p_valor > 9999999999.99 then
    raise exception using errcode = '22023', message = 'INVALID_AMOUNT';
  end if;
  perform public._cycle1_assert_text(p_nome_doador, 2, 120);
  if p_email_doador is not null and (
    char_length(btrim(p_email_doador)) > 160
    or btrim(p_email_doador) !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ) then
    raise exception using errcode = '22023', message = 'INVALID_EMAIL';
  end if;
  if p_codigo_comprovante is not null and char_length(btrim(p_codigo_comprovante)) > 120 then
    raise exception using errcode = '22023', message = 'INVALID_RECEIPT_CODE';
  end if;
  if p_exibir_publicamente is null then
    raise exception using errcode = '22023', message = 'INVALID_PUBLIC_FLAG';
  end if;
  if p_campanha_id is not null and not exists (
    select 1 from public.campanhas where id = p_campanha_id
  ) then
    raise exception using errcode = 'P0002', message = 'CAMPAIGN_NOT_FOUND';
  end if;

  insert into public.doacoes (
    campanha_id, usuario_id, nome_doador, email_doador, exibir_publicamente,
    valor, metodo, status, codigo_comprovante, confirmada_por, confirmada_em
  )
  values (
    p_campanha_id, v_user_id, btrim(p_nome_doador), nullif(lower(btrim(p_email_doador)), ''),
    p_exibir_publicamente, p_valor, 'PIX', 'PENDENTE', nullif(btrim(p_codigo_comprovante), ''),
    null, null
  )
  returning * into v_row;

  if not found then
    raise exception using errcode = 'P0002', message = 'INSERT_NOT_CONFIRMED';
  end if;
  return v_row;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'doacoes_cycle1_nome_doador_check') then
    alter table public.doacoes
      add constraint doacoes_cycle1_nome_doador_check
      check (char_length(btrim(nome_doador)) between 2 and 120) not valid;
  end if;
end;
$$;

revoke all on function public.registrar_doacao_pix(numeric, uuid, text, text, boolean, text) from public;
grant execute on function public.registrar_doacao_pix(numeric, uuid, text, text, boolean, text) to authenticated;

-- The RPC is the only browser write path; ownership can never be supplied by the browser.
revoke insert on table public.doacoes from authenticated;
drop policy if exists doacoes_insert_propria on public.doacoes;

commit;
