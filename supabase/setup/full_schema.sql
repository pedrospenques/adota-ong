-- ============================================================================
-- Banco completo (gerado por "npm run schema" a partir de supabase/migrations).
-- NAO EDITE ESTE ARQUIVO: altere as migrations e gere de novo.
--
-- Use em um projeto Supabase NOVO E VAZIO: cole tudo no SQL Editor e clique em Run.
-- Nao rode em um banco que ja recebeu estas migrations (pelo CLI ou por este arquivo).
-- 24 migrations incluidas.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Migration: 20260812000100_initial_schema.sql
-- ---------------------------------------------------------------------------
begin;

create extension if not exists pgcrypto;

create type public.tipo_usuario as enum ('ADOTANTE', 'DOADOR', 'VOLUNTARIO', 'PARCEIRO', 'ADMIN');
create type public.status_animal as enum ('DISPONIVEL', 'EM_TRATAMENTO', 'EM_ANALISE', 'ADOTADO');
create type public.especie_animal as enum ('CAO', 'GATO', 'OUTRO');
create type public.genero_animal as enum ('MACHO', 'FEMEA');
create type public.porte_animal as enum ('PORTE_PEQUENO', 'PORTE_MEDIO', 'PORTE_GRANDE');
create type public.status_campanha as enum ('ATIVA', 'CONCLUIDA', 'PAUSADA');
create type public.status_doacao as enum ('PENDENTE', 'CONFIRMADO', 'REJEITADO');
create type public.status_adocao as enum ('RECEBIDO', 'EM_ANALISE', 'ENTREVISTA', 'APROVADO', 'FINALIZADO', 'REJEITADO');
create type public.tipo_residencia as enum ('CASA', 'APARTAMENTO', 'CHACARA');
create type public.nivel_experiencia as enum ('NENHUMA', 'BASICA', 'EXPERIENTE');
create type public.tipo_parceiro as enum ('PETSHOP', 'CLINICA_VET', 'ALIMENTOS', 'SERVICOS', 'OUTROS');
create type public.acao_produto as enum ('COMPRAR', 'DOAR');
create type public.tipo_evento as enum ('FEIRA_ADOCAO', 'MUTIRAO_CASTRACAO', 'BAZAR', 'EVENTO_BENEFICENTE');
create type public.tipo_ponto_mapa as enum ('ABRIGO', 'CLINICA', 'PONTO_ENTREGA', 'EVENTO');

