begin;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'animal_fotos'
      and policyname = 'animal_fotos_select_aguardando_adocao_publico'
  ) then
    create policy animal_fotos_select_aguardando_adocao_publico
    on public.animal_fotos for select to anon, authenticated
    using (exists (
      select 1
      from public.animais a
      where a.id = animal_id
        and a.status = 'EM_ANALISE'
    ));
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'animal_fotos'
      and policyname = 'animal_fotos_select_adotante_com_ficha'
  ) then
    create policy animal_fotos_select_adotante_com_ficha
    on public.animal_fotos for select to authenticated
    using (exists (
      select 1
      from public.adocoes ad
      where ad.animal_id = animal_fotos.animal_id
        and ad.usuario_id = (select auth.uid())
    ));
  end if;
end
$$;

commit;
