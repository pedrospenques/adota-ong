begin;

insert into public.animais (
  id, nome, especie, idade_aproximada, genero, porte, raca,
  local_resgate, cidade, status, comportamentos,
  compativel_criancas, compativel_outros_animais,
  compativel_apartamento, compativel_quintal, vacinas, castrado,
  necessidades_especiais, tratamentos, historia, criado_em
) values
(
  '10000000-0000-0000-0000-000000000001', 'Thor', 'CAO', '2 anos',
  'MACHO', 'PORTE_MEDIO', 'Vira-Lata (SRD)', 'Centro',
  'São Paulo - SP', 'DISPONIVEL', array['Dócil','Sociável com cães','Brincalhão','Carinhoso'],
  true, true, true, true, array['V10','Raiva','Vermífugo'], true,
  null, null,
  'Thor foi encontrado abandonado próximo a um ponto de ônibus sob forte chuva. Após a reabilitação veterinária, tornou-se um cão alegre e apaixonado por passeios.',
  now() - interval '15 days'
),
(
  '10000000-0000-0000-0000-000000000002', 'Mel', 'GATO', '1 ano',
  'FEMEA', 'PORTE_PEQUENO', 'SRD, pelagem amarela', 'Vila Nova',
  'São Paulo - SP', 'DISPONIVEL', array['Afetuosa','Calma','Carinhosa'],
  true, true, true, false, array['V4 Felina','Raiva','Vermífugo'], true,
  null, null,
  'Mel foi resgatada ainda filhote de uma colônia de gatos. Gosta de colo, brinquedos e janelas ensolaradas protegidas por tela.',
  now() - interval '10 days'
),
(
  '10000000-0000-0000-0000-000000000003', 'Bob', 'CAO', '4 anos',
  'MACHO', 'PORTE_GRANDE', 'Golden Retriever Mix', 'Zona Rural',
  'São Paulo - SP', 'EM_TRATAMENTO', array['Dócil','Protetor','Calmo','Amável'],
  true, true, false, true, array['V10','Raiva'], true,
  'Necessita fisioterapia quinzenal devido a uma fratura antiga no quadril.',
  'Acompanhamento ortopédico em clínica parceira.',
  'Bob sofreu um atropelamento e passou por cirurgia. Recuperou o andar e busca uma família com espaço e disposição para manter seu acompanhamento.',
  now() - interval '30 days'
),
(
  '10000000-0000-0000-0000-000000000004', 'Nina', 'GATO', '6 meses',
  'FEMEA', 'PORTE_PEQUENO', 'SRD tricolor', 'Zona Leste',
  'São Paulo - SP', 'DISPONIVEL', array['Curiosa','Brincalhona','Energética'],
  true, true, true, false, array['V4 Felina','Vermífugo'], true,
  null, null,
  'Nina é uma gatinha tricolor cheia de energia. Adora brincar com varinhas de pena e investigar cada cantinho do ambiente.',
  now() - interval '5 days'
),
(
  '10000000-0000-0000-0000-000000000005', 'Pipoca', 'CAO', '3 anos',
  'MACHO', 'PORTE_PEQUENO', 'Poodle Mix', 'Distrito Industrial',
  'São Paulo - SP', 'DISPONIVEL', array['Silencioso','Educado','Calmo'],
  true, true, true, true, array['V10','Raiva'], true,
  null, null,
  'Pipoca é o parceiro ideal para quem busca tranquilidade. Gosta de sonecas, companhia e passeia bem na guia.',
  now() - interval '12 days'
),
(
  '10000000-0000-0000-0000-000000000006', 'Frida', 'CAO', '5 anos',
  'FEMEA', 'PORTE_GRANDE', 'Pitbull', 'Zona Sul',
  'São Paulo - SP', 'DISPONIVEL', array['Carinhosa','Acolhedora','Dócil'],
  true, false, false, true, array['V10','Raiva','Vermífugo'], true,
  null, null,
  'Frida é uma cadelinha dengosa, tranquila com pessoas e apaixonada por cafuné. Precisa ser o único animal da casa.',
  now() - interval '20 days'
)
on conflict (id) do nothing;

