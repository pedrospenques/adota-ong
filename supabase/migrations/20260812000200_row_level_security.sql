begin;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.usuarios
    where id = (select auth.uid())
      and tipo = 'ADMIN'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

alter table public.usuarios enable row level security;
alter table public.animais enable row level security;
alter table public.animal_fotos enable row level security;
alter table public.campanhas enable row level security;
alter table public.campanha_atualizacoes enable row level security;
alter table public.doacoes enable row level security;
alter table public.adocoes enable row level security;
alter table public.adocao_historico enable row level security;
alter table public.adocao_notas_internas enable row level security;
alter table public.parceiros enable row level security;
alter table public.parceiro_produtos enable row level security;
alter table public.eventos enable row level security;
alter table public.evento_inscricoes enable row level security;
alter table public.pontos_mapa enable row level security;

revoke all on public.usuarios, public.animais, public.animal_fotos,
  public.campanhas, public.campanha_atualizacoes, public.doacoes,
  public.adocoes, public.adocao_historico, public.adocao_notas_internas,
  public.parceiros, public.parceiro_produtos, public.eventos,
  public.evento_inscricoes, public.pontos_mapa from anon, authenticated;

grant select on public.animais, public.animal_fotos, public.campanhas,
  public.campanha_atualizacoes, public.parceiros, public.parceiro_produtos,
  public.eventos, public.pontos_mapa to anon, authenticated;

grant select on public.usuarios, public.doacoes, public.adocoes,
  public.adocao_historico, public.adocao_notas_internas,
  public.evento_inscricoes to authenticated;

grant update (nome, data_nascimento, telefone, whatsapp, endereco, cidade, avatar_url)
  on public.usuarios to authenticated;

grant insert, update, delete on public.animais, public.animal_fotos,
  public.campanhas, public.campanha_atualizacoes, public.parceiros,
  public.parceiro_produtos, public.eventos, public.pontos_mapa to authenticated;

grant insert on public.adocoes to authenticated;
grant insert, delete on public.evento_inscricoes to authenticated;
grant insert, delete on public.adocao_notas_internas to authenticated;

-- Usuários: a coluna tipo não faz parte do grant de UPDATE.
create policy usuarios_select_proprio_ou_admin
on public.usuarios for select to authenticated
using ((select auth.uid()) = id or (select public.is_admin()));

create policy usuarios_update_proprio_ou_admin
on public.usuarios for update to authenticated
using ((select auth.uid()) = id or (select public.is_admin()))
with check ((select auth.uid()) = id or (select public.is_admin()));

-- Animais públicos apenas nos estados aprovados para catálogo.
create policy animais_select_publico
on public.animais for select to anon, authenticated
using (status in ('DISPONIVEL', 'EM_TRATAMENTO'));

create policy animais_select_admin
on public.animais for select to authenticated
using ((select public.is_admin()));

create policy animais_insert_admin
on public.animais for insert to authenticated
with check ((select public.is_admin()));

create policy animais_update_admin
on public.animais for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy animais_delete_admin
on public.animais for delete to authenticated
using ((select public.is_admin()));

create policy animal_fotos_select_publico
on public.animal_fotos for select to anon, authenticated
using (exists (
  select 1 from public.animais a
  where a.id = animal_id and a.status in ('DISPONIVEL', 'EM_TRATAMENTO')
));

create policy animal_fotos_select_admin
on public.animal_fotos for select to authenticated
using ((select public.is_admin()));

create policy animal_fotos_insert_admin
on public.animal_fotos for insert to authenticated
with check ((select public.is_admin()));

create policy animal_fotos_update_admin
on public.animal_fotos for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy animal_fotos_delete_admin
on public.animal_fotos for delete to authenticated
using ((select public.is_admin()));

create policy campanhas_select_publico
on public.campanhas for select to anon, authenticated
using (true);

create policy campanhas_insert_admin
on public.campanhas for insert to authenticated
with check ((select public.is_admin()));

create policy campanhas_update_admin
on public.campanhas for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy campanhas_delete_admin
on public.campanhas for delete to authenticated
using ((select public.is_admin()));

create policy campanha_atualizacoes_select_publico
on public.campanha_atualizacoes for select to anon, authenticated
using (true);

create policy campanha_atualizacoes_insert_admin
on public.campanha_atualizacoes for insert to authenticated
with check ((select public.is_admin()));

create policy campanha_atualizacoes_update_admin
on public.campanha_atualizacoes for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy campanha_atualizacoes_delete_admin
on public.campanha_atualizacoes for delete to authenticated
using ((select public.is_admin()));

-- Doações ficam fechadas até a fase futura. O feed público usa uma função
-- que devolve somente registros confirmados, autorizados e anonimizados.
create policy doacoes_select_propria_ou_admin
on public.doacoes for select to authenticated
using ((select auth.uid()) = usuario_id or (select public.is_admin()));

create policy doacoes_insert_propria
on public.doacoes for insert to authenticated
with check (
  (select auth.uid()) = usuario_id
  and status = 'PENDENTE'
  and confirmada_por is null
  and confirmada_em is null
);

create policy doacoes_update_admin
on public.doacoes for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy doacoes_delete_admin
on public.doacoes for delete to authenticated
using ((select public.is_admin()));