create table public.usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  cpf text unique,
  data_nascimento date,
  telefone text not null default '',
  whatsapp text not null default '',
  email text not null,
  endereco text,
  cidade text not null default '',
  tipo public.tipo_usuario not null default 'ADOTANTE',
  avatar_url text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.animais (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  especie public.especie_animal not null,
  idade_aproximada text not null,
  genero public.genero_animal not null,
  porte public.porte_animal not null,
  raca text not null,
  local_resgate text not null,
  cidade text not null,
  status public.status_animal not null default 'DISPONIVEL',
  comportamentos text[] not null default '{}',
  compativel_criancas boolean not null default false,
  compativel_outros_animais boolean not null default false,
  compativel_apartamento boolean not null default false,
  compativel_quintal boolean not null default false,
  vacinas text[] not null default '{}',
  castrado boolean not null default false,
  necessidades_especiais text,
  doencas text,
  tratamentos text,
  historia text not null,
  busca tsvector generated always as (
    to_tsvector(
      'portuguese',
      coalesce(nome, '') || ' ' || coalesce(raca, '') || ' ' ||
      coalesce(local_resgate, '') || ' ' || coalesce(historia, '')
    )
  ) stored,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.animal_fotos (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animais(id) on delete cascade,
  storage_path text,
  url_externa text,
  texto_alternativo text not null default '',
  ordem smallint not null default 0 check (ordem >= 0),
  criado_em timestamptz not null default now(),
  unique (animal_id, ordem),
  constraint animal_foto_origem_check check (
    (storage_path is not null)::integer + (url_externa is not null)::integer = 1
  )
);

create table public.campanhas (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid references public.animais(id) on delete set null,
  titulo text not null,
  historia text not null,
  diagnostico text not null,
  valor_meta numeric(12,2) not null check (valor_meta > 0),
  valor_arrecadado numeric(12,2) not null default 0 check (valor_arrecadado >= 0),
  chave_pix text not null,
  nome_favorecido_pix text not null,
  status public.status_campanha not null default 'ATIVA',
  foto_storage_path text,
  foto_url_externa text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.campanha_atualizacoes (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  texto text not null,
  autor_id uuid references public.usuarios(id) on delete set null,
  autor_nome text not null,
  criado_em timestamptz not null default now()
);

-- Estrutura reservada para a futura fase de doações. Nenhum fluxo de pagamento
-- ou confirmação é exposto pelo frontend nesta fundação.
create table public.doacoes (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid references public.campanhas(id) on delete set null,
  usuario_id uuid references public.usuarios(id) on delete set null,
  nome_doador text not null,
  email_doador text,
  exibir_publicamente boolean not null default false,
  valor numeric(12,2) not null check (valor > 0),
  metodo text not null default 'PIX' check (metodo = 'PIX'),
  status public.status_doacao not null default 'PENDENTE',
  codigo_comprovante text,
  confirmada_por uuid references public.usuarios(id) on delete set null,
  confirmada_em timestamptz,
  criada_em timestamptz not null default now()
);

create table public.adocoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.usuarios(id) on delete restrict,
  animal_id uuid not null references public.animais(id) on delete restrict,
  residencia public.tipo_residencia not null,
  possui_outros_animais boolean not null,
  detalhes_outros_animais text,
  espaco_adequado boolean not null,
  horas_sozinho smallint not null check (horas_sozinho between 0 and 24),
  experiencia public.nivel_experiencia not null,
  motivo text not null,
  adulto_responsavel boolean not null,
  condicoes_financeiras boolean not null,
  status public.status_adocao not null default 'RECEBIDO',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint adocao_outros_animais_check check (
    possui_outros_animais or detalhes_outros_animais is null
  )
);

create table public.adocao_historico (
  id uuid primary key default gen_random_uuid(),
  adocao_id uuid not null references public.adocoes(id) on delete cascade,
  status public.status_adocao not null,
  atualizado_por uuid references public.usuarios(id) on delete set null,
  observacao_interna text,
  criado_em timestamptz not null default now()
);

create table public.adocao_notas_internas (
  id uuid primary key default gen_random_uuid(),
  adocao_id uuid not null references public.adocoes(id) on delete cascade,
  autor_id uuid references public.usuarios(id) on delete set null,
  texto text not null,
  criado_em timestamptz not null default now()
);

create table public.parceiros (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo public.tipo_parceiro not null,
  contato text not null,
  telefone text not null,
  whatsapp text not null,
  endereco text not null,
  logo_storage_path text,
  logo_url_externa text,
  link_externo text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.parceiro_produtos (
  id uuid primary key default gen_random_uuid(),
  parceiro_id uuid not null references public.parceiros(id) on delete cascade,
  nome text not null,
  descricao text not null,
  preco numeric(12,2) not null check (preco >= 0),
  acao public.acao_produto not null,
  imagem_storage_path text,
  imagem_url_externa text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.eventos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  data date not null,
  horario time not null,
  local text not null,
  endereco text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  descricao text not null,
  tipo public.tipo_evento not null,
  imagem_storage_path text,
  imagem_url_externa text,
  inscricoes_count integer not null default 0 check (inscricoes_count >= 0),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table public.evento_inscricoes (
  evento_id uuid not null references public.eventos(id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  criada_em timestamptz not null default now(),
  primary key (evento_id, usuario_id)
);

create table public.pontos_mapa (
  id uuid primary key default gen_random_uuid(),
  tipo public.tipo_ponto_mapa not null,
  nome text not null,
  endereco text not null,
  cidade text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  contato text not null,
  telefone text not null,
  whatsapp text not null,
  horarios text not null,
  descricao text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index animais_status_idx on public.animais(status);
create index animais_cidade_idx on public.animais(cidade);
create index animais_especie_idx on public.animais(especie);
create index animais_porte_idx on public.animais(porte);
create index animais_genero_idx on public.animais(genero);
create index animais_criado_em_idx on public.animais(criado_em desc);
create index animais_busca_idx on public.animais using gin(busca);
create index animal_fotos_animal_idx on public.animal_fotos(animal_id, ordem);
create index campanhas_status_idx on public.campanhas(status);
create index campanhas_animal_idx on public.campanhas(animal_id);
create index campanhas_criado_em_idx on public.campanhas(criado_em desc);
create index campanha_atualizacoes_campanha_idx on public.campanha_atualizacoes(campanha_id, criado_em desc);
create index doacoes_usuario_idx on public.doacoes(usuario_id);
create index doacoes_campanha_idx on public.doacoes(campanha_id);
create index doacoes_status_idx on public.doacoes(status);
create index doacoes_criada_em_idx on public.doacoes(criada_em desc);
create index adocoes_usuario_idx on public.adocoes(usuario_id);
create index adocoes_animal_idx on public.adocoes(animal_id);
create index adocoes_status_idx on public.adocoes(status);
create index adocoes_criado_em_idx on public.adocoes(criado_em desc);
create index adocao_historico_adocao_idx on public.adocao_historico(adocao_id, criado_em desc);
create index adocao_notas_adocao_idx on public.adocao_notas_internas(adocao_id, criado_em desc);
create index parceiros_tipo_idx on public.parceiros(tipo);
create index parceiro_produtos_parceiro_idx on public.parceiro_produtos(parceiro_id);
create index eventos_data_idx on public.eventos(data);
create index eventos_tipo_idx on public.eventos(tipo);
create index evento_inscricoes_usuario_idx on public.evento_inscricoes(usuario_id);
create index pontos_mapa_tipo_idx on public.pontos_mapa(tipo);
create index pontos_mapa_cidade_idx on public.pontos_mapa(cidade);

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260812000200_row_level_security.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20260812000300_functions_and_triggers.sql
-- ---------------------------------------------------------------------------
begin;

create or replace function public.set_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger usuarios_set_atualizado_em before update on public.usuarios
for each row execute function public.set_atualizado_em();
create trigger animais_set_atualizado_em before update on public.animais
for each row execute function public.set_atualizado_em();
create trigger campanhas_set_atualizado_em before update on public.campanhas
for each row execute function public.set_atualizado_em();
create trigger adocoes_set_atualizado_em before update on public.adocoes
for each row execute function public.set_atualizado_em();
create trigger parceiros_set_atualizado_em before update on public.parceiros
for each row execute function public.set_atualizado_em();
create trigger eventos_set_atualizado_em before update on public.eventos
for each row execute function public.set_atualizado_em();
create trigger pontos_mapa_set_atualizado_em before update on public.pontos_mapa
for each row execute function public.set_atualizado_em();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.usuarios (
    id, nome, cpf, telefone, whatsapp, email, cidade, tipo
  ) values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)),
    nullif(trim(new.raw_user_meta_data ->> 'cpf'), ''),
    coalesce(new.raw_user_meta_data ->> 'telefone', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'cidade', ''),
    'ADOTANTE'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.preparar_nova_adocao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.usuario_id := auth.uid();
  end if;
  new.status := 'RECEBIDO';
  return new;
end;
$$;

create trigger adocoes_preparar_insert
before insert on public.adocoes
for each row execute function public.preparar_nova_adocao();

create or replace function public.registrar_nova_adocao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.adocao_historico (adocao_id, status, atualizado_por)
  values (new.id, 'RECEBIDO', new.usuario_id);

  update public.animais
  set status = 'EM_ANALISE'
  where id = new.animal_id
    and status = 'DISPONIVEL';

  return new;
end;
$$;

create trigger adocoes_registrar_historico
after insert on public.adocoes
for each row execute function public.registrar_nova_adocao();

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

  if p_status = 'FINALIZADO' then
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

revoke all on function public.admin_atualizar_adocao(uuid, public.status_adocao, text) from public;
grant execute on function public.admin_atualizar_adocao(uuid, public.status_adocao, text) to authenticated;

create or replace function public.atualizar_contador_evento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.eventos
    set inscricoes_count = inscricoes_count + 1
    where id = new.evento_id;
    return new;
  end if;

  update public.eventos
  set inscricoes_count = greatest(0, inscricoes_count - 1)
  where id = old.evento_id;
  return old;
end;
$$;

create trigger evento_inscricoes_atualizar_contador
after insert or delete on public.evento_inscricoes
for each row execute function public.atualizar_contador_evento();

-- Feed deliberadamente limitado: somente doações confirmadas, com opt-in e
-- sem nome, e-mail, usuário ou comprovante.
create or replace function public.feed_doacoes_confirmadas(p_limite integer default 20)
returns table (
  campanha_id uuid,
  campanha_titulo text,
  doador text,
  valor numeric,
  confirmada_em timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    d.campanha_id,
    coalesce(c.titulo, 'Apoio geral'),
    'Doador anônimo'::text,
    d.valor,
    d.confirmada_em
  from public.doacoes d
  left join public.campanhas c on c.id = d.campanha_id
  where d.status = 'CONFIRMADO'
    and d.exibir_publicamente
  order by d.confirmada_em desc nulls last
  limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

revoke all on function public.feed_doacoes_confirmadas(integer) from public;
grant execute on function public.feed_doacoes_confirmadas(integer) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('animais', 'animais', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatares', 'avatares', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260812000400_admin_donations.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20260812000500_harden_trigger_permissions.sql
-- ---------------------------------------------------------------------------
begin;

-- Funções de trigger são chamadas pelo PostgreSQL e não precisam ficar
-- expostas como funções executáveis pelos papéis da API.
revoke all on function public.set_atualizado_em() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.preparar_nova_adocao() from public, anon, authenticated;
revoke all on function public.registrar_nova_adocao() from public, anon, authenticated;
revoke all on function public.atualizar_contador_evento() from public, anon, authenticated;

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260818000100_animal_status_inativo.sql
-- ---------------------------------------------------------------------------
begin;

-- Novo status para animais que saem de circulação sem serem excluídos (ex.: falecimento),
-- preservando o histórico de fotos, candidaturas de adoção etc. Fica fora das políticas
-- públicas de select (animais_select_publico só libera DISPONIVEL/EM_TRATAMENTO), então
-- some do catálogo automaticamente assim que marcado.
alter type public.status_animal add value if not exists 'INATIVO';

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260818000200_map_points_add_tipos.sql
-- ---------------------------------------------------------------------------
begin;

-- Novos tipos de ponto do mapa: petshops e empresas/comércios parceiros, além dos
-- já existentes (ABRIGO, CLINICA, PONTO_ENTREGA, EVENTO). Usados pelo admin para
-- marcar locais de apoio no mapa de rede territorial.
alter type public.tipo_ponto_mapa add value if not exists 'PETSHOP';
alter type public.tipo_ponto_mapa add value if not exists 'PARCEIRO';

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260818000300_admin_user_access.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20260818000400_adoption_flow_visibility.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20260818000500_adoption_cancel_and_waiting_catalog.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20260818000600_adoption_photo_visibility_fix.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20260902000100_partner_ads_and_animal_fields.sql
-- ---------------------------------------------------------------------------
begin;

alter type public.genero_animal add value if not exists 'NAO_INFORMADO';

alter table public.animais
  add column if not exists docil boolean;

create table if not exists public.anuncios_parceiros (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.usuarios(id) on delete cascade,
  titulo text not null check (char_length(trim(titulo)) between 3 and 90),
  descricao text not null check (char_length(trim(descricao)) between 10 and 600),
  imagem_url_externa text,
  categoria text check (categoria is null or char_length(trim(categoria)) <= 60),
  telefone text not null check (char_length(regexp_replace(telefone, '\D', '', 'g')) between 10 and 13),
  link_externo text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists anuncios_parceiros_usuario_idx
  on public.anuncios_parceiros(usuario_id, criado_em desc);

drop trigger if exists anuncios_parceiros_set_atualizado_em on public.anuncios_parceiros;
create trigger anuncios_parceiros_set_atualizado_em before update on public.anuncios_parceiros
for each row execute function public.set_atualizado_em();

alter table public.anuncios_parceiros enable row level security;

grant select, insert, update, delete on public.anuncios_parceiros to authenticated;

create or replace function public.is_parceiro()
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
      and tipo in ('PARCEIRO', 'ADMIN')
  );
$$;

revoke all on function public.is_parceiro() from public;
grant execute on function public.is_parceiro() to authenticated;

create or replace function public.validar_limite_anuncios_parceiro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  if auth.uid() is not null and not public.is_admin() then
    new.usuario_id := auth.uid();
  end if;

  if not public.is_parceiro() then
    raise exception 'Acesso de parceiro necessario' using errcode = '42501';
  end if;

  if new.ativo then
    select count(*)
      into v_total
    from public.anuncios_parceiros
    where usuario_id = new.usuario_id
      and ativo
      and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

    if v_total >= 5 then
      raise exception 'Voce atingiu o limite maximo de 5 anuncios.' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.validar_limite_anuncios_parceiro() from public;

drop trigger if exists anuncios_parceiros_validar_limite on public.anuncios_parceiros;
create trigger anuncios_parceiros_validar_limite
before insert or update on public.anuncios_parceiros
for each row execute function public.validar_limite_anuncios_parceiro();

create policy anuncios_parceiros_select_proprio_ou_admin
on public.anuncios_parceiros for select to authenticated
using ((select auth.uid()) = usuario_id or (select public.is_admin()));

create policy anuncios_parceiros_insert_proprio_parceiro
on public.anuncios_parceiros for insert to authenticated
with check ((select public.is_parceiro()) and ((select auth.uid()) = usuario_id or (select public.is_admin())));

create policy anuncios_parceiros_update_proprio_ou_admin
on public.anuncios_parceiros for update to authenticated
using (((select auth.uid()) = usuario_id and (select public.is_parceiro())) or (select public.is_admin()))
with check (((select auth.uid()) = usuario_id and (select public.is_parceiro())) or (select public.is_admin()));

create policy anuncios_parceiros_delete_proprio_ou_admin
on public.anuncios_parceiros for delete to authenticated
using (((select auth.uid()) = usuario_id and (select public.is_parceiro())) or (select public.is_admin()));

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260902000200_structured_addresses.sql
-- ---------------------------------------------------------------------------
begin;

alter table public.usuarios
  add column if not exists cep text,
  add column if not exists estado text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists latitude double precision check (latitude is null or latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude is null or longitude between -180 and 180);

alter table public.animais
  add column if not exists estado text,
  add column if not exists cep text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists latitude double precision check (latitude is null or latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude is null or longitude between -180 and 180);

alter table public.parceiros
  add column if not exists cep text,
  add column if not exists estado text,
  add column if not exists cidade text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text,
  add column if not exists latitude double precision check (latitude is null or latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude is null or longitude between -180 and 180);

alter table public.eventos
  add column if not exists cep text,
  add column if not exists estado text,
  add column if not exists cidade text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text;

alter table public.pontos_mapa
  add column if not exists cep text,
  add column if not exists estado text,
  add column if not exists bairro text,
  add column if not exists logradouro text,
  add column if not exists numero text,
  add column if not exists complemento text;

update public.usuarios
set
  estado = coalesce(estado, upper(nullif(substring(cidade from '[-/]\s*([A-Za-z]{2})$'), ''))),
  cidade = trim(regexp_replace(cidade, '\s*[-/]\s*[A-Za-z]{2}$', ''))
where cidade is not null and cidade <> '';

update public.animais
set
  estado = coalesce(estado, upper(nullif(substring(cidade from '[-/]\s*([A-Za-z]{2})$'), ''))),
  cidade = trim(regexp_replace(cidade, '\s*[-/]\s*[A-Za-z]{2}$', ''))
where cidade is not null and cidade <> '';

update public.parceiros
set
  estado = coalesce(estado, upper(nullif(substring(endereco from '[-/]\s*([A-Za-z]{2})$'), ''))),
  cidade = coalesce(nullif(cidade, ''), trim(nullif(substring(endereco from '-\s*([^-/]+)\s*/\s*[A-Za-z]{2}$'), '')))
where endereco is not null and endereco <> '';

update public.eventos
set
  estado = coalesce(estado, upper(nullif(substring(endereco from '[-/]\s*([A-Za-z]{2})$'), ''))),
  cidade = coalesce(nullif(cidade, ''), trim(nullif(substring(endereco from '-\s*([^-/]+)\s*/\s*[A-Za-z]{2}$'), '')))
where endereco is not null and endereco <> '';

update public.pontos_mapa
set
  estado = coalesce(estado, upper(nullif(substring(endereco from '[-/]\s*([A-Za-z]{2})$'), '')))
where endereco is not null and endereco <> '';

create index if not exists usuarios_estado_cidade_idx on public.usuarios(estado, cidade);
create index if not exists animais_estado_cidade_idx on public.animais(estado, cidade);
create index if not exists parceiros_estado_cidade_idx on public.parceiros(estado, cidade);
create index if not exists eventos_estado_cidade_idx on public.eventos(estado, cidade);
create index if not exists pontos_mapa_estado_cidade_idx on public.pontos_mapa(estado, cidade);

grant update (
  cep, estado, cidade, bairro, logradouro, numero, complemento, latitude, longitude
) on public.usuarios to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.usuarios (
    id, nome, cpf, telefone, whatsapp, email, cidade, estado,
    cep, bairro, logradouro, numero, complemento, latitude, longitude, tipo
  ) values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)),
    nullif(trim(new.raw_user_meta_data ->> 'cpf'), ''),
    coalesce(new.raw_user_meta_data ->> 'telefone', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'cidade', ''),
    nullif(trim(new.raw_user_meta_data ->> 'estado'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'cep'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'bairro'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'logradouro'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'numero'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'complemento'), ''),
    nullif(new.raw_user_meta_data ->> 'latitude', '')::double precision,
    nullif(new.raw_user_meta_data ->> 'longitude', '')::double precision,
    'ADOTANTE'
  );
  return new;
end;
$$;

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260916000100_storage_image_uploads.sql
-- ---------------------------------------------------------------------------
begin;

alter table public.anuncios_parceiros
  add column if not exists imagem_storage_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('imagens', 'imagens', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists storage_imagens_bucket_leitura_publica on storage.objects;
create policy storage_imagens_bucket_leitura_publica
on storage.objects for select to anon, authenticated
using (bucket_id = 'imagens');

drop policy if exists storage_imagens_admin_insert on storage.objects;
create policy storage_imagens_admin_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'imagens'
  and (select public.is_admin())
  and (storage.foldername(name))[1] in ('animais', 'campanhas', 'eventos', 'parceiros')
  and storage.extension(name) in ('jpg', 'jpeg', 'png', 'webp')
);

drop policy if exists storage_imagens_admin_update on storage.objects;
create policy storage_imagens_admin_update
on storage.objects for update to authenticated
using (
  bucket_id = 'imagens'
  and (select public.is_admin())
  and (storage.foldername(name))[1] in ('animais', 'campanhas', 'eventos', 'parceiros')
)
with check (
  bucket_id = 'imagens'
  and (select public.is_admin())
  and (storage.foldername(name))[1] in ('animais', 'campanhas', 'eventos', 'parceiros')
);

drop policy if exists storage_imagens_admin_delete on storage.objects;
create policy storage_imagens_admin_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'imagens'
  and (select public.is_admin())
  and (storage.foldername(name))[1] in ('animais', 'campanhas', 'eventos', 'parceiros')
);

drop policy if exists storage_imagens_partner_ads_insert on storage.objects;
create policy storage_imagens_partner_ads_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'imagens'
  and (select public.is_parceiro())
  and (storage.foldername(name))[1] = 'anuncios-parceiros'
  and (
    (select public.is_admin())
    or (storage.foldername(name))[2] = (select auth.uid())::text
  )
  and storage.extension(name) in ('jpg', 'jpeg', 'png', 'webp')
);

