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

## Tutorial passo a passo (com telas)

Os exemplos abaixo mostram o sistema em funcionamento. Nos prints do painel administrativo, nomes, e-mails e telefones de pessoas foram **borrados** de propósito.

### 1. Conhecendo o sistema

A página inicial apresenta a ONG, os animais em destaque e atalhos para adotar e doar. O menu do topo leva a todas as áreas: **Início, Adotar, Vaquinhas, Parceiros, Eventos, Mapa e Estatuto**. No canto direito ficam **Entrar** e **Cadastrar**.

![Página inicial](docs/img/tutorial/01-home.png)

Qualquer pessoa pode navegar sem conta. Para adotar, doar ou se inscrever em eventos é preciso criar uma conta.

### 2. Criar conta e entrar

1. Clique em **Cadastrar**.
2. Preencha os dados pessoais e o endereço (o CEP preenche estado e cidade sozinho).
3. Se quiser, conte **como é o seu lar** (seção opcional; veja o item 4).
4. Escolha uma senha forte e clique em **Criar minha conta**.
5. Abra o e-mail recebido e clique em **Confirmar meu e-mail** (olhe também o spam). Sem a confirmação não é possível entrar.

![Tela de cadastro](docs/img/tutorial/09-cadastro.png)

Depois, entre pela tela de **Entrar**. Se esquecer a senha, use **Recuperar senha** e siga o link enviado por e-mail.

![Tela de login](docs/img/tutorial/08-login.png)

![Recuperar senha](docs/img/tutorial/10-recuperar-senha.png)

### 3. Encontrar um animal para adotar

Em **Adotar** estão todos os animais. Use a busca e os filtros (espécie, porte, gênero, cidade, situação, castrados, necessidades especiais) e, na área **Compatibilidade com o lar**, filtre por apartamento, quintal, telas nas janelas, crianças, outros animais, tempo sozinho, onde vive e energia.

![Catálogo de animais com filtros](docs/img/tutorial/02-animais.png)

Clique em **Ver história** para abrir o perfil completo, com fotos, história do resgate, saúde e compatibilidades.

![Perfil completo do animal](docs/img/tutorial/11-animal-detalhe.png)

### 4. Contar como é o seu lar (opcional)

Em **Minha conta**, o bloco **Como é o meu lar** guarda informações como tipo de moradia, quintal, telas nas janelas, moradores, crianças e outros animais. Clique em **Detalhar** (ou **Editar**) para preencher.

![Bloco "Como é o meu lar" em Minha conta](docs/img/tutorial/13-perfil-lar.png)

Com o lar preenchido, o filtro **Combina com o meu lar** passa a funcionar no catálogo e a página de cada animal mostra a comparação: o que é compatível e o que merece atenção. É um apoio à decisão; **a escolha final é sempre da ONG**, na entrevista.

![Catálogo logado, com o filtro "Combina com o meu lar"](docs/img/tutorial/14-animais-combina-lar.png)

### 5. Candidatar-se à adoção

1. Entre na sua conta e, no cartão do animal, clique em **Adotar** (ou **Quero adotar**).
2. Preencha a ficha: tipo de residência, experiência com pets, outros animais, horas que o animal ficará sozinho, espaço seguro e o motivo da adoção.
3. Marque as declarações obrigatórias e clique em **Enviar ficha de candidatura à ONG**.
4. Acompanhe o andamento em **Minha conta**. A equipe pode entrar em contato por WhatsApp.

![Ficha de adoção (os dados pessoais foram borrados)](docs/img/tutorial/15-adocao-form.png)

### 6. Doar por PIX

1. Abra **Vaquinhas** e escolha uma campanha (ou use a doação geral).

   ![Vaquinhas](docs/img/tutorial/03-campanhas.png)

2. Clique em **Contribuir com PIX**, escolha o valor (R$ 20, 50, 100, 200 ou outro) e pague com o **QR Code** ou com o **PIX copia e cola** no aplicativo do seu banco.

   ![Doação via PIX](docs/img/tutorial/12-doacao-pix.png)