insert into public.animal_fotos (animal_id, url_externa, texto_alternativo, ordem) values
('10000000-0000-0000-0000-000000000001','https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=800&auto=format&fit=crop&q=80','Thor olhando para a câmera',0),
('10000000-0000-0000-0000-000000000001','https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?w=800&auto=format&fit=crop&q=80','Thor ao ar livre',1),
('10000000-0000-0000-0000-000000000002','https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800&auto=format&fit=crop&q=80','Mel em primeiro plano',0),
('10000000-0000-0000-0000-000000000003','https://images.unsplash.com/photo-1552053831-71594a27632d?w=800&auto=format&fit=crop&q=80','Bob ao ar livre',0),
('10000000-0000-0000-0000-000000000004','https://images.unsplash.com/photo-1533738363-b7f9aef128ce?w=800&auto=format&fit=crop&q=80','Nina olhando para a câmera',0),
('10000000-0000-0000-0000-000000000005','https://images.unsplash.com/photo-1517849845537-4d257902454a?w=800&auto=format&fit=crop&q=80','Pipoca em primeiro plano',0),
('10000000-0000-0000-0000-000000000006','https://images.unsplash.com/photo-1558788353-f76d92427f16?w=800&auto=format&fit=crop&q=80','Frida ao ar livre',0)
on conflict do nothing;

insert into public.campanhas (
  id, animal_id, titulo, historia, diagnostico, valor_meta,
  valor_arrecadado, chave_pix, nome_favorecido_pix, status,
  foto_url_externa, criado_em
) values
(
  '20000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000003',
  'Cirurgia ortopédica e fisioterapia do Bob',
  'A campanha cobre materiais cirúrgicos, medicamentos e sessões de fisioterapia.',
  'Fratura de pelve e reabilitação motora', 3500, 2450,
  'doacoes@example.org', 'ONG Exemplo', 'ATIVA',
  'https://images.unsplash.com/photo-1552053831-71594a27632d?w=800&auto=format&fit=crop&q=80',
  now() - interval '20 days'
),
(
  '20000000-0000-0000-0000-000000000002', null,
  'Tratamento dos gatinhos resgatados',
  'Doze gatos precisam de medicamento antifúngico, alimentação e acompanhamento.',
  'Tratamento antifúngico intensivo', 1800, 1320,
  'doacoes@example.org', 'ONG Exemplo', 'ATIVA',
  'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800&auto=format&fit=crop&q=80',
  now() - interval '10 days'
),
(
  '20000000-0000-0000-0000-000000000003', null,
  'Reforma do canil comunitário',
  'Precisamos substituir telhas e instalar estrados e caminhas para o inverno.',
  'Infraestrutura de acolhimento', 8000, 5600,
  'doacoes@example.org', 'ONG Exemplo', 'ATIVA',
  'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=800&auto=format&fit=crop&q=80',
  now() - interval '25 days'
)
on conflict (id) do nothing;

insert into public.campanha_atualizacoes (
  id, campanha_id, texto, autor_nome, criado_em
) values
('21000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Bob realizou o raio-X de controle e apresenta boa consolidação.','Equipe veterinária',now() - interval '3 days'),
('21000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','Os primeiros medicamentos e suplementos já foram comprados.','Equipe veterinária',now() - interval '2 days')
on conflict (id) do nothing;

insert into public.parceiros (
  id, nome, tipo, contato, telefone, whatsapp, endereco,
  logo_url_externa, link_externo
) values
('30000000-0000-0000-0000-000000000001','PetShop AuAu','PETSHOP','Atendimento AuAu','(11) 97777-6666','5511977776666','Rua dos Pinheiros, 450 - São Paulo/SP','https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=300&auto=format&fit=crop&q=80','https://petshopauau.com.br'),
('30000000-0000-0000-0000-000000000002','Clínica Veterinária VetAmigo','CLINICA_VET','Dr. Fernando Mello','(11) 3333-2222','5511933332222','Av. Rebouças, 1200 - São Paulo/SP','https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=300&auto=format&fit=crop&q=80',null)
on conflict (id) do nothing;