drop policy if exists storage_imagens_partner_ads_update on storage.objects;
create policy storage_imagens_partner_ads_update
on storage.objects for update to authenticated
using (
  bucket_id = 'imagens'
  and (storage.foldername(name))[1] = 'anuncios-parceiros'
  and (
    (select public.is_admin())
    or ((select public.is_parceiro()) and (storage.foldername(name))[2] = (select auth.uid())::text)
  )
)
with check (
  bucket_id = 'imagens'
  and (storage.foldername(name))[1] = 'anuncios-parceiros'
  and (
    (select public.is_admin())
    or ((select public.is_parceiro()) and (storage.foldername(name))[2] = (select auth.uid())::text)
  )
);

drop policy if exists storage_imagens_partner_ads_delete on storage.objects;
create policy storage_imagens_partner_ads_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'imagens'
  and (storage.foldername(name))[1] = 'anuncios-parceiros'
  and (
    (select public.is_admin())
    or ((select public.is_parceiro()) and (storage.foldername(name))[2] = (select auth.uid())::text)
  )
);

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260919000100_secure_mutation_contracts.sql
-- ---------------------------------------------------------------------------
begin;

-- Cycle 1 catalog contract, confirmed against every prior migration:
-- - atualizado_em + set_atualizado_em triggers exist on all editable resources;
-- - RLS is enabled and resource policies already separate admin/owner access;
-- - authenticated still has broad UPDATE/DELETE grants, removed only at the end of this transaction;
-- - structured address columns were added by 20260902000200;
-- - partner advertisements are owner-scoped and have an update trigger.
-- Runtime catalog assertions live in supabase/tests/security_checks.sql because migrations must remain deployable.

create or replace function public._cycle1_require_authenticated()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'AUTH_REQUIRED';
  end if;
  return v_user_id;
end;
$$;

create or replace function public._cycle1_require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public._cycle1_require_authenticated();
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'FORBIDDEN';
  end if;
  return v_user_id;
end;
$$;

create or replace function public._cycle1_assert_version(
  p_current timestamptz,
  p_expected timestamptz
)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_expected is null then
    raise exception using errcode = '22023', message = 'VERSION_REQUIRED';
  end if;
  if p_current is distinct from p_expected then
    raise exception using errcode = '40001', message = 'STALE_VERSION';
  end if;
end;
$$;

create or replace function public._cycle1_assert_text(
  p_value text,
  p_min integer,
  p_max integer
)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_value is null or char_length(btrim(p_value)) < p_min or char_length(btrim(p_value)) > p_max then
    raise exception using errcode = '22023', message = 'INVALID_TEXT';
  end if;
end;
$$;

create or replace function public._cycle1_assert_phone(p_value text)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_value is null or char_length(regexp_replace(p_value, '\D', '', 'g')) not between 10 and 13 then
    raise exception using errcode = '22023', message = 'INVALID_PHONE';
  end if;
