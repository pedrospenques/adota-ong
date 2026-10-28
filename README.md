# adota-ong: plataforma para ONGs de proteção animal

[![CI](https://github.com/pedrospenques/adota-ong/actions/workflows/ci.yml/badge.svg)](https://github.com/pedrospenques/adota-ong/actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)
![Node 22+](https://img.shields.io/badge/node-%E2%89%A522-339933)
![Supabase](https://img.shields.io/badge/backend-Supabase-3ecf8e)
![Sem build](https://img.shields.io/badge/frontend-JS%20puro-f7df1e)

Sistema web **gratuito e de código aberto** para organizações de proteção animal divulgarem animais para adoção, receberem candidaturas, arrecadarem doações por PIX, organizarem eventos e mostrarem parceiros e pontos de apoio em um mapa.

Cada organização instala a **sua própria cópia**, com o **seu próprio banco de dados** e o **seu próprio endereço**. Nenhum dado é compartilhado entre instalações e não existe servidor central: você só precisa de contas gratuitas no [Supabase](https://supabase.com) (banco, login e imagens) e em uma hospedagem de sites estáticos, como [Vercel](https://vercel.com) ou [Netlify](https://netlify.com).

## O que o sistema oferece

| Para o público | Para a equipe (administradores) |
| --- | --- |
| Catálogo de animais com filtros e detalhes | Cadastro e edição de animais, com fotos |
| Candidatura para adoção responsável | Análise e acompanhamento das adoções |
| Campanhas de arrecadação com doação via PIX (QR Code e copia e cola) | Criação de campanhas e conferência de doações |
| Agenda de eventos e inscrições | Eventos, parceiros, anúncios e pontos do mapa |
| Mapa de pontos de apoio e lista de parceiros | Gestão dos tipos de acesso dos usuários |
| Cadastro, login e perfil | Painel administrativo único |

## Comece por aqui

| Quero... | Leia |
| --- | --- |
| Saber o que preciso para rodar | [Requisitos mínimos](docs/REQUISITOS.md) |
| Instalar e publicar o meu site, passo a passo | [Guia de instalação](docs/INSTALACAO.md) |
| Aprender a usar o sistema depois de instalado | [Manual de uso](docs/MANUAL_DE_USO.md) |
| Colocar o nome, logo e dados da minha ONG | [Personalização](docs/PERSONALIZACAO.md) |
| Baixar a documentação em PDF | [`docs/pdf/`](docs/pdf) (gerado com `npm run pdf`) |
| Entender o código ou contribuir | [Guia do desenvolvedor](docs/GUIA_DESENVOLVEDOR.md) e [Arquitetura](docs/ARQUITETURA.md) |

## Instalação em resumo

São quatro etapas, todas explicadas com detalhes no [guia de instalação](docs/INSTALACAO.md):

1. **Criar um projeto no Supabase** (gratuito).
2. **Criar o banco completo**: abra o *SQL Editor* do Supabase, cole o conteúdo de [`supabase/setup/full_schema.sql`](supabase/setup/full_schema.sql) e clique em *Run*. Esse arquivo reúne todas as migrations e cria tabelas, regras de segurança, funções e o armazenamento de imagens de uma só vez. (Quem prefere o CLI pode usar `supabase db push`.)
3. **Publicar o site** na Vercel ou na Netlify, informando duas variáveis: `SUPABASE_URL` e `SUPABASE_ANON_KEY`.
4. **Criar o primeiro administrador** e informar o endereço do site no Supabase Auth.

Tempo estimado: de 20 a 40 minutos, sem precisar programar.

## Testar no seu computador

Precisa de [Node.js](https://nodejs.org) 22 ou superior (LTS).

```bash
git clone <URL-DO-SEU-FORK-OU-DESTE-REPOSITORIO>
cd adota-ong
cp .env.example .env      # preencha SUPABASE_URL e SUPABASE_ANON_KEY
npm run config            # gera web/assets/js/config.js a partir do .env
npm start                 # abre em http://localhost:8080
```

No Windows (PowerShell), troque `cp` por `Copy-Item`. Não abra o `index.html` com duplo clique: o site precisa ser servido por HTTP.

> `npm run config` altera `web/assets/js/config.js`. **Não faça commit desse arquivo** com os seus valores se for enviar alterações ao projeto original.

## Tecnologias

- Frontend: HTML, CSS e JavaScript puro (ES Modules), **sem etapa de compilação**;
- Backend: Supabase (PostgreSQL, Auth e Storage). As permissões são aplicadas no banco com Row Level Security e funções PostgreSQL;
- Hospedagem: qualquer serviço de sites estáticos (há configuração pronta para Vercel e Netlify);
- Mapas: Leaflet e OpenStreetMap; endereços: ViaCEP, IBGE e Nominatim.

## Estrutura do repositório

```text
.
├── web/                  # Site (é a pasta publicada)
│   └── assets/js/config.js   # Marcadores do Supabase (preenchido no build)
├── supabase/
│   ├── migrations/           # Histórico oficial do banco
│   ├── setup/full_schema.sql # Banco completo em um único arquivo (gerado)
│   ├── seed.sql              # Dados fictícios opcionais, para demonstração
│   ├── tests/                # Verificações de segurança do banco
│   └── config.toml           # Configuração do Supabase local/CLI
├── scripts/                  # generate-config, build-full-schema, serve
├── docs/                     # Documentação (e docs/pdf com as versões em PDF)
├── vercel.json / netlify.toml# Publicação e cabeçalhos de segurança
└── .env.example              # Modelo das variáveis de ambiente
```

## Privacidade e segurança

Este repositório **não contém** dados de nenhuma instalação: nem usuários, nem chaves, nem endereços de produção. Tudo que é específico da sua organização fica no **seu** projeto Supabase e nas variáveis da **sua** hospedagem.

- A chave pública (*publishable/anon*) pode ficar no navegador; a proteção dos dados vem das regras do banco.
- **Nunca** use a chave `service_role`/*secret* no site, nem a envie ao Git.
- Não versione `.env`, dumps, backups nem exportações com dados reais (o `.gitignore` já cobre `.env`).
- Ative confirmação de e-mail e autenticação em dois fatores nas contas administrativas.
- Para reportar uma vulnerabilidade, siga a [política de segurança](SECURITY.md).

## Contribuindo

Contribuições são bem-vindas. Leia o [CONTRIBUTING](CONTRIBUTING.md) e o [guia do desenvolvedor](docs/GUIA_DESENVOLVEDOR.md), crie um *fork*, trabalhe em uma branch e abra um *pull request*. Alterações no banco devem ser **novas migrations** (nunca edite uma já publicada); depois rode `npm run schema` para atualizar o `full_schema.sql`.

## Licença

Distribuído sob a licença [MIT](LICENSE): uso, cópia e modificação livres, inclusive por organizações, sem custo.
