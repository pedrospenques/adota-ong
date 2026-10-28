begin;

-- Funcoes criadas depois de 20261027000100 nasceram executaveis por anon, porque o
-- Supabase concede EXECUTE direto a esse papel e "alter default privileges" nao cobre
-- todos os casos. Repete o revoke de forma idempotente: apenas o mural de doacoes
-- confirmadas e publico. Novas funcoes em public devem incluir o seu proprio
-- "revoke execute ... from anon" na migration que as cria.
do $$
declare
  v_fn record;
begin
  for v_fn in
    select p.oid::regprocedure as assinatura
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname <> 'feed_doacoes_confirmadas'
      and has_function_privilege('anon', p.oid, 'execute')
      and not exists (
        select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
      )
  loop
    execute format('revoke execute on function %s from anon', v_fn.assinatura);
  end loop;
end;
$$;

commit;