end;
$$;

create or replace function public._cycle1_assert_address(
  p_cep text,
  p_estado text,
  p_cidade text,
  p_bairro text,
  p_logradouro text,
  p_numero text,
  p_latitude double precision,
  p_longitude double precision
)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_cep is null or regexp_replace(p_cep, '\D', '', 'g') !~ '^\d{8}$'
    or p_estado is null or upper(btrim(p_estado)) !~ '^[A-Z]{2}$'
    or nullif(btrim(p_cidade), '') is null
    or nullif(btrim(p_bairro), '') is null
    or nullif(btrim(p_logradouro), '') is null
    or nullif(btrim(p_numero), '') is null
    or p_latitude is null or p_latitude not between -90 and 90
    or p_longitude is null or p_longitude not between -180 and 180 then
    raise exception using errcode = '22023', message = 'INVALID_ADDRESS';
  end if;
end;
$$;

revoke all on function public._cycle1_require_authenticated() from public, anon, authenticated;
revoke all on function public._cycle1_require_admin() from public, anon, authenticated;
revoke all on function public._cycle1_assert_version(timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public._cycle1_assert_text(text, integer, integer) from public, anon, authenticated;
revoke all on function public._cycle1_assert_phone(text) from public, anon, authenticated;
revoke all on function public._cycle1_assert_address(text, text, text, text, text, text, double precision, double precision) from public, anon, authenticated;

create or replace function public.admin_atualizar_animal(
  p_animal_id uuid,
  p_atualizado_em_esperado timestamptz,
  p_nome text,
  p_especie text,
  p_genero text,
  p_docil boolean,
  p_raca text,
  p_idade_aproximada text,
  p_porte text,
  p_local_resgate text,
  p_cidade text,
  p_estado text,
  p_cep text,
  p_bairro text,
  p_logradouro text,
  p_numero text,
  p_complemento text,
  p_latitude double precision,
  p_longitude double precision,
  p_historia text,
  p_foto_storage_path text default null,
  p_foto_texto_alternativo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_animal public.animais;
  v_foto_anterior text;
begin
  perform public._cycle1_require_admin();
  if p_animal_id is null then raise exception using errcode = '22023', message = 'ID_REQUIRED'; end if;

  select * into v_animal from public.animais where id = p_animal_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_animal.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 2, 80);
  perform public._cycle1_assert_text(p_raca, 1, 80);
  perform public._cycle1_assert_text(p_idade_aproximada, 1, 40);
  perform public._cycle1_assert_text(p_local_resgate, 1, 120);
  perform public._cycle1_assert_text(p_historia, 10, 900);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_especie not in ('CAO', 'GATO', 'OUTRO')
    or p_genero not in ('MACHO', 'FEMEA', 'NAO_INFORMADO')
    or p_porte not in ('PORTE_PEQUENO', 'PORTE_MEDIO', 'PORTE_GRANDE') then
    raise exception using errcode = '22023', message = 'INVALID_ENUM';
  end if;
  if p_complemento is not null and char_length(btrim(p_complemento)) > 120 then
    raise exception using errcode = '22023', message = 'INVALID_COMPLEMENT';
  end if;
  if p_foto_storage_path is not null and (nullif(btrim(p_foto_storage_path), '') is null or char_length(p_foto_storage_path) > 500) then
    raise exception using errcode = '22023', message = 'INVALID_PHOTO_PATH';
  end if;

  update public.animais
  set nome = btrim(p_nome), especie = p_especie::public.especie_animal,
      genero = p_genero::public.genero_animal, docil = p_docil, raca = btrim(p_raca),
      idade_aproximada = btrim(p_idade_aproximada), porte = p_porte::public.porte_animal,
      local_resgate = btrim(p_local_resgate), cidade = btrim(p_cidade), estado = upper(btrim(p_estado)),
      cep = btrim(p_cep), bairro = btrim(p_bairro), logradouro = btrim(p_logradouro),
      numero = btrim(p_numero), complemento = nullif(btrim(p_complemento), ''),
      latitude = p_latitude, longitude = p_longitude, historia = btrim(p_historia)
  where id = p_animal_id
  returning * into v_animal;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;

  if p_foto_storage_path is not null then
    select storage_path into v_foto_anterior
    from public.animal_fotos where animal_id = p_animal_id and ordem = 0 for update;

    insert into public.animal_fotos (animal_id, storage_path, url_externa, texto_alternativo, ordem)
    values (p_animal_id, btrim(p_foto_storage_path), null, coalesce(btrim(p_foto_texto_alternativo), ''), 0)
    on conflict (animal_id, ordem) do update
      set storage_path = excluded.storage_path,
          url_externa = null,
          texto_alternativo = excluded.texto_alternativo;
  end if;

  return jsonb_build_object(
    'registro', to_jsonb(v_animal),
    'foto_anterior_storage_path', v_foto_anterior
  );
end;
$$;

create or replace function public.admin_atualizar_campanha(
  p_campanha_id uuid, p_atualizado_em_esperado timestamptz, p_titulo text, p_historia text,
  p_diagnostico text, p_valor_meta numeric, p_chave_pix text, p_nome_favorecido_pix text,
  p_animal_id uuid, p_foto_storage_path text default null, p_foto_url_externa text default null
)
returns public.campanhas
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_row public.campanhas;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.campanhas where id = p_campanha_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_titulo, 3, 120);
  perform public._cycle1_assert_text(p_historia, 10, 1200);
  perform public._cycle1_assert_text(p_diagnostico, 3, 700);
  perform public._cycle1_assert_text(p_chave_pix, 1, 120);
  perform public._cycle1_assert_text(p_nome_favorecido_pix, 1, 120);
  if p_valor_meta is null or p_valor_meta <= 0 then raise exception using errcode = '22023', message = 'INVALID_AMOUNT'; end if;
  if p_animal_id is not null and not exists (select 1 from public.animais where id = p_animal_id) then
    raise exception using errcode = 'P0002', message = 'RELATED_NOT_FOUND';
  end if;
  if (p_foto_storage_path is not null and char_length(btrim(p_foto_storage_path)) not between 1 and 500)
    or (p_foto_url_externa is not null and char_length(btrim(p_foto_url_externa)) not between 1 and 1000) then
    raise exception using errcode = '22023', message = 'INVALID_IMAGE_REFERENCE';
  end if;

  update public.campanhas set
    titulo = btrim(p_titulo), historia = btrim(p_historia), diagnostico = btrim(p_diagnostico),
    valor_meta = p_valor_meta, chave_pix = btrim(p_chave_pix),
    nome_favorecido_pix = btrim(p_nome_favorecido_pix), animal_id = p_animal_id,
    foto_storage_path = case when p_foto_storage_path is not null then btrim(p_foto_storage_path) when p_foto_url_externa is not null then null else foto_storage_path end,
    foto_url_externa = case when p_foto_url_externa is not null then btrim(p_foto_url_externa) when p_foto_storage_path is not null then null else foto_url_externa end
  where id = p_campanha_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

create or replace function public.admin_atualizar_evento(
  p_evento_id uuid, p_atualizado_em_esperado timestamptz, p_nome text, p_data text,
  p_horario text, p_local text, p_endereco text, p_cep text, p_estado text, p_cidade text,
  p_bairro text, p_logradouro text, p_numero text, p_complemento text,
  p_latitude double precision, p_longitude double precision, p_descricao text, p_tipo text,
  p_imagem_storage_path text default null, p_imagem_url_externa text default null
)
returns public.eventos
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_row public.eventos;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.eventos where id = p_evento_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 3, 120);
  perform public._cycle1_assert_text(p_local, 1, 120);
  perform public._cycle1_assert_text(p_endereco, 1, 300);
  perform public._cycle1_assert_text(p_descricao, 10, 900);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_data is null or p_data !~ '^\d{4}-\d{2}-\d{2}$' then raise exception using errcode = '22023', message = 'INVALID_DATE'; end if;
  if p_horario is null or p_horario !~ '^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$' then raise exception using errcode = '22023', message = 'INVALID_TIME'; end if;
  if p_tipo not in ('FEIRA_ADOCAO', 'MUTIRAO_CASTRACAO', 'BAZAR', 'EVENTO_BENEFICENTE') then raise exception using errcode = '22023', message = 'INVALID_ENUM'; end if;
  if (p_imagem_storage_path is not null and char_length(btrim(p_imagem_storage_path)) not between 1 and 500)
    or (p_imagem_url_externa is not null and char_length(btrim(p_imagem_url_externa)) not between 1 and 1000) then
    raise exception using errcode = '22023', message = 'INVALID_IMAGE_REFERENCE';
  end if;

  update public.eventos set nome = btrim(p_nome), data = p_data::date, horario = p_horario::time,
    local = btrim(p_local), endereco = btrim(p_endereco), cep = btrim(p_cep), estado = upper(btrim(p_estado)),
    cidade = btrim(p_cidade), bairro = btrim(p_bairro), logradouro = btrim(p_logradouro),
    numero = btrim(p_numero), complemento = nullif(btrim(p_complemento), ''), latitude = p_latitude,
    longitude = p_longitude, descricao = btrim(p_descricao), tipo = p_tipo::public.tipo_evento,
    imagem_storage_path = case when p_imagem_storage_path is not null then btrim(p_imagem_storage_path) when p_imagem_url_externa is not null then null else imagem_storage_path end,
    imagem_url_externa = case when p_imagem_url_externa is not null then btrim(p_imagem_url_externa) when p_imagem_storage_path is not null then null else imagem_url_externa end
  where id = p_evento_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
