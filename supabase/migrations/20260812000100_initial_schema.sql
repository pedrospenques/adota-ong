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
