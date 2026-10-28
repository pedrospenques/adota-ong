\set ON_ERROR_STOP on

begin;

create or replace function pg_temp.assert_true(p_condition boolean, p_label text)
returns void
language plpgsql
as $$
begin
  if coalesce(p_condition, false) is not true then
    raise exception 'assertion failed: %', p_label;
  end if;
end;
$$;

create or replace function pg_temp.expect_sqlstate(p_command text, p_expected text, p_label text)
returns void
language plpgsql
as $$
declare
  v_state text;
begin
  begin
    execute p_command;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    if v_state = p_expected then
      return;
    end if;
    raise exception 'assertion failed: %, expected SQLSTATE %, got %', p_label, p_expected, v_state;
  end;
  raise exception 'assertion failed: %, expected SQLSTATE %, command succeeded', p_label, p_expected;
end;
$$;

-- Deterministic auth fixtures. The auth trigger creates the corresponding public.usuarios rows.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'admin-cycle1@example.test', crypt('test-password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Admin Cycle 1"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'b0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'user-cycle1@example.test', crypt('test-password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"nome":"User Cycle 1"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'c0000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'partner-one-cycle1@example.test', crypt('test-password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Partner One"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'd0000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'partner-two-cycle1@example.test', crypt('test-password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"nome":"Partner Two"}', now(), now());

update public.usuarios set tipo = 'ADMIN' where id = 'a0000000-0000-4000-8000-000000000001';
update public.usuarios set tipo = 'PARCEIRO' where id in ('c0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000004');
update public.usuarios
set telefone = '(11) 99999-0000', whatsapp = '(11) 99999-0000', cidade = 'São Paulo',
    cep = '86870-000', estado = 'PR', bairro = 'Centro', logradouro = 'Rua A', numero = '1',
    latitude = -24.2481, longitude = -51.6754,
    atualizado_em = '2026-09-19 12:00:00+00'
where id in (
  'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002',
  'c0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000004'
);

insert into public.animais (
  id, nome, especie, idade_aproximada, genero, porte, raca, local_resgate, cidade, status,
  comportamentos, compativel_criancas, compativel_outros_animais, compativel_apartamento,
  compativel_quintal, vacinas, castrado, necessidades_especiais, doencas, tratamentos, historia,
  docil, cep, estado, bairro, logradouro, numero, complemento, latitude, longitude, atualizado_em
)
values (
  '10000000-0000-4000-8000-000000000001', 'Animal original', 'GATO', '2 anos', 'FEMEA',
  'PORTE_PEQUENO', 'SRD', 'Centro', 'São Paulo', 'DISPONIVEL', array['Calma'], true, false,
  true, false, array['V4'], false, 'Visão reduzida', 'Nenhuma', 'Acompanhamento',
  'História original suficientemente longa.', true, '86870-000', 'PR', 'Centro', 'Rua A', '1',
  null, -23.550100, -46.633300, '2026-09-19 12:00:00+00'
);

insert into public.campanhas (
  id, titulo, historia, diagnostico, valor_meta, chave_pix, nome_favorecido_pix, atualizado_em
)
values (
  '20000000-0000-4000-8000-000000000002', 'Campanha original', 'História original da campanha.',
  'Diagnóstico original', 1000, 'pix@example.test', 'ONG Teste', '2026-09-19 12:00:00+00'
);

insert into public.eventos (
  id, nome, data, horario, local, endereco, latitude, longitude, descricao, tipo,
  cep, estado, cidade, bairro, logradouro, numero, atualizado_em
)
values (
  '30000000-0000-4000-8000-000000000003', 'Evento original', '2026-10-10', '09:00', 'Praça',
  'Rua A, 1', -23.550100, -46.633300, 'Descrição original do evento.', 'BAZAR', '86870-000',
  'PR', 'São Paulo', 'Centro', 'Rua A', '1', '2026-09-19 12:00:00+00'
);

insert into public.parceiros (
  id, nome, tipo, contato, telefone, whatsapp, endereco, ativo, cep, estado, cidade, bairro,
  logradouro, numero, latitude, longitude, atualizado_em
)
values (
  '40000000-0000-4000-8000-000000000004', 'Parceiro original', 'CLINICA_VET', 'Ana',
  '(11) 3333-4444', '(11) 99999-8888', 'Rua A, 1', true, '86870-000', 'PR', 'São Paulo',
  'Centro', 'Rua A', '1', -23.550100, -46.633300, '2026-09-19 12:00:00+00'
);

insert into public.pontos_mapa (
  id, tipo, nome, endereco, cidade, latitude, longitude, contato, telefone, whatsapp, horarios,
  descricao, ativo, cep, estado, bairro, logradouro, numero, atualizado_em
)
values (
  '50000000-0000-4000-8000-000000000005', 'CLINICA', 'Ponto original', 'Rua A, 1', 'São Paulo',
  -23.550100, -46.633300, 'Ana', '(11) 3333-4444', '(11) 99999-8888', '24 horas',
  'Descrição original do ponto.', true, '86870-000', 'PR', 'Centro', 'Rua A', '1',
  '2026-09-19 12:00:00+00'
);

insert into public.anuncios_parceiros (
  id, usuario_id, titulo, descricao, categoria, telefone, ativo, atualizado_em
)
values (
  '60000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000003',
  'Anúncio original', 'Descrição original suficientemente longa.', 'Serviços', '(11) 99999-8888',
  true, '2026-09-19 12:00:00+00'
);

-- Structural security invariants.
select pg_temp.assert_true(
  not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  ),
  'all public application tables retain RLS'
);

select pg_temp.assert_true(
  not exists (
    select 1
    from information_schema.role_table_grants
    where grantee = 'authenticated'
      and table_schema = 'public'
      and table_name in ('animais', 'campanhas', 'eventos', 'parceiros', 'pontos_mapa', 'anuncios_parceiros')
      and privilege_type in ('UPDATE', 'DELETE')
  ),
  'direct protected update/delete grants are revoked'
);

select pg_temp.assert_true(
  not exists (
    select 1
    from information_schema.column_privileges
    where grantee = 'authenticated'
      and table_schema = 'public'
      and table_name = 'usuarios'
      and privilege_type = 'UPDATE'
  ),
  'direct profile column update grants are revoked'
);

select pg_temp.assert_true(
  not exists (
    select 1 from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public' and table_name = 'doacoes'
      and privilege_type = 'INSERT'
  ),
  'direct donation insert remains unavailable'
);

select pg_temp.assert_true(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('set_atualizado_em', 'handle_new_user', 'preparar_nova_adocao', 'registrar_nova_adocao', 'atualizar_contador_evento', 'validar_limite_anuncios_parceiro')
      and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))
  ),
  'trigger-only functions are not executable by browser roles'
);