exception when datetime_field_overflow or invalid_datetime_format then
  raise exception using errcode = '22023', message = 'INVALID_DATE_TIME';
end;
$$;

create or replace function public.admin_atualizar_parceiro(
  p_parceiro_id uuid, p_atualizado_em_esperado timestamptz, p_nome text, p_tipo text,
  p_contato text, p_telefone text, p_whatsapp text, p_endereco text, p_cep text, p_estado text,
  p_cidade text, p_bairro text, p_logradouro text, p_numero text, p_complemento text,
  p_latitude double precision, p_longitude double precision, p_link_externo text,
  p_logo_storage_path text default null, p_logo_url_externa text default null
)
returns public.parceiros
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_row public.parceiros;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.parceiros where id = p_parceiro_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 3, 120);
  perform public._cycle1_assert_text(p_contato, 1, 80);
  perform public._cycle1_assert_text(p_endereco, 1, 300);
  perform public._cycle1_assert_phone(p_telefone);
  perform public._cycle1_assert_phone(p_whatsapp);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_tipo not in ('PETSHOP', 'CLINICA_VET', 'ALIMENTOS', 'SERVICOS', 'OUTROS') then raise exception using errcode = '22023', message = 'INVALID_ENUM'; end if;
  if p_link_externo is not null and char_length(btrim(p_link_externo)) > 500 then raise exception using errcode = '22023', message = 'INVALID_LINK'; end if;
  if (p_logo_storage_path is not null and char_length(btrim(p_logo_storage_path)) not between 1 and 500)
    or (p_logo_url_externa is not null and char_length(btrim(p_logo_url_externa)) not between 1 and 1000) then
    raise exception using errcode = '22023', message = 'INVALID_IMAGE_REFERENCE';
  end if;

  update public.parceiros set nome = btrim(p_nome), tipo = p_tipo::public.tipo_parceiro,
    contato = btrim(p_contato), telefone = btrim(p_telefone), whatsapp = btrim(p_whatsapp),
    endereco = btrim(p_endereco), cep = btrim(p_cep), estado = upper(btrim(p_estado)), cidade = btrim(p_cidade),
    bairro = btrim(p_bairro), logradouro = btrim(p_logradouro), numero = btrim(p_numero),
    complemento = nullif(btrim(p_complemento), ''), latitude = p_latitude, longitude = p_longitude,
    link_externo = nullif(btrim(p_link_externo), ''),
    logo_storage_path = case when p_logo_storage_path is not null then btrim(p_logo_storage_path) when p_logo_url_externa is not null then null else logo_storage_path end,
    logo_url_externa = case when p_logo_url_externa is not null then btrim(p_logo_url_externa) when p_logo_storage_path is not null then null else logo_url_externa end
  where id = p_parceiro_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

create or replace function public.admin_atualizar_ponto_mapa(
  p_ponto_id uuid, p_atualizado_em_esperado timestamptz, p_tipo text, p_nome text,
  p_endereco text, p_cep text, p_estado text, p_cidade text, p_bairro text, p_logradouro text,
  p_numero text, p_complemento text, p_latitude double precision, p_longitude double precision,
  p_contato text, p_telefone text, p_whatsapp text, p_horarios text, p_descricao text
)
returns public.pontos_mapa
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_row public.pontos_mapa;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.pontos_mapa where id = p_ponto_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 2, 100);
  perform public._cycle1_assert_text(p_endereco, 1, 300);
  perform public._cycle1_assert_text(p_contato, 1, 80);
  perform public._cycle1_assert_text(p_horarios, 1, 120);
  perform public._cycle1_assert_text(p_descricao, 10, 700);
  perform public._cycle1_assert_phone(p_telefone);
  perform public._cycle1_assert_phone(p_whatsapp);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_tipo not in ('ABRIGO', 'CLINICA', 'PONTO_ENTREGA', 'EVENTO', 'PETSHOP', 'PARCEIRO') then raise exception using errcode = '22023', message = 'INVALID_ENUM'; end if;

  update public.pontos_mapa set tipo = p_tipo::public.tipo_ponto_mapa, nome = btrim(p_nome),
    endereco = btrim(p_endereco), cep = btrim(p_cep), estado = upper(btrim(p_estado)), cidade = btrim(p_cidade),
    bairro = btrim(p_bairro), logradouro = btrim(p_logradouro), numero = btrim(p_numero),
    complemento = nullif(btrim(p_complemento), ''), latitude = p_latitude, longitude = p_longitude,
    contato = btrim(p_contato), telefone = btrim(p_telefone), whatsapp = btrim(p_whatsapp),
    horarios = btrim(p_horarios), descricao = btrim(p_descricao)
  where id = p_ponto_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

create or replace function public.atualizar_meu_anuncio_parceiro(
  p_anuncio_id uuid, p_atualizado_em_esperado timestamptz, p_titulo text, p_descricao text,
  p_categoria text, p_telefone text, p_link_externo text,
  p_imagem_storage_path text default null, p_imagem_url_externa text default null
)
returns public.anuncios_parceiros
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public._cycle1_require_authenticated();
  v_row public.anuncios_parceiros;
begin
  if not public.is_parceiro() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select * into v_row from public.anuncios_parceiros where id = p_anuncio_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  if v_row.usuario_id <> v_user_id and not public.is_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_titulo, 3, 90);
  perform public._cycle1_assert_text(p_descricao, 10, 600);
  perform public._cycle1_assert_phone(p_telefone);
  if p_categoria is not null and char_length(btrim(p_categoria)) > 60 then raise exception using errcode = '22023', message = 'INVALID_CATEGORY'; end if;
  if p_link_externo is not null and char_length(btrim(p_link_externo)) > 500 then raise exception using errcode = '22023', message = 'INVALID_LINK'; end if;
  if (p_imagem_storage_path is not null and char_length(btrim(p_imagem_storage_path)) not between 1 and 500)
    or (p_imagem_url_externa is not null and char_length(btrim(p_imagem_url_externa)) not between 1 and 1000) then
    raise exception using errcode = '22023', message = 'INVALID_IMAGE_REFERENCE';
  end if;

  update public.anuncios_parceiros set titulo = btrim(p_titulo), descricao = btrim(p_descricao),
    categoria = nullif(btrim(p_categoria), ''), telefone = btrim(p_telefone),
    link_externo = nullif(btrim(p_link_externo), ''),
    imagem_storage_path = case when p_imagem_storage_path is not null then btrim(p_imagem_storage_path) when p_imagem_url_externa is not null then null else imagem_storage_path end,
    imagem_url_externa = case when p_imagem_url_externa is not null then btrim(p_imagem_url_externa) when p_imagem_storage_path is not null then null else imagem_url_externa end
  where id = p_anuncio_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

create or replace function public.atualizar_meu_perfil(
  p_atualizado_em_esperado timestamptz, p_nome text, p_telefone text, p_whatsapp text,
  p_cep text, p_estado text, p_cidade text, p_bairro text, p_logradouro text, p_numero text,
  p_complemento text, p_latitude double precision, p_longitude double precision
)
returns public.usuarios
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public._cycle1_require_authenticated();
  v_row public.usuarios;
begin
  select * into v_row from public.usuarios where id = v_user_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 2, 120);
  perform public._cycle1_assert_phone(p_telefone);
  perform public._cycle1_assert_phone(p_whatsapp);
  perform public._cycle1_assert_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);

  update public.usuarios set nome = btrim(p_nome), telefone = btrim(p_telefone), whatsapp = btrim(p_whatsapp),
    cep = btrim(p_cep), estado = upper(btrim(p_estado)), cidade = btrim(p_cidade), bairro = btrim(p_bairro),
    logradouro = btrim(p_logradouro), numero = btrim(p_numero), complemento = nullif(btrim(p_complemento), ''),
    latitude = p_latitude, longitude = p_longitude
  where id = v_user_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end;
$$;

-- State transitions remain separate from editable fields.
create or replace function public.admin_alterar_status_animal(p_animal_id uuid, p_atualizado_em_esperado timestamptz, p_status text)
returns public.animais language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.animais;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.animais where id = p_animal_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_status not in ('DISPONIVEL', 'EM_TRATAMENTO', 'EM_ANALISE', 'ADOTADO', 'INATIVO') then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.animais set status = p_status::public.status_animal where id = p_animal_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

create or replace function public.admin_alterar_status_campanha(p_campanha_id uuid, p_atualizado_em_esperado timestamptz, p_status text)
returns public.campanhas language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.campanhas;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.campanhas where id = p_campanha_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_status not in ('ATIVA', 'CONCLUIDA', 'PAUSADA') then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.campanhas set status = p_status::public.status_campanha where id = p_campanha_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

