begin;

create or replace function public.inscrever_me_em_evento(p_evento_id uuid)
returns public.evento_inscricoes
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_inscricao public.evento_inscricoes;
begin
  if v_usuario_id is null then
    raise exception using errcode = '42501', message = 'AUTH_REQUIRED';
  end if;
  if p_evento_id is null then
    raise exception using errcode = '22023', message = 'INVALID_EVENT';
  end if;
  if not exists (select 1 from public.eventos where id = p_evento_id) then
    raise exception using errcode = 'P0002', message = 'EVENT_NOT_FOUND';
  end if;

  insert into public.evento_inscricoes (evento_id, usuario_id)
  values (p_evento_id, v_usuario_id)
  returning * into v_inscricao;

  return v_inscricao;
end;
$$;

create or replace function public.cancelar_minha_inscricao_evento(p_evento_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_usuario_id uuid := auth.uid();
  v_evento_id uuid;
begin
  if v_usuario_id is null then
    raise exception using errcode = '42501', message = 'AUTH_REQUIRED';
  end if;
  if p_evento_id is null then
    raise exception using errcode = '22023', message = 'INVALID_EVENT';
  end if;

  delete from public.evento_inscricoes
  where evento_id = p_evento_id
    and usuario_id = v_usuario_id
  returning evento_id into v_evento_id;

  if v_evento_id is null then
    raise exception using errcode = 'P0002', message = 'REGISTRATION_NOT_FOUND';
  end if;

  return v_evento_id;
end;
$$;

revoke all on function public.inscrever_me_em_evento(uuid) from public;
grant execute on function public.inscrever_me_em_evento(uuid) to authenticated;

revoke all on function public.cancelar_minha_inscricao_evento(uuid) from public;
grant execute on function public.cancelar_minha_inscricao_evento(uuid) to authenticated;

revoke insert, delete on table public.evento_inscricoes from authenticated;

commit;
