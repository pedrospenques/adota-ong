# Requisitos mínimos

## Para uma ONG que só quer usar o sistema

Você **não precisa** de servidor próprio, programação nem cartão de crédito para começar.

| Item | Requisito | Custo |
| --- | --- | --- |
| Conta no [Supabase](https://supabase.com) | Banco de dados, login de usuários e armazenamento de imagens | Plano gratuito (*Free*) atende uma ONG pequena |
| Conta em hospedagem de sites estáticos | [Vercel](https://vercel.com) ou [Netlify](https://netlify.com) (ou equivalente) | Plano gratuito |
| Conta no [GitHub](https://github.com) | Para fazer o *fork* do projeto e ligar à hospedagem | Gratuito |
| E-mail | Para criar as contas e receber mensagens de confirmação | — |
| Navegador atualizado | Chrome, Edge, Firefox ou Safari dos últimos 2 anos | — |
| Domínio próprio | **Opcional.** Sem ele, o site usa um endereço como `sua-ong.vercel.app` | Opcional (pago) |
| Servidor SMTP próprio | **Recomendado em produção** (ex.: Resend, Brevo) para e-mails confiáveis | Há planos gratuitos |

### Limites do plano gratuito (verifique os valores atuais nos sites dos serviços)

- O Supabase gratuito **pausa** projetos sem atividade por um período; basta reativar no painel. Planos pagos não pausam.
- O envio de e-mails padrão do Supabase tem limite muito baixo e serve só para testes. Para uso real, configure SMTP próprio.
- Há limites de armazenamento de imagens, tráfego e usuários ativos por mês. Comprima as fotos antes de enviar.

## Para quem só visita o site (público)

Basta um celular ou computador com internet e um navegador atual, com JavaScript ativado. Não é preciso instalar nada. A permissão de localização do navegador é opcional (só ajuda a marcar um ponto no mapa).

## Para quem vai instalar e manter

| Ferramenta | Versão | Quando é necessária |
| --- | --- | --- |
| Git | qualquer recente | Clonar/fazer fork |
| Node.js | 22 ou superior (LTS) | Rodar `npm run config`, `npm start`, `npm run schema` e na build da Vercel/Netlify |
| Supabase CLI | recente | **Opcional**: aplicar migrations por linha de comando em vez do SQL Editor |
| Docker Desktop | recente | **Opcional**: apenas para rodar o Supabase local (`supabase start`) |
| Chromium do Playwright | `npx playwright install chromium` | **Opcional**: apenas para `npm run pdf` e para o teste de renderização |

O site em si **não é compilado**: a única etapa de build é um script que grava a URL e a chave pública do Supabase em `config.js`.

## Hardware

Não há exigência de hardware para a ONG: tudo roda na nuvem. Para desenvolver localmente, qualquer computador capaz de abrir um editor de texto e um navegador serve; o Docker (opcional) pede cerca de 4 GB de RAM livres.

## Compatibilidade do banco

- PostgreSQL 15 ou 17 (o que o Supabase hospedado usa). A configuração local usa a versão 17.
- O arquivo `full_schema.sql` assume um projeto Supabase **novo**, com os schemas padrão `auth` e `storage`.

## Serviços externos usados pelo site

O navegador do visitante acessa diretamente (e a política de segurança do site já os permite):

- `*.supabase.co`: dados e login;
- `esm.sh`, `unpkg.com`: bibliotecas JavaScript (Supabase JS e Leaflet);
- `fonts.googleapis.com`, `fonts.gstatic.com`: fontes;
- OpenStreetMap/Nominatim: mapa e busca de endereços;
- ViaCEP e IBGE: preenchimento de endereço por CEP e lista de cidades.

Se a sua hospedagem usar uma política de segurança própria, mantenha esses domínios liberados.