create or replace function public.admin_alterar_status_parceiro(p_parceiro_id uuid, p_atualizado_em_esperado timestamptz, p_ativo boolean)
returns public.parceiros language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.parceiros;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.parceiros where id = p_parceiro_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_ativo is null then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.parceiros set ativo = p_ativo where id = p_parceiro_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

create or replace function public.admin_alterar_status_ponto_mapa(p_ponto_id uuid, p_atualizado_em_esperado timestamptz, p_ativo boolean)
returns public.pontos_mapa language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.pontos_mapa;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.pontos_mapa where id = p_ponto_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_ativo is null then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.pontos_mapa set ativo = p_ativo where id = p_ponto_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

create or replace function public.alterar_status_meu_anuncio_parceiro(p_anuncio_id uuid, p_atualizado_em_esperado timestamptz, p_ativo boolean)
returns public.anuncios_parceiros language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := public._cycle1_require_authenticated(); v_row public.anuncios_parceiros;
begin
  if not public.is_parceiro() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select * into v_row from public.anuncios_parceiros where id = p_anuncio_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  if v_row.usuario_id <> v_user_id and not public.is_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  if p_ativo is null then raise exception using errcode = '22023', message = 'INVALID_STATUS'; end if;
  update public.anuncios_parceiros set ativo = p_ativo where id = p_anuncio_id returning * into v_row;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_row;
end; $$;

