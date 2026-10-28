begin;

-- Eventos novos nao podem ser criados no passado, e uma edicao so pode mover a data
-- para hoje ou para o futuro. Eventos historicos continuam editaveis enquanto a data
-- nao for alterada. O dia atual segue o fuso de Sao Paulo, usado pela ONG.
create or replace function public._eventos_validar_data_futura()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Cargas administrativas sem usuario logado (seed, manutencao) nao passam por esta regra.
  if auth.uid() is not null
    and (tg_op = 'INSERT' or new.data is distinct from old.data)
    and new.data < (now() at time zone 'America/Sao_Paulo')::date then
    raise exception using errcode = '22023', message = 'EVENT_DATE_PAST';
  end if;
  return new;
end;
$$;

revoke all on function public._eventos_validar_data_futura() from public, anon, authenticated;

drop trigger if exists eventos_validar_data_futura on public.eventos;
create trigger eventos_validar_data_futura
before insert or update of data on public.eventos
for each row execute function public._eventos_validar_data_futura();

commit;