3. Na aba **Informar comprovante**, registre o código do comprovante. A equipe confere o pagamento no extrato e só então a doação aparece na campanha e no mural de transparência.

### 7. Eventos, mapa, parceiros e estatuto

- **Eventos:** agenda de feiras e mutirões. Inscreva-se, cancele quando precisar e adicione ao seu calendário.

  ![Eventos](docs/img/tutorial/04-eventos.png)

- **Mapa:** abrigos, clínicas, pontos de coleta, petshops e parceiros. Filtre pelo tipo e clique em um marcador ou cartão para ver endereço e contato.

  ![Mapa de apoio](docs/img/tutorial/06-mapa.png)

- **Parceiros:** empresas que apoiam a causa.

  ![Parceiros](docs/img/tutorial/05-parceiros.png)

- **Estatuto:** documento da organização.

  ![Estatuto](docs/img/tutorial/07-estatuto.png)

### 8. Painel administrativo (equipe da ONG)

O menu **Painel administrativo** só aparece para contas **Administrador**. Para criar a primeira conta administradora, veja o [guia de instalação](docs/INSTALACAO.md#5-criar-o-primeiro-administrador). Depois, administradores promovem outras pessoas pela aba **Usuários**.

**Adoções.** Lista as candidaturas. Use **Aprovar** ou **Rejeitar** nas pendentes; uma aprovada pode ser cancelada. O número entre parênteses mostra quantas estão pendentes.

![Aba Adoções](docs/img/tutorial/20-admin-adocoes.png)

**Doações.** Compare o comprovante com o extrato bancário e **Aprove** ou **Rejeite**. Só as aprovadas somam na campanha.

![Aba Doações](docs/img/tutorial/21-admin-doacoes.png)

**Animais.** Cadastre, edite, mude o status (disponível, em tratamento, aguardando adoção, adotado, inativo) e envie fotos.

![Aba Animais](docs/img/tutorial/22-admin-animais.png)

Ao criar ou editar um animal, preencha também a **Compatibilidade com o lar do adotante**. O que ficar como "Não informado" simplesmente não entra na comparação.

![Novo animal](docs/img/tutorial/28-admin-novo-animal.png)

![Compatibilidade com o lar do adotante](docs/img/tutorial/29-admin-novo-animal-requisitos.png)

**Campanhas, Eventos, Parceiros e Mapa.** Cada aba tem um botão para criar (por exemplo, **Nova campanha**) e ícones para editar, pausar, concluir ou excluir.

![Aba Campanhas](docs/img/tutorial/23-admin-campanhas.png)

![Aba Eventos](docs/img/tutorial/24-admin-eventos.png)

![Aba Parceiros](docs/img/tutorial/25-admin-parceiros.png)

![Aba Mapa](docs/img/tutorial/26-admin-mapa.png)

**Usuários.** Veja as contas e altere o tipo de acesso (Adotante, Doador, Voluntário, Parceiro, Administrador) com o botão **Salvar**.

![Aba Usuários](docs/img/tutorial/27-admin-usuarios.png)

### 9. Dicas e solução de problemas

- **Não consigo entrar depois de cadastrar:** confirme o e-mail pelo link recebido.
- **O painel não aparece:** a conta precisa ser Administrador; saia e entre de novo depois de mudar o acesso.
- **A foto não sobe:** use JPG, PNG ou WebP de até **5 MB**. O sistema reduz a imagem automaticamente antes do envio; se mesmo assim ela ficar grande demais, escolha uma foto menor.
- **Cadastrei algo errado:** edite pela aba correspondente. Se outra pessoa alterou antes, o sistema avisa para recarregar e tentar de novo.
- **Boas práticas:** dê acesso de administrador a poucas pessoas, confirme doações só com o pagamento visto no extrato e trate os dados dos candidatos conforme a LGPD.

Mais detalhes: [Manual de uso](docs/MANUAL_DE_USO.md) (resumo para o dia a dia) e [Guia de instalação](docs/INSTALACAO.md).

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