select pg_temp.assert_true(
  not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'admin_atualizar_animal', 'admin_atualizar_campanha', 'admin_atualizar_evento',
        'admin_atualizar_parceiro', 'admin_atualizar_ponto_mapa', 'atualizar_meu_anuncio_parceiro',
        'atualizar_meu_perfil', 'admin_alterar_status_animal', 'admin_alterar_status_campanha',
        'admin_alterar_status_parceiro', 'admin_alterar_status_ponto_mapa',
        'alterar_status_meu_anuncio_parceiro', 'admin_excluir_animal', 'admin_excluir_campanha',
        'admin_excluir_evento', 'admin_excluir_parceiro', 'admin_excluir_ponto_mapa',
        'excluir_meu_anuncio_parceiro', 'registrar_doacao_pix', 'admin_definir_foto_animal'
      )
      and (
        not p.prosecdef
        or not ('search_path=public, pg_temp' = any(p.proconfig))
        or has_function_privilege('anon', p.oid, 'EXECUTE')
        or not has_function_privilege('authenticated', p.oid, 'EXECUTE')
      )
  ),
  'protected RPCs use SECURITY DEFINER, fixed search_path and authenticated-only execution'
);

-- Calls below use the exact browser RPC signatures. Failures are asserted by SQLSTATE, never message text.
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);

-- Unauthorized admin mutations.
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select pg_temp.expect_sqlstate($sql$
  select public.admin_atualizar_animal(
    '10000000-0000-4000-8000-000000000001', '2026-09-19 12:00:00+00', 'Animal novo',
    'GATO', 'FEMEA', true, 'SRD', '2 anos', 'PORTE_PEQUENO', 'Centro', 'São Paulo', 'PR',
    '86870-000', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, 'História válida do animal.'
  )
$sql$, '42501', 'non-admin cannot update animal');
select pg_temp.expect_sqlstate($sql$
  select public.admin_atualizar_campanha(
    '20000000-0000-4000-8000-000000000002', '2026-09-19 12:00:00+00', 'Campanha nova',
    'História válida da campanha.', 'Diagnóstico', 1000, 'pix@example.test', 'ONG Teste', null
  )
$sql$, '42501', 'non-admin cannot update campaign');
select pg_temp.expect_sqlstate($sql$
  select public.admin_atualizar_evento(
    '30000000-0000-4000-8000-000000000003', '2026-09-19 12:00:00+00', 'Evento novo',
    '2026-10-10', '09:00', 'Praça', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro',
    'Rua A', '1', null, -23.550100, -46.633300, 'Descrição válida do evento.', 'BAZAR'
  )
$sql$, '42501', 'non-admin cannot update event');
select pg_temp.expect_sqlstate($sql$
  select public.admin_atualizar_parceiro(
    '40000000-0000-4000-8000-000000000004', '2026-09-19 12:00:00+00', 'Parceiro novo',
    'CLINICA_VET', 'Ana', '(11) 3333-4444', '(11) 99999-8888', 'Rua A, 1', '86870-000',
    'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, null
  )
$sql$, '42501', 'non-admin cannot update partner');
select pg_temp.expect_sqlstate($sql$
  select public.admin_atualizar_ponto_mapa(
    '50000000-0000-4000-8000-000000000005', '2026-09-19 12:00:00+00', 'CLINICA',
    'Ponto novo', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null,
    -23.550100, -46.633300, 'Ana', '(11) 3333-4444', '(11) 99999-8888', '24 horas',
    'Descrição válida do ponto.'
  )
$sql$, '42501', 'non-admin cannot update map point');