-- Version-aware delete contracts. FK violations retain SQLSTATE 23503 for the error adapter.
create or replace function public.admin_excluir_animal(p_animal_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.animais; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.animais where id = p_animal_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.animais where id = p_animal_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.admin_excluir_campanha(p_campanha_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.campanhas; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.campanhas where id = p_campanha_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.campanhas where id = p_campanha_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.admin_excluir_evento(p_evento_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.eventos; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.eventos where id = p_evento_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.eventos where id = p_evento_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.admin_excluir_parceiro(p_parceiro_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.parceiros; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.parceiros where id = p_parceiro_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.parceiros where id = p_parceiro_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.admin_excluir_ponto_mapa(p_ponto_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.pontos_mapa; v_id uuid;
begin
  perform public._cycle1_require_admin();
  select * into v_row from public.pontos_mapa where id = p_ponto_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.pontos_mapa where id = p_ponto_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

create or replace function public.excluir_meu_anuncio_parceiro(p_anuncio_id uuid, p_atualizado_em_esperado timestamptz)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user_id uuid := public._cycle1_require_authenticated(); v_row public.anuncios_parceiros; v_id uuid;
begin
  if not public.is_parceiro() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  select * into v_row from public.anuncios_parceiros where id = p_anuncio_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  if v_row.usuario_id <> v_user_id and not public.is_admin() then raise exception using errcode = '42501', message = 'FORBIDDEN'; end if;
  perform public._cycle1_assert_version(v_row.atualizado_em, p_atualizado_em_esperado);
  delete from public.anuncios_parceiros where id = p_anuncio_id returning id into v_id;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  return v_id;
end; $$;

-- New writes receive database-level safeguards without rejecting unknown legacy rows at deploy time.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'animais_cycle1_nome_check') then
    alter table public.animais add constraint animais_cycle1_nome_check check (char_length(btrim(nome)) between 2 and 80) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'campanhas_cycle1_titulo_check') then
    alter table public.campanhas add constraint campanhas_cycle1_titulo_check check (char_length(btrim(titulo)) between 3 and 120) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'eventos_cycle1_nome_check') then
    alter table public.eventos add constraint eventos_cycle1_nome_check check (char_length(btrim(nome)) between 3 and 120) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'parceiros_cycle1_telefone_check') then
    alter table public.parceiros add constraint parceiros_cycle1_telefone_check check (char_length(regexp_replace(telefone, '\D', '', 'g')) between 10 and 13) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pontos_mapa_cycle1_telefone_check') then
    alter table public.pontos_mapa add constraint pontos_mapa_cycle1_telefone_check check (char_length(regexp_replace(telefone, '\D', '', 'g')) between 10 and 13) not valid;
  end if;
end;
$$;

-- PostgreSQL grants EXECUTE to PUBLIC by default; close it before opening only to authenticated.
revoke all on function public.admin_atualizar_animal(uuid, timestamptz, text, text, text, boolean, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text) from public;
grant execute on function public.admin_atualizar_animal(uuid, timestamptz, text, text, text, boolean, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text) to authenticated;
revoke all on function public.admin_atualizar_campanha(uuid, timestamptz, text, text, text, numeric, text, text, uuid, text, text) from public;
grant execute on function public.admin_atualizar_campanha(uuid, timestamptz, text, text, text, numeric, text, text, uuid, text, text) to authenticated;
revoke all on function public.admin_atualizar_evento(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text, text) from public;
grant execute on function public.admin_atualizar_evento(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text, text) to authenticated;
revoke all on function public.admin_atualizar_parceiro(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text) from public;
grant execute on function public.admin_atualizar_parceiro(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text) to authenticated;
revoke all on function public.admin_atualizar_ponto_mapa(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text, text, text) from public;
grant execute on function public.admin_atualizar_ponto_mapa(uuid, timestamptz, text, text, text, text, text, text, text, text, text, text, double precision, double precision, text, text, text, text, text) to authenticated;
revoke all on function public.atualizar_meu_anuncio_parceiro(uuid, timestamptz, text, text, text, text, text, text, text) from public;
grant execute on function public.atualizar_meu_anuncio_parceiro(uuid, timestamptz, text, text, text, text, text, text, text) to authenticated;
revoke all on function public.atualizar_meu_perfil(timestamptz, text, text, text, text, text, text, text, text, text, text, double precision, double precision) from public;
grant execute on function public.atualizar_meu_perfil(timestamptz, text, text, text, text, text, text, text, text, text, text, double precision, double precision) to authenticated;
revoke all on function public.admin_alterar_status_animal(uuid, timestamptz, text) from public;
grant execute on function public.admin_alterar_status_animal(uuid, timestamptz, text) to authenticated;
revoke all on function public.admin_alterar_status_campanha(uuid, timestamptz, text) from public;
grant execute on function public.admin_alterar_status_campanha(uuid, timestamptz, text) to authenticated;
revoke all on function public.admin_alterar_status_parceiro(uuid, timestamptz, boolean) from public;
grant execute on function public.admin_alterar_status_parceiro(uuid, timestamptz, boolean) to authenticated;
revoke all on function public.admin_alterar_status_ponto_mapa(uuid, timestamptz, boolean) from public;
grant execute on function public.admin_alterar_status_ponto_mapa(uuid, timestamptz, boolean) to authenticated;
revoke all on function public.alterar_status_meu_anuncio_parceiro(uuid, timestamptz, boolean) from public;
grant execute on function public.alterar_status_meu_anuncio_parceiro(uuid, timestamptz, boolean) to authenticated;
revoke all on function public.admin_excluir_animal(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_animal(uuid, timestamptz) to authenticated;
revoke all on function public.admin_excluir_campanha(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_campanha(uuid, timestamptz) to authenticated;
revoke all on function public.admin_excluir_evento(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_evento(uuid, timestamptz) to authenticated;
revoke all on function public.admin_excluir_parceiro(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_parceiro(uuid, timestamptz) to authenticated;
revoke all on function public.admin_excluir_ponto_mapa(uuid, timestamptz) from public;
grant execute on function public.admin_excluir_ponto_mapa(uuid, timestamptz) to authenticated;
revoke all on function public.excluir_meu_anuncio_parceiro(uuid, timestamptz) from public;
grant execute on function public.excluir_meu_anuncio_parceiro(uuid, timestamptz) to authenticated;

-- Replacement functions are live before these revocations occur in the same transaction.
revoke update, delete on table public.animais from authenticated;
revoke update, delete on table public.campanhas from authenticated;
revoke update, delete on table public.eventos from authenticated;
revoke update, delete on table public.parceiros from authenticated;
revoke update, delete on table public.pontos_mapa from authenticated;
revoke update, delete on table public.anuncios_parceiros from authenticated;
-- UPDATE was historically granted per column on usuarios; table-level REVOKE alone does not remove it.
revoke update (
  nome, data_nascimento, telefone, whatsapp, endereco, cidade, avatar_url,
  cep, estado, bairro, logradouro, numero, complemento, latitude, longitude
) on table public.usuarios from authenticated;
revoke update on table public.usuarios from authenticated;

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260919000200_secure_donation_registration.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20260919000300_secure_animal_photos.sql
-- ---------------------------------------------------------------------------
begin;

-- Animal edit already replaces the primary photo metadata inside admin_atualizar_animal.
-- This separate contract covers the initial photo after animal creation without reopening direct table writes.
create or replace function public.admin_definir_foto_animal(
  p_animal_id uuid,
  p_atualizado_em_esperado timestamptz,
  p_storage_path text,
  p_texto_alternativo text
)
returns public.animal_fotos
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_animal public.animais;
  v_foto public.animal_fotos;
begin
  perform public._cycle1_require_admin();
  if p_animal_id is null then
    raise exception using errcode = '22023', message = 'ID_REQUIRED';
  end if;

  select * into v_animal
  from public.animais
  where id = p_animal_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'NOT_FOUND';
  end if;
  perform public._cycle1_assert_version(v_animal.atualizado_em, p_atualizado_em_esperado);

  if p_storage_path is null
    or char_length(btrim(p_storage_path)) not between 1 and 500
    or p_storage_path !~ '^animais/[A-Za-z0-9_-]+/[A-Za-z0-9._-]+$' then
    raise exception using errcode = '22023', message = 'INVALID_PHOTO_PATH';
  end if;
  if p_texto_alternativo is not null and char_length(btrim(p_texto_alternativo)) > 200 then
    raise exception using errcode = '22023', message = 'INVALID_ALT_TEXT';
  end if;

  insert into public.animal_fotos (
    animal_id, storage_path, url_externa, texto_alternativo, ordem
  )
  values (
    p_animal_id, btrim(p_storage_path), null, coalesce(btrim(p_texto_alternativo), ''), 0
  )
  on conflict (animal_id, ordem) do update
  set storage_path = excluded.storage_path,
      url_externa = null,
      texto_alternativo = excluded.texto_alternativo
  returning * into v_foto;

  if not found then
    raise exception using errcode = 'P0002', message = 'PHOTO_WRITE_NOT_CONFIRMED';
  end if;
  return v_foto;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'animal_fotos_cycle1_storage_path_check') then
    alter table public.animal_fotos
      add constraint animal_fotos_cycle1_storage_path_check
      check (storage_path is null or char_length(btrim(storage_path)) between 1 and 500) not valid;
  end if;
end;
$$;

revoke all on function public.admin_definir_foto_animal(uuid, timestamptz, text, text) from public;
grant execute on function public.admin_definir_foto_animal(uuid, timestamptz, text, text) to authenticated;

-- Both legitimate paths now exist: admin_atualizar_animal for edits and this RPC after creation.
revoke insert, update, delete on table public.animal_fotos from authenticated;

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260920000100_secure_event_registrations.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20260922000100_optional_animal_coordinates.sql
-- ---------------------------------------------------------------------------
begin;

create or replace function public._assert_animal_address(
  p_cep text,
  p_estado text,
  p_cidade text,
  p_bairro text,
  p_logradouro text,
  p_numero text,
  p_latitude double precision,
  p_longitude double precision
)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_cep is null or regexp_replace(p_cep, '\D', '', 'g') !~ '^\d{8}$'
    or p_estado is null or upper(btrim(p_estado)) !~ '^[A-Z]{2}$'
    or nullif(btrim(p_cidade), '') is null
    or nullif(btrim(p_bairro), '') is null
    or nullif(btrim(p_logradouro), '') is null
    or nullif(btrim(p_numero), '') is null
    or (p_latitude is null) <> (p_longitude is null)
    or (p_latitude is not null and p_latitude not between -90 and 90)
    or (p_longitude is not null and p_longitude not between -180 and 180) then
    raise exception using errcode = '22023', message = 'INVALID_ADDRESS';
  end if;
end;
$$;

revoke all on function public._assert_animal_address(text, text, text, text, text, text, double precision, double precision)
  from public, anon, authenticated;

create or replace function public.admin_atualizar_animal(
  p_animal_id uuid,
  p_atualizado_em_esperado timestamptz,
  p_nome text,
  p_especie text,
  p_genero text,
  p_docil boolean,
  p_raca text,
  p_idade_aproximada text,
  p_porte text,
  p_local_resgate text,
  p_cidade text,
  p_estado text,
  p_cep text,
  p_bairro text,
  p_logradouro text,
  p_numero text,
  p_complemento text,
  p_latitude double precision,
  p_longitude double precision,
  p_historia text,
  p_foto_storage_path text default null,
  p_foto_texto_alternativo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_animal public.animais;
  v_foto_anterior text;
begin
  perform public._cycle1_require_admin();
  if p_animal_id is null then raise exception using errcode = '22023', message = 'ID_REQUIRED'; end if;

  select * into v_animal from public.animais where id = p_animal_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_animal.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 2, 80);
  perform public._cycle1_assert_text(p_raca, 1, 80);
  perform public._cycle1_assert_text(p_idade_aproximada, 1, 40);
  perform public._cycle1_assert_text(p_local_resgate, 1, 120);
  perform public._cycle1_assert_text(p_historia, 10, 900);
  perform public._assert_animal_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_especie not in ('CAO', 'GATO', 'OUTRO')
    or p_genero not in ('MACHO', 'FEMEA', 'NAO_INFORMADO')
    or p_porte not in ('PORTE_PEQUENO', 'PORTE_MEDIO', 'PORTE_GRANDE') then
    raise exception using errcode = '22023', message = 'INVALID_ENUM';
  end if;
  if p_complemento is not null and char_length(btrim(p_complemento)) > 120 then
    raise exception using errcode = '22023', message = 'INVALID_COMPLEMENT';
  end if;
  if p_foto_storage_path is not null and (nullif(btrim(p_foto_storage_path), '') is null or char_length(p_foto_storage_path) > 500) then
    raise exception using errcode = '22023', message = 'INVALID_PHOTO_PATH';
  end if;

  update public.animais
  set nome = btrim(p_nome), especie = p_especie::public.especie_animal,
      genero = p_genero::public.genero_animal, docil = p_docil, raca = btrim(p_raca),
      idade_aproximada = btrim(p_idade_aproximada), porte = p_porte::public.porte_animal,
      local_resgate = btrim(p_local_resgate), cidade = btrim(p_cidade), estado = upper(btrim(p_estado)),
      cep = btrim(p_cep), bairro = btrim(p_bairro), logradouro = btrim(p_logradouro),
      numero = btrim(p_numero), complemento = nullif(btrim(p_complemento), ''),
      latitude = p_latitude, longitude = p_longitude, historia = btrim(p_historia)
  where id = p_animal_id
  returning * into v_animal;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;

  if p_foto_storage_path is not null then
    select storage_path into v_foto_anterior
    from public.animal_fotos where animal_id = p_animal_id and ordem = 0 for update;

    insert into public.animal_fotos (animal_id, storage_path, url_externa, texto_alternativo, ordem)
    values (p_animal_id, btrim(p_foto_storage_path), null, coalesce(btrim(p_foto_texto_alternativo), ''), 0)
    on conflict (animal_id, ordem) do update
      set storage_path = excluded.storage_path,
          url_externa = null,
          texto_alternativo = excluded.texto_alternativo;
  end if;

  return jsonb_build_object(
    'registro', to_jsonb(v_animal),
    'foto_anterior_storage_path', v_foto_anterior
  );
end;
$$;

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20260929000100_event_date_not_in_past.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20261027000100_auth_hardening.sql
-- ---------------------------------------------------------------------------
begin;

-- 1) As migrations anteriores usavam "revoke ... from public", mas o Supabase concede
-- EXECUTE direto a anon e authenticated. Sem este revoke explicito, qualquer visitante
-- sem login consegue chamar as RPCs. O unico endpoint publico de proposito e o mural de
-- doacoes confirmadas.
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
      and not exists (
        select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e'
      )
  loop
    execute format('revoke execute on function %s from anon', v_fn.assinatura);
  end loop;
end;
$$;

-- Funcoes novas no schema public nao devem nascer executaveis por anon.
alter default privileges in schema public revoke execute on functions from anon;

-- 2) Cadastro: coordenadas e CPF vem de metadados controlados pelo cliente. Valor invalido
-- ou CPF ja usado fazia o trigger falhar e o Auth devolver "Database error saving new user".
-- Agora coordenadas invalidas viram null e um CPF ja cadastrado nao bloqueia a criacao da
-- conta (o perfil fica sem CPF).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cpf text := nullif(trim(new.raw_user_meta_data ->> 'cpf'), '');
  v_lat text := nullif(trim(new.raw_user_meta_data ->> 'latitude'), '');
  v_lng text := nullif(trim(new.raw_user_meta_data ->> 'longitude'), '');
  v_latitude double precision;
  v_longitude double precision;
begin
  if v_cpf is not null and exists (select 1 from public.usuarios where cpf = v_cpf) then
    v_cpf := null;
  end if;

  if v_lat ~ '^-?[0-9]+(\.[0-9]+)?$' and v_lng ~ '^-?[0-9]+(\.[0-9]+)?$' then
    v_latitude := v_lat::double precision;
    v_longitude := v_lng::double precision;
    if v_latitude not between -90 and 90 or v_longitude not between -180 and 180 then
      v_latitude := null;
      v_longitude := null;
    end if;
  end if;

  insert into public.usuarios (
    id, nome, cpf, telefone, whatsapp, email, cidade, estado,
    cep, bairro, logradouro, numero, complemento, latitude, longitude, tipo
  ) values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)),
    v_cpf,
    coalesce(new.raw_user_meta_data ->> 'telefone', ''),
    coalesce(new.raw_user_meta_data ->> 'whatsapp', ''),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'cidade', ''),
    nullif(trim(new.raw_user_meta_data ->> 'estado'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'cep'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'bairro'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'logradouro'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'numero'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'complemento'), ''),
    v_latitude,
    v_longitude,
    'ADOTANTE'
  );
  return new;