insert into public.parceiro_produtos (
  id, parceiro_id, nome, descricao, preco, acao, imagem_url_externa
) values
('31000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','Ração premium para cães — 15 kg','Doação entregue diretamente ao abrigo.',139.90,'DOAR','https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=400&auto=format&fit=crop&q=80'),
('31000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000001','Kit cama e guia','Parte da venda é revertida para a ONG.',89.90,'COMPRAR','https://images.unsplash.com/photo-1541599540903-216a46ca1dc0?w=400&auto=format&fit=crop&q=80'),
('31000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000002','Kit de vacinação e vermífugo','Apadrinhamento veterinário de um animal resgatado.',120.00,'DOAR','https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=400&auto=format&fit=crop&q=80')
on conflict (id) do nothing;

insert into public.eventos (
  id, nome, data, horario, local, endereco, latitude, longitude,
  descricao, tipo, imagem_url_externa
) values
('40000000-0000-0000-0000-000000000001','Feira de adoção',(current_date + 14),'10:00','Praça Central','Praça Central, s/n - São Paulo/SP',-23.549200,-46.632400,'Encontro com cães e gatos para adoção responsável.','FEIRA_ADOCAO','https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=800&auto=format&fit=crop&q=80'),
('40000000-0000-0000-0000-000000000002','Bazar beneficente',(current_date + 30),'11:00','Sede da ONG','Endereço a definir - São Paulo/SP',-23.550500,-46.633300,'Bazar com renda revertida para os animais.','BAZAR','https://images.unsplash.com/photo-1527525443983-6e60c75fff46?w=800&auto=format&fit=crop&q=80'),
('40000000-0000-0000-0000-000000000003','Mutirão de castração e microchipagem',(current_date + 45),'08:00','Centro Comunitário Zona Norte','Av. Ataliba Leonel, 2000 - São Paulo/SP',-23.546500,-46.637300,'Atendimento mediante cadastro prévio.','MUTIRAO_CASTRACAO','https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?w=800&auto=format&fit=crop&q=80')
on conflict (id) do nothing;

insert into public.pontos_mapa (
  id, tipo, nome, endereco, cidade, latitude, longitude,
  contato, telefone, whatsapp, horarios, descricao
) values
('50000000-0000-0000-0000-000000000001','ABRIGO','Abrigo Central','Endereço a definir - São Paulo/SP','São Paulo',-23.550500,-46.633300,'Recepção','(11) 98765-4321','5511987654321','Terça a domingo, 10h às 17h','Sede com alojamento, recreação e atendimento ao público.'),
('50000000-0000-0000-0000-000000000002','CLINICA','Clínica VetAmigo','Av. Rebouças, 1200 - São Paulo/SP','São Paulo',-23.552000,-46.634800,'Dr. Fernando','(11) 3333-2222','5511933332222','Atendimento 24 horas','Clínica parceira para atendimento de animais resgatados.'),
('50000000-0000-0000-0000-000000000003','PONTO_ENTREGA','Coleta de ração PetShop AuAu','Rua dos Pinheiros, 450 - São Paulo/SP','São Paulo',-23.546500,-46.637300,'Atendimento','(11) 97777-6666','5511977776666','Segunda a sábado, 8h às 20h','Recebe ração lacrada, medicamentos válidos e cobertores.'),
('50000000-0000-0000-0000-000000000004','EVENTO','Feira de adoção','Praça dos Três Poderes, s/n - São Paulo/SP','São Paulo',-23.549200,-46.632400,'Equipe de eventos','(11) 98765-4321','5511987654321','Consulte a agenda de eventos','Local da próxima feira pública de adoção.'),
('50000000-0000-0000-0000-000000000005','PETSHOP','Petshop Amigo Fiel','Rua XV de Novembro, 890 - São Paulo/SP','São Paulo',-23.549700,-46.630900,'Atendimento','(11) 96666-5555','5511966665555','Segunda a sábado, 8h às 19h','Parceiro oferece desconto em banho e tosa para adotantes da ONG.'),
('50000000-0000-0000-0000-000000000006','PARCEIRO','Farmácia Veterinária São Francisco','Av. Brasil, 300 - São Paulo/SP','São Paulo',-23.548300,-46.634200,'Atendimento','(11) 95555-4444','5511955554444','Segunda a sexta, 8h às 18h','Empresa parceira com desconto em medicamentos para animais resgatados.')
on conflict (id) do nothing;

commit;