-- Cross-owner partner advertisement mutation.
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000004', true);
select pg_temp.expect_sqlstate($sql$
  select public.atualizar_meu_anuncio_parceiro(
    '60000000-0000-4000-8000-000000000006', '2026-09-19 12:00:00+00', 'Anúncio novo',
    'Descrição nova suficientemente longa.', 'Serviços', '(11) 99999-8888', null
  )
$sql$, '42501', 'partner cannot update another partner advertisement');
select pg_temp.expect_sqlstate($sql$
  select public.excluir_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', '2026-09-19 12:00:00+00')
$sql$, '42501', 'partner cannot delete another partner advertisement');

-- Authorized admin: missing records, invalid data and stale versions.
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000001', true);
select pg_temp.expect_sqlstate($sql$
  select public.admin_atualizar_animal(
    'ffffffff-ffff-4fff-8fff-ffffffffffff', now(), 'Animal novo', 'GATO', 'FEMEA', true, 'SRD',
    '2 anos', 'PORTE_PEQUENO', 'Centro', 'São Paulo', 'PR', '86870-000', 'Centro', 'Rua A', '1',
    null, -23.550100, -46.633300, 'História válida do animal.'
  )
$sql$, 'P0002', 'missing animal update');
select pg_temp.expect_sqlstate($sql$
  select public.admin_atualizar_animal(
    '10000000-0000-4000-8000-000000000001', '2026-09-19 12:00:00+00', '', 'GATO', 'FEMEA',
    true, 'SRD', '2 anos', 'PORTE_PEQUENO', 'Centro', 'São Paulo', 'PR', '86870-000', 'Centro',
    'Rua A', '1', null, -23.550100, -46.633300, 'História válida do animal.'
  )
$sql$, '22023', 'invalid animal update');
select pg_temp.expect_sqlstate($sql$
  select public.admin_atualizar_animal(
    '10000000-0000-4000-8000-000000000001', '2000-01-01 00:00:00+00', 'Animal novo', 'GATO',
    'FEMEA', true, 'SRD', '2 anos', 'PORTE_PEQUENO', 'Centro', 'São Paulo', 'PR', '86870-000',
    'Centro', 'Rua A', '1', null, -23.550100, -46.633300, 'História válida do animal.'
  )
$sql$, '40001', 'stale animal update');