create policy adocoes_select_propria_ou_admin
on public.adocoes for select to authenticated
using ((select auth.uid()) = usuario_id or (select public.is_admin()));

create policy adocoes_insert_propria
on public.adocoes for insert to authenticated
with check ((select auth.uid()) = usuario_id and status = 'RECEBIDO');

create policy adocoes_update_admin
on public.adocoes for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy adocoes_delete_admin
on public.adocoes for delete to authenticated
using ((select public.is_admin()));

create policy adocao_historico_select_admin
on public.adocao_historico for select to authenticated
using ((select public.is_admin()));

create policy adocao_historico_insert_admin
on public.adocao_historico for insert to authenticated
with check ((select public.is_admin()));

create policy adocao_historico_update_admin
on public.adocao_historico for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy adocao_historico_delete_admin
on public.adocao_historico for delete to authenticated
using ((select public.is_admin()));

create policy adocao_notas_select_admin
on public.adocao_notas_internas for select to authenticated
using ((select public.is_admin()));

create policy adocao_notas_insert_admin
on public.adocao_notas_internas for insert to authenticated
with check ((select public.is_admin()) and autor_id = (select auth.uid()));

create policy adocao_notas_update_admin
on public.adocao_notas_internas for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy adocao_notas_delete_admin
on public.adocao_notas_internas for delete to authenticated
using ((select public.is_admin()));

create policy parceiros_select_publico
on public.parceiros for select to anon, authenticated
using (ativo);

create policy parceiros_select_admin
on public.parceiros for select to authenticated
using ((select public.is_admin()));

create policy parceiros_insert_admin
on public.parceiros for insert to authenticated
with check ((select public.is_admin()));

create policy parceiros_update_admin
on public.parceiros for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy parceiros_delete_admin
on public.parceiros for delete to authenticated
using ((select public.is_admin()));

create policy parceiro_produtos_select_publico
on public.parceiro_produtos for select to anon, authenticated
using (
  ativo and exists (
    select 1 from public.parceiros p
    where p.id = parceiro_id and p.ativo
  )
);

create policy parceiro_produtos_select_admin
on public.parceiro_produtos for select to authenticated
using ((select public.is_admin()));

create policy parceiro_produtos_insert_admin
on public.parceiro_produtos for insert to authenticated
with check ((select public.is_admin()));

create policy parceiro_produtos_update_admin
on public.parceiro_produtos for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy parceiro_produtos_delete_admin
on public.parceiro_produtos for delete to authenticated
using ((select public.is_admin()));

create policy eventos_select_publico
on public.eventos for select to anon, authenticated
using (true);

create policy eventos_insert_admin
on public.eventos for insert to authenticated
with check ((select public.is_admin()));

create policy eventos_update_admin
on public.eventos for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy eventos_delete_admin
on public.eventos for delete to authenticated
using ((select public.is_admin()));

create policy evento_inscricoes_select_propria_ou_admin
on public.evento_inscricoes for select to authenticated
using ((select auth.uid()) = usuario_id or (select public.is_admin()));

create policy evento_inscricoes_insert_propria
on public.evento_inscricoes for insert to authenticated
with check ((select auth.uid()) = usuario_id);

create policy evento_inscricoes_update_admin
on public.evento_inscricoes for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy evento_inscricoes_delete_propria_ou_admin
on public.evento_inscricoes for delete to authenticated
using ((select auth.uid()) = usuario_id or (select public.is_admin()));

create policy pontos_mapa_select_publico
on public.pontos_mapa for select to anon, authenticated
using (ativo);

create policy pontos_mapa_select_admin
on public.pontos_mapa for select to authenticated
using ((select public.is_admin()));

create policy pontos_mapa_insert_admin
on public.pontos_mapa for insert to authenticated
with check ((select public.is_admin()));

create policy pontos_mapa_update_admin
on public.pontos_mapa for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy pontos_mapa_delete_admin
on public.pontos_mapa for delete to authenticated
using ((select public.is_admin()));

-- Storage: buckets criados no arquivo 03.
create policy storage_imagens_leitura_publica
on storage.objects for select to anon, authenticated
using (bucket_id in ('animais', 'avatares'));

create policy storage_animais_insert_admin
on storage.objects for insert to authenticated
with check (
  bucket_id = 'animais'
  and (select public.is_admin())
  and storage.extension(name) in ('jpg', 'jpeg', 'png', 'webp')
);

create policy storage_animais_update_admin
on storage.objects for update to authenticated
using (bucket_id = 'animais' and (select public.is_admin()))
with check (bucket_id = 'animais' and (select public.is_admin()));

create policy storage_animais_delete_admin
on storage.objects for delete to authenticated
using (bucket_id = 'animais' and (select public.is_admin()));

create policy storage_avatares_insert_proprio
on storage.objects for insert to authenticated
with check (
  bucket_id = 'avatares'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and storage.extension(name) in ('jpg', 'jpeg', 'png', 'webp')
);

create policy storage_avatares_update_proprio
on storage.objects for update to authenticated
using (
  bucket_id = 'avatares'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'avatares'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy storage_avatares_delete_proprio
on storage.objects for delete to authenticated
using (
  bucket_id = 'avatares'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

commit;