end;
$$;

-- 3) Indices para chaves estrangeiras apontadas pelo advisor de performance.
create index if not exists adocao_historico_atualizado_por_idx on public.adocao_historico (atualizado_por);
create index if not exists adocao_notas_autor_idx on public.adocao_notas_internas (autor_id);
create index if not exists campanha_atualizacoes_autor_idx on public.campanha_atualizacoes (autor_id);
create index if not exists doacoes_confirmada_por_idx on public.doacoes (confirmada_por);

commit;

-- ---------------------------------------------------------------------------
-- Migration: 20261027000200_animal_optional_fields.sql
-- ---------------------------------------------------------------------------
begin;

-- Endereco, raca, idade e local de resgate do animal passam a ser opcionais. Quando informados,
-- continuam validados (CEP com 8 digitos, UF com 2 letras, coordenadas em par e dentro do intervalo).
create or replace function public._assert_animal_address(
  p_cep text,
  p_estado text,
  p_cidade text,
  p_bairro text,
  p_logradouro text,
  p_numero text,
  p_latitude double precision,
  p_longitude double precision
)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if (nullif(btrim(p_cep), '') is not null and regexp_replace(p_cep, '\D', '', 'g') !~ '^\d{8}$')
    or (nullif(btrim(p_estado), '') is not null and upper(btrim(p_estado)) !~ '^[A-Z]{2}$')
    or char_length(coalesce(btrim(p_cidade), '')) > 120
    or char_length(coalesce(btrim(p_bairro), '')) > 120
    or char_length(coalesce(btrim(p_logradouro), '')) > 180
    or char_length(coalesce(btrim(p_numero), '')) > 30
    or (p_latitude is null) <> (p_longitude is null)
    or (p_latitude is not null and p_latitude not between -90 and 90)
    or (p_longitude is not null and p_longitude not between -180 and 180) then
    raise exception using errcode = '22023', message = 'INVALID_ADDRESS';
  end if;
end;
$$;

create or replace function public.admin_atualizar_animal(
  p_animal_id uuid,
  p_atualizado_em_esperado timestamptz,
  p_nome text,
  p_especie text,
  p_genero text,
  p_docil boolean,
  p_raca text,
  p_idade_aproximada text,
  p_porte text,
  p_local_resgate text,
  p_cidade text,
  p_estado text,
  p_cep text,
  p_bairro text,
  p_logradouro text,
  p_numero text,
  p_complemento text,
  p_latitude double precision,
  p_longitude double precision,
  p_historia text,
  p_foto_storage_path text default null,
  p_foto_texto_alternativo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_animal public.animais;
  v_foto_anterior text;
begin
  perform public._cycle1_require_admin();
  if p_animal_id is null then raise exception using errcode = '22023', message = 'ID_REQUIRED'; end if;

  select * into v_animal from public.animais where id = p_animal_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;
  perform public._cycle1_assert_version(v_animal.atualizado_em, p_atualizado_em_esperado);
  perform public._cycle1_assert_text(p_nome, 2, 80);
  if char_length(coalesce(btrim(p_raca), '')) > 80
    or char_length(coalesce(btrim(p_idade_aproximada), '')) > 40
    or char_length(coalesce(btrim(p_local_resgate), '')) > 120 then
    raise exception using errcode = '22023', message = 'INVALID_TEXT';
  end if;
  perform public._cycle1_assert_text(p_historia, 10, 900);
  perform public._assert_animal_address(p_cep, p_estado, p_cidade, p_bairro, p_logradouro, p_numero, p_latitude, p_longitude);
  if p_especie not in ('CAO', 'GATO', 'OUTRO')
    or p_genero not in ('MACHO', 'FEMEA', 'NAO_INFORMADO')
    or p_porte not in ('PORTE_PEQUENO', 'PORTE_MEDIO', 'PORTE_GRANDE') then
    raise exception using errcode = '22023', message = 'INVALID_ENUM';
  end if;
  if p_complemento is not null and char_length(btrim(p_complemento)) > 120 then
    raise exception using errcode = '22023', message = 'INVALID_COMPLEMENT';
  end if;
  if p_foto_storage_path is not null and (nullif(btrim(p_foto_storage_path), '') is null or char_length(p_foto_storage_path) > 500) then
    raise exception using errcode = '22023', message = 'INVALID_PHOTO_PATH';
  end if;

  update public.animais
  set nome = btrim(p_nome), especie = p_especie::public.especie_animal,
      genero = p_genero::public.genero_animal, docil = p_docil, raca = coalesce(btrim(p_raca), ''),
      idade_aproximada = coalesce(btrim(p_idade_aproximada), ''), porte = p_porte::public.porte_animal,
      local_resgate = coalesce(btrim(p_local_resgate), ''), cidade = coalesce(btrim(p_cidade), ''),
      estado = nullif(upper(btrim(p_estado)), ''),
      cep = nullif(btrim(p_cep), ''), bairro = nullif(btrim(p_bairro), ''), logradouro = nullif(btrim(p_logradouro), ''),
      numero = nullif(btrim(p_numero), ''), complemento = nullif(btrim(p_complemento), ''),
      latitude = p_latitude, longitude = p_longitude, historia = btrim(p_historia)
  where id = p_animal_id
  returning * into v_animal;
  if not found then raise exception using errcode = 'P0002', message = 'NOT_FOUND'; end if;

  if p_foto_storage_path is not null then
    select storage_path into v_foto_anterior
    from public.animal_fotos where animal_id = p_animal_id and ordem = 0 for update;

    insert into public.animal_fotos (animal_id, storage_path, url_externa, texto_alternativo, ordem)
    values (p_animal_id, btrim(p_foto_storage_path), null, coalesce(btrim(p_foto_texto_alternativo), ''), 0)
    on conflict (animal_id, ordem) do update
      set storage_path = excluded.storage_path,
          url_externa = null,
          texto_alternativo = excluded.texto_alternativo;
  end if;

  return jsonb_build_object(
    'registro', to_jsonb(v_animal),
    'foto_anterior_storage_path', v_foto_anterior
  );
end;
$$;


commit;

-- ---------------------------------------------------------------------------
-- Migration: 20261028000100_revoke_anon_new_functions.sql
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Migration: 20261103000100_home_profile_and_animal_requirements.sql
-- ---------------------------------------------------------------------------
begin;

-- Perfil do lar do adotante ("Como é o seu lar") e requisitos do animal para o lar.
-- Estes objetos ja foram criados direto no banco de producao; a migration e idempotente
-- (if not exists / create or replace) para que bancos novos fiquem iguais a producao.

alter table public.usuarios add column if not exists lar jsonb;
alter table public.animais add column if not exists requisitos_lar jsonb;

create or replace function public.atualizar_meu_lar(p_lar jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  if p_lar is not null and jsonb_typeof(p_lar) <> 'object' then
    raise exception 'O lar deve ser um objeto JSON.' using errcode = '22023';
  end if;

  update public.usuarios set lar = p_lar where id = auth.uid();
end;
$function$;

create or replace function public.atualizar_requisitos_animal(p_animal_id uuid, p_requisitos jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  if not exists (select 1 from public.usuarios where id = auth.uid() and tipo = 'ADMIN') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_requisitos is not null and jsonb_typeof(p_requisitos) <> 'object' then
    raise exception 'Os requisitos devem ser um objeto JSON.' using errcode = '22023';
  end if;

  update public.animais
     set requisitos_lar = p_requisitos,
         compativel_criancas = coalesce(
           case p_requisitos ->> 'criancas' when 'SIM' then true when 'SUPERVISAO' then true when 'NAO' then false end,
           compativel_criancas),
         compativel_outros_animais = coalesce(
           case p_requisitos ->> 'outrosAnimais' when 'SIM' then true when 'SELETIVO' then true when 'NAO' then false end,
           compativel_outros_animais),
         compativel_apartamento = coalesce(
           case p_requisitos ->> 'apartamento' when 'SIM' then true when 'NAO' then false end,
           compativel_apartamento),
         compativel_quintal = coalesce(
           case p_requisitos ->> 'quintal' when 'NAO' then false when 'DESEJAVEL' then true when 'OBRIGATORIO' then true end,
           compativel_quintal)
   where id = p_animal_id;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$function$;

revoke execute on function public.atualizar_meu_lar(jsonb) from public, anon;
revoke execute on function public.atualizar_requisitos_animal(uuid, jsonb) from public, anon;
grant execute on function public.atualizar_meu_lar(jsonb) to authenticated;
grant execute on function public.atualizar_requisitos_animal(uuid, jsonb) to authenticated;

commit;