-- Every other update RPC receives the same missing/invalid/conflict contract.
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_campanha('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), 'Campanha', 'História válida.', 'Diagnóstico', 10, 'pix', 'ONG', null)$sql$, 'P0002', 'missing campaign update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_campanha('20000000-0000-4000-8000-000000000002', '2026-09-19 12:00:00+00', '', 'História válida.', 'Diagnóstico', 10, 'pix', 'ONG', null)$sql$, '22023', 'invalid campaign update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_campanha('20000000-0000-4000-8000-000000000002', '2000-01-01', 'Campanha', 'História válida.', 'Diagnóstico', 10, 'pix', 'ONG', null)$sql$, '40001', 'stale campaign update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_evento('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), 'Evento', '2026-10-10', '09:00', 'Praça', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, 'Descrição válida.', 'BAZAR')$sql$, 'P0002', 'missing event update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_evento('30000000-0000-4000-8000-000000000003', '2026-09-19 12:00:00+00', '', '2026-10-10', '09:00', 'Praça', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, 'Descrição válida.', 'BAZAR')$sql$, '22023', 'invalid event update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_evento('30000000-0000-4000-8000-000000000003', '2000-01-01', 'Evento', '2026-10-10', '09:00', 'Praça', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, 'Descrição válida.', 'BAZAR')$sql$, '40001', 'stale event update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_parceiro('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), 'Parceiro', 'CLINICA_VET', 'Ana', '(11) 3333-4444', '(11) 99999-8888', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, null)$sql$, 'P0002', 'missing partner update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_parceiro('40000000-0000-4000-8000-000000000004', '2026-09-19 12:00:00+00', '', 'CLINICA_VET', 'Ana', '(11) 3333-4444', '(11) 99999-8888', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, null)$sql$, '22023', 'invalid partner update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_parceiro('40000000-0000-4000-8000-000000000004', '2000-01-01', 'Parceiro', 'CLINICA_VET', 'Ana', '(11) 3333-4444', '(11) 99999-8888', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, null)$sql$, '40001', 'stale partner update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_ponto_mapa('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), 'CLINICA', 'Ponto', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, 'Ana', '(11) 3333-4444', '(11) 99999-8888', '24 horas', 'Descrição válida.')$sql$, 'P0002', 'missing map point update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_ponto_mapa('50000000-0000-4000-8000-000000000005', '2026-09-19 12:00:00+00', 'CLINICA', '', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, 'Ana', '(11) 3333-4444', '(11) 99999-8888', '24 horas', 'Descrição válida.')$sql$, '22023', 'invalid map point update');
select pg_temp.expect_sqlstate($sql$select public.admin_atualizar_ponto_mapa('50000000-0000-4000-8000-000000000005', '2000-01-01', 'CLINICA', 'Ponto', 'Rua A, 1', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300, 'Ana', '(11) 3333-4444', '(11) 99999-8888', '24 horas', 'Descrição válida.')$sql$, '40001', 'stale map point update');

-- Valid authorized updates, including preservation of hidden animal fields.
create temp table hidden_animal_snapshot as
select status, comportamentos, compativel_criancas, compativel_outros_animais,
       compativel_apartamento, compativel_quintal, vacinas, castrado,
       necessidades_especiais, doencas, tratamentos
from public.animais where id = '10000000-0000-4000-8000-000000000001';

select public.admin_atualizar_animal('10000000-0000-4000-8000-000000000001', '2026-09-19 12:00:00+00', 'Animal atualizado', 'GATO', 'FEMEA', true, 'SRD', '3 anos', 'PORTE_PEQUENO', 'Centro', 'São Paulo', 'PR', '86870-000', 'Centro', 'Rua B', '2', null, -23.550100, -46.633300, 'História atualizada do animal.');
select pg_temp.assert_true((select row(a.status, a.comportamentos, a.compativel_criancas, a.compativel_outros_animais, a.compativel_apartamento, a.compativel_quintal, a.vacinas, a.castrado, a.necessidades_especiais, a.doencas, a.tratamentos) = row(s.status, s.comportamentos, s.compativel_criancas, s.compativel_outros_animais, s.compativel_apartamento, s.compativel_quintal, s.vacinas, s.castrado, s.necessidades_especiais, s.doencas, s.tratamentos) from public.animais a cross join hidden_animal_snapshot s where a.id = '10000000-0000-4000-8000-000000000001'), 'animal hidden fields are preserved exactly');
select public.admin_atualizar_campanha('20000000-0000-4000-8000-000000000002', '2026-09-19 12:00:00+00', 'Campanha atualizada', 'História atualizada da campanha.', 'Diagnóstico atualizado', 1200, 'pix@example.test', 'ONG Teste', null);
select public.admin_atualizar_evento('30000000-0000-4000-8000-000000000003', '2026-09-19 12:00:00+00', 'Evento atualizado', '2026-10-11', '10:00', 'Praça', 'Rua B, 2', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua B', '2', null, -23.550100, -46.633300, 'Descrição atualizada do evento.', 'BAZAR');
select public.admin_atualizar_parceiro('40000000-0000-4000-8000-000000000004', '2026-09-19 12:00:00+00', 'Parceiro atualizado', 'CLINICA_VET', 'Ana', '(11) 3333-4444', '(11) 99999-8888', 'Rua B, 2', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua B', '2', null, -23.550100, -46.633300, null);
select public.admin_atualizar_ponto_mapa('50000000-0000-4000-8000-000000000005', '2026-09-19 12:00:00+00', 'CLINICA', 'Ponto atualizado', 'Rua B, 2', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua B', '2', null, -23.550100, -46.633300, 'Ana', '(11) 3333-4444', '(11) 99999-8888', '24 horas', 'Descrição atualizada do ponto.');

-- Initial photo contract and upload-first replacement behavior.
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select pg_temp.expect_sqlstate($sql$
  select public.admin_definir_foto_animal(
    '10000000-0000-4000-8000-000000000001',
    (select atualizado_em from public.animais where id = '10000000-0000-4000-8000-000000000001'),
    'animais/10000000-0000-4000-8000-000000000001/forbidden.webp', 'Animal'
  )
$sql$, '42501', 'non-admin cannot define animal photo');
select pg_temp.expect_sqlstate($sql$
  insert into public.animal_fotos (animal_id, storage_path, texto_alternativo, ordem)
  values ('10000000-0000-4000-8000-000000000001', 'animais/manual.webp', 'Manual', 0)
$sql$, '42501', 'direct animal photo insert is denied');

select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000001', true);
select pg_temp.expect_sqlstate($sql$select public.admin_definir_foto_animal('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), 'animais/missing/photo.webp', 'Animal')$sql$, 'P0002', 'missing animal photo parent');
select pg_temp.expect_sqlstate($sql$select public.admin_definir_foto_animal('10000000-0000-4000-8000-000000000001', (select atualizado_em from public.animais where id = '10000000-0000-4000-8000-000000000001'), '../invalid.webp', 'Animal')$sql$, '22023', 'invalid animal photo path');
select pg_temp.expect_sqlstate($sql$select public.admin_definir_foto_animal('10000000-0000-4000-8000-000000000001', '2000-01-01', 'animais/10000000-0000-4000-8000-000000000001/stale.webp', 'Animal')$sql$, '40001', 'stale animal photo definition');
select public.admin_definir_foto_animal(
  '10000000-0000-4000-8000-000000000001',
  (select atualizado_em from public.animais where id = '10000000-0000-4000-8000-000000000001'),
  'animais/10000000-0000-4000-8000-000000000001/initial.webp', 'Animal atualizado'
);
select pg_temp.expect_sqlstate($sql$
  select public.admin_atualizar_animal(
    '10000000-0000-4000-8000-000000000001', '2000-01-01', 'Animal atualizado', 'GATO',
    'FEMEA', true, 'SRD', '3 anos', 'PORTE_PEQUENO', 'Centro', 'São Paulo', 'PR', '86870-000',
    'Centro', 'Rua B', '2', null, -23.550100, -46.633300, 'História atualizada do animal.',
    'animais/10000000-0000-4000-8000-000000000001/orphan.webp', 'Animal atualizado'
  )
$sql$, '40001', 'failed database update keeps previous photo reference');
select pg_temp.assert_true(
  (select storage_path = 'animais/10000000-0000-4000-8000-000000000001/initial.webp'
   from public.animal_fotos where animal_id = '10000000-0000-4000-8000-000000000001' and ordem = 0),
  'stale animal update preserves current photo metadata'
);
select pg_temp.assert_true(
  (public.admin_atualizar_animal(
    '10000000-0000-4000-8000-000000000001',
    (select atualizado_em from public.animais where id = '10000000-0000-4000-8000-000000000001'),
    'Animal atualizado', 'GATO', 'FEMEA', true, 'SRD', '3 anos', 'PORTE_PEQUENO', 'Centro',
    'São Paulo', 'PR', '86870-000', 'Centro', 'Rua B', '2', null, -23.550100, -46.633300,
    'História atualizada do animal.',
    'animais/10000000-0000-4000-8000-000000000001/replacement.webp', 'Animal atualizado'
  )->>'foto_anterior_storage_path') = 'animais/10000000-0000-4000-8000-000000000001/initial.webp',
  'committed animal photo replacement returns the previous storage path'
);
select pg_temp.assert_true(
  (select storage_path = 'animais/10000000-0000-4000-8000-000000000001/replacement.webp'
   from public.animal_fotos where animal_id = '10000000-0000-4000-8000-000000000001' and ordem = 0),
  'committed animal update atomically points to the new photo'
);

-- Profile: authorized, unauthenticated, nonexistent actor, invalid and conflict.
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select pg_temp.expect_sqlstate($sql$update public.usuarios set nome = 'Atualização direta' where id = 'b0000000-0000-4000-8000-000000000002'$sql$, '42501', 'direct profile update is denied');
select pg_temp.expect_sqlstate($sql$select public.atualizar_meu_perfil('2000-01-01', 'User', '(11) 99999-0000', '(11) 99999-0000', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300)$sql$, '40001', 'stale profile update');
select pg_temp.expect_sqlstate($sql$select public.atualizar_meu_perfil((select atualizado_em from public.usuarios where id = 'b0000000-0000-4000-8000-000000000002'), '', '(11) 99999-0000', '(11) 99999-0000', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300)$sql$, '22023', 'invalid profile update');
select public.atualizar_meu_perfil((select atualizado_em from public.usuarios where id = 'b0000000-0000-4000-8000-000000000002'), 'User atualizado', '(11) 99999-0000', '(11) 99999-0000', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua B', '2', null, -23.550100, -46.633300);
select set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', true);
select pg_temp.expect_sqlstate($sql$select public.atualizar_meu_perfil(now(), 'Ghost', '(11) 99999-0000', '(11) 99999-0000', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300)$sql$, 'P0002', 'missing profile update');

-- Partner owner update matrix and success.
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select pg_temp.expect_sqlstate($sql$select public.atualizar_meu_anuncio_parceiro('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), 'Anúncio', 'Descrição válida do anúncio.', 'Serviços', '(11) 99999-8888', null)$sql$, 'P0002', 'missing advertisement update');
select pg_temp.expect_sqlstate($sql$select public.atualizar_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', '2026-09-19 12:00:00+00', '', 'Descrição válida do anúncio.', 'Serviços', '(11) 99999-8888', null)$sql$, '22023', 'invalid advertisement update');
select pg_temp.expect_sqlstate($sql$select public.atualizar_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', '2000-01-01', 'Anúncio', 'Descrição válida do anúncio.', 'Serviços', '(11) 99999-8888', null)$sql$, '40001', 'stale advertisement update');
select public.atualizar_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', '2026-09-19 12:00:00+00', 'Anúncio atualizado', 'Descrição atualizada suficientemente longa.', 'Serviços', '(11) 99999-8888', null);

-- Status RPCs: invalid, missing, conflict, permission and authorized success.
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_animal('10000000-0000-4000-8000-000000000001', (select atualizado_em from public.animais where id = '10000000-0000-4000-8000-000000000001'), 'EM_TRATAMENTO')$sql$, '42501', 'non-admin animal status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_campanha('20000000-0000-4000-8000-000000000002', (select atualizado_em from public.campanhas where id = '20000000-0000-4000-8000-000000000002'), 'PAUSADA')$sql$, '42501', 'non-admin campaign status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_parceiro('40000000-0000-4000-8000-000000000004', (select atualizado_em from public.parceiros where id = '40000000-0000-4000-8000-000000000004'), false)$sql$, '42501', 'non-admin partner status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_ponto_mapa('50000000-0000-4000-8000-000000000005', (select atualizado_em from public.pontos_mapa where id = '50000000-0000-4000-8000-000000000005'), false)$sql$, '42501', 'non-admin map point status');
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000004', true);
select pg_temp.expect_sqlstate($sql$select public.alterar_status_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', (select atualizado_em from public.anuncios_parceiros where id = '60000000-0000-4000-8000-000000000006'), false)$sql$, '42501', 'cross-owner advertisement status');

select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000001', true);
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_animal('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), 'EM_TRATAMENTO')$sql$, 'P0002', 'missing animal status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_campanha('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), 'PAUSADA')$sql$, 'P0002', 'missing campaign status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_parceiro('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), false)$sql$, 'P0002', 'missing partner status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_ponto_mapa('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), false)$sql$, 'P0002', 'missing map point status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_animal('10000000-0000-4000-8000-000000000001', (select atualizado_em from public.animais where id = '10000000-0000-4000-8000-000000000001'), 'INVALIDO')$sql$, '22023', 'invalid animal status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_campanha('20000000-0000-4000-8000-000000000002', (select atualizado_em from public.campanhas where id = '20000000-0000-4000-8000-000000000002'), 'INVALIDO')$sql$, '22023', 'invalid campaign status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_parceiro('40000000-0000-4000-8000-000000000004', null, false)$sql$, '22023', 'invalid partner status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_ponto_mapa('50000000-0000-4000-8000-000000000005', null, false)$sql$, '22023', 'invalid map point status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_animal('10000000-0000-4000-8000-000000000001', '2000-01-01', 'EM_TRATAMENTO')$sql$, '40001', 'stale animal status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_campanha('20000000-0000-4000-8000-000000000002', '2000-01-01', 'PAUSADA')$sql$, '40001', 'stale campaign status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_parceiro('40000000-0000-4000-8000-000000000004', '2000-01-01', false)$sql$, '40001', 'stale partner status');
select pg_temp.expect_sqlstate($sql$select public.admin_alterar_status_ponto_mapa('50000000-0000-4000-8000-000000000005', '2000-01-01', false)$sql$, '40001', 'stale map point status');
select public.admin_alterar_status_animal('10000000-0000-4000-8000-000000000001', (select atualizado_em from public.animais where id = '10000000-0000-4000-8000-000000000001'), 'EM_TRATAMENTO');
select public.admin_alterar_status_campanha('20000000-0000-4000-8000-000000000002', (select atualizado_em from public.campanhas where id = '20000000-0000-4000-8000-000000000002'), 'PAUSADA');
select public.admin_alterar_status_parceiro('40000000-0000-4000-8000-000000000004', (select atualizado_em from public.parceiros where id = '40000000-0000-4000-8000-000000000004'), false);
select public.admin_alterar_status_ponto_mapa('50000000-0000-4000-8000-000000000005', (select atualizado_em from public.pontos_mapa where id = '50000000-0000-4000-8000-000000000005'), false);
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select pg_temp.expect_sqlstate($sql$select public.alterar_status_meu_anuncio_parceiro('ffffffff-ffff-4fff-8fff-ffffffffffff', now(), false)$sql$, 'P0002', 'missing advertisement status');
select pg_temp.expect_sqlstate($sql$select public.alterar_status_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', null, false)$sql$, '22023', 'invalid advertisement status');
select pg_temp.expect_sqlstate($sql$select public.alterar_status_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', '2000-01-01', false)$sql$, '40001', 'stale advertisement status');
select public.alterar_status_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', (select atualizado_em from public.anuncios_parceiros where id = '60000000-0000-4000-8000-000000000006'), false);

-- Delete RPCs: permission, nonexistent, invalid version, conflict and successful row-count verification.
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_animal('10000000-0000-4000-8000-000000000001', (select atualizado_em from public.animais where id = '10000000-0000-4000-8000-000000000001'))$sql$, '42501', 'non-admin delete animal');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_campanha('20000000-0000-4000-8000-000000000002', (select atualizado_em from public.campanhas where id = '20000000-0000-4000-8000-000000000002'))$sql$, '42501', 'non-admin delete campaign');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_evento('30000000-0000-4000-8000-000000000003', (select atualizado_em from public.eventos where id = '30000000-0000-4000-8000-000000000003'))$sql$, '42501', 'non-admin delete event');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_parceiro('40000000-0000-4000-8000-000000000004', (select atualizado_em from public.parceiros where id = '40000000-0000-4000-8000-000000000004'))$sql$, '42501', 'non-admin delete partner');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_ponto_mapa('50000000-0000-4000-8000-000000000005', (select atualizado_em from public.pontos_mapa where id = '50000000-0000-4000-8000-000000000005'))$sql$, '42501', 'non-admin delete map point');

select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000001', true);
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_animal('ffffffff-ffff-4fff-8fff-ffffffffffff', now())$sql$, 'P0002', 'delete missing animal');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_campanha('ffffffff-ffff-4fff-8fff-ffffffffffff', now())$sql$, 'P0002', 'delete missing campaign');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_evento('ffffffff-ffff-4fff-8fff-ffffffffffff', now())$sql$, 'P0002', 'delete missing event');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_parceiro('ffffffff-ffff-4fff-8fff-ffffffffffff', now())$sql$, 'P0002', 'delete missing partner');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_ponto_mapa('ffffffff-ffff-4fff-8fff-ffffffffffff', now())$sql$, 'P0002', 'delete missing map point');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_animal('10000000-0000-4000-8000-000000000001', null)$sql$, '22023', 'delete animal invalid version');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_campanha('20000000-0000-4000-8000-000000000002', null)$sql$, '22023', 'delete campaign invalid version');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_evento('30000000-0000-4000-8000-000000000003', null)$sql$, '22023', 'delete event invalid version');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_parceiro('40000000-0000-4000-8000-000000000004', null)$sql$, '22023', 'delete partner invalid version');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_ponto_mapa('50000000-0000-4000-8000-000000000005', null)$sql$, '22023', 'delete map point invalid version');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_animal('10000000-0000-4000-8000-000000000001', '2000-01-01')$sql$, '40001', 'delete animal conflict');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_campanha('20000000-0000-4000-8000-000000000002', '2000-01-01')$sql$, '40001', 'delete campaign conflict');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_evento('30000000-0000-4000-8000-000000000003', '2000-01-01')$sql$, '40001', 'delete event conflict');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_parceiro('40000000-0000-4000-8000-000000000004', '2000-01-01')$sql$, '40001', 'delete partner conflict');
select pg_temp.expect_sqlstate($sql$select public.admin_excluir_ponto_mapa('50000000-0000-4000-8000-000000000005', '2000-01-01')$sql$, '40001', 'delete map point conflict');

