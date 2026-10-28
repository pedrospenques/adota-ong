begin;

create or replace function public.admin_atualizar_tipo_usuario(
  p_usuario_id uuid,
  p_tipo public.tipo_usuario
)
returns public.usuarios
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario public.usuarios;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo necessario' using errcode = '42501';
  end if;

  if p_usuario_id = auth.uid() and p_tipo <> 'ADMIN' then
    raise exception 'Voce nao pode remover seu proprio acesso administrativo' using errcode = '42501';
  end if;

  update public.usuarios
  set tipo = p_tipo
  where id = p_usuario_id
  returning * into v_usuario;

  if v_usuario.id is null then
    raise exception 'Usuario nao encontrado' using errcode = 'P0002';
  end if;

  return v_usuario;
end;
$$;

revoke all on function public.admin_atualizar_tipo_usuario(uuid, public.tipo_usuario) from public;
grant execute on function public.admin_atualizar_tipo_usuario(uuid, public.tipo_usuario) to authenticated;

commit;