select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select pg_temp.expect_sqlstate($sql$select public.excluir_meu_anuncio_parceiro('ffffffff-ffff-4fff-8fff-ffffffffffff', now())$sql$, 'P0002', 'delete missing advertisement');
select pg_temp.expect_sqlstate($sql$select public.excluir_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', null)$sql$, '22023', 'delete advertisement invalid version');
select pg_temp.expect_sqlstate($sql$select public.excluir_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', '2000-01-01')$sql$, '40001', 'delete advertisement conflict');

-- Donation registration: no caller-supplied owner, success/failure paths and direct insert denial.
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select pg_temp.expect_sqlstate($sql$select public.registrar_doacao_pix(-1, null, 'Doador', null, false, null)$sql$, '22023', 'invalid donation value');
select pg_temp.expect_sqlstate($sql$select public.registrar_doacao_pix(10, 'ffffffff-ffff-4fff-8fff-ffffffffffff', 'Doador', null, false, null)$sql$, 'P0002', 'missing donation campaign');
select pg_temp.expect_sqlstate($sql$insert into public.doacoes (usuario_id, nome_doador, valor) values ('a0000000-0000-4000-8000-000000000001', 'Forjado', 10)$sql$, '42501', 'direct donation insert and manual owner are denied');
select public.registrar_doacao_pix(25.90, '20000000-0000-4000-8000-000000000002', 'Doador real', 'doador@example.test', true, 'PIX-123');
select pg_temp.assert_true((select count(*) = 1 from public.doacoes where usuario_id = 'b0000000-0000-4000-8000-000000000002' and nome_doador = 'Doador real' and status = 'PENDENTE' and confirmada_por is null and confirmada_em is null), 'donation owner and internal fields are derived by database');
select pg_temp.assert_true((select count(*) = 0 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'registrar_doacao_pix' and pg_get_function_arguments(p.oid) ~* 'usuario_id|user_id'), 'donation RPC exposes no owner argument');

-- Event registrations: owner derives from auth.uid() and direct writes stay closed.
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select pg_temp.expect_sqlstate($sql$insert into public.evento_inscricoes (evento_id, usuario_id) values ('30000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001')$sql$, '42501', 'direct event registration with forged owner is denied');
select public.inscrever_me_em_evento('30000000-0000-4000-8000-000000000003');
select pg_temp.assert_true((select count(*) = 1 from public.evento_inscricoes where evento_id = '30000000-0000-4000-8000-000000000003' and usuario_id = 'b0000000-0000-4000-8000-000000000002'), 'event registration owner derives from auth uid');
select pg_temp.expect_sqlstate($sql$select public.inscrever_me_em_evento('30000000-0000-4000-8000-000000000003')$sql$, '23505', 'duplicate event registration is rejected');
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000004', true);
select pg_temp.expect_sqlstate($sql$select public.cancelar_minha_inscricao_evento('30000000-0000-4000-8000-000000000003')$sql$, 'P0002', 'one user cannot cancel another event registration');
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select pg_temp.assert_true(public.cancelar_minha_inscricao_evento('30000000-0000-4000-8000-000000000003') = '30000000-0000-4000-8000-000000000003', 'owner can cancel event registration');
select pg_temp.expect_sqlstate($sql$select public.cancelar_minha_inscricao_evento('30000000-0000-4000-8000-000000000003')$sql$, 'P0002', 'missing event registration is not reported as success');

reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
select pg_temp.expect_sqlstate($sql$select public.registrar_doacao_pix(10, null, 'Doador', null, false, null)$sql$, '42501', 'unauthenticated donation registration');
select pg_temp.expect_sqlstate($sql$select public.inscrever_me_em_evento('30000000-0000-4000-8000-000000000003')$sql$, '42501', 'unauthenticated event registration');
select pg_temp.expect_sqlstate($sql$select public.cancelar_minha_inscricao_evento('30000000-0000-4000-8000-000000000003')$sql$, '42501', 'unauthenticated event cancellation');
select pg_temp.expect_sqlstate($sql$select public.atualizar_meu_perfil(now(), 'Anon', '(11) 99999-0000', '(11) 99999-0000', '86870-000', 'PR', 'São Paulo', 'Centro', 'Rua A', '1', null, -23.550100, -46.633300)$sql$, '42501', 'unauthenticated profile update');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-000000000001', true);
select pg_temp.assert_true(public.admin_excluir_evento('30000000-0000-4000-8000-000000000003', (select atualizado_em from public.eventos where id = '30000000-0000-4000-8000-000000000003')) = '30000000-0000-4000-8000-000000000003', 'authorized event delete returns ID');
select pg_temp.assert_true(public.admin_excluir_ponto_mapa('50000000-0000-4000-8000-000000000005', (select atualizado_em from public.pontos_mapa where id = '50000000-0000-4000-8000-000000000005')) = '50000000-0000-4000-8000-000000000005', 'authorized map point delete returns ID');
select pg_temp.assert_true(public.admin_excluir_parceiro('40000000-0000-4000-8000-000000000004', (select atualizado_em from public.parceiros where id = '40000000-0000-4000-8000-000000000004')) = '40000000-0000-4000-8000-000000000004', 'authorized partner delete returns ID');
select pg_temp.assert_true(public.admin_excluir_campanha('20000000-0000-4000-8000-000000000002', (select atualizado_em from public.campanhas where id = '20000000-0000-4000-8000-000000000002')) = '20000000-0000-4000-8000-000000000002', 'authorized campaign delete returns ID');
select pg_temp.assert_true(public.admin_excluir_animal('10000000-0000-4000-8000-000000000001', (select atualizado_em from public.animais where id = '10000000-0000-4000-8000-000000000001')) = '10000000-0000-4000-8000-000000000001', 'authorized animal delete returns ID');
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-000000000003', true);
select pg_temp.assert_true(public.excluir_meu_anuncio_parceiro('60000000-0000-4000-8000-000000000006', (select atualizado_em from public.anuncios_parceiros where id = '60000000-0000-4000-8000-000000000006')) = '60000000-0000-4000-8000-000000000006', 'authorized advertisement delete returns ID');

reset role;
select pg_temp.assert_true(not exists (select 1 from public.eventos where id = '30000000-0000-4000-8000-000000000003'), 'event row actually deleted');
select pg_temp.assert_true(not exists (select 1 from public.pontos_mapa where id = '50000000-0000-4000-8000-000000000005'), 'map point row actually deleted');
select pg_temp.assert_true(not exists (select 1 from public.parceiros where id = '40000000-0000-4000-8000-000000000004'), 'partner row actually deleted');
select pg_temp.assert_true(not exists (select 1 from public.campanhas where id = '20000000-0000-4000-8000-000000000002'), 'campaign row actually deleted');
select pg_temp.assert_true(not exists (select 1 from public.animais where id = '10000000-0000-4000-8000-000000000001'), 'animal row actually deleted');
select pg_temp.assert_true(not exists (select 1 from public.anuncios_parceiros where id = '60000000-0000-4000-8000-000000000006'), 'advertisement row actually deleted');

-- anon nao executa RPCs; somente o mural de doacoes confirmadas e publico.
select pg_temp.assert_true(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname <> 'feed_doacoes_confirmadas'
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    and has_function_privilege('anon', p.oid, 'execute')
), 'anon cannot execute public functions other than the donation feed');
select pg_temp.assert_true(has_function_privilege('anon', 'public.feed_doacoes_confirmadas(integer)', 'execute'), 'anon can read the public donation feed');

\echo 'security checks: ok'
rollback;
