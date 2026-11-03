# Guia de instalação

Este guia leva uma ONG do zero até um site funcionando no ar, com banco de dados próprio. Siga na ordem. Não é preciso saber programar; é preciso seguir os passos com atenção.

**Visão geral**

```text
Seu fork no GitHub ──(build)──> Vercel / Netlify  ──(navegador)──> Seu projeto Supabase
   (código)                     (publica o site)                     (banco, login, imagens)
```

Você vai: (1) copiar o projeto, (2) criar o banco no Supabase, (3) publicar o site, (4) ligar os dois e (5) criar o administrador.

---

## 1. Copiar o projeto

O código é entregue em uma pasta (ou repositório) do projeto. Os arquivos citados neste guia (`supabase/setup/full_schema.sql`, `supabase/seed.sql` e `supabase/templates/confirmation.html`) fazem parte dessa pasta e também seguem **anexos** a este PDF.

1. Entre no GitHub com a conta da ONG.
2. Se você tem acesso ao repositório do projeto, clique em **Fork** e confirme. Se recebeu a pasta como arquivo ZIP, crie um repositório novo na sua conta e envie os arquivos para ele (**Add file > Upload files**). Em ambos os casos você terá uma cópia sua, onde pode alterar textos e logo livremente.

## 2. Criar o projeto no Supabase

1. Crie uma conta em <https://supabase.com> e clique em **New project**.
2. Escolha um nome, uma **senha forte para o banco** (guarde-a em um gerenciador de senhas; você quase não vai usá-la) e a região mais próxima (ex.: *South America – São Paulo*).
3. Aguarde alguns minutos até o projeto ficar pronto.

### 2.1 Criar o banco completo

Escolha **uma** das opções.

**Opção A: SQL Editor (mais simples, sem instalar nada)**

1. No Supabase, abra **SQL Editor > New query**.
2. Abra o arquivo `supabase/setup/full_schema.sql` (anexo) do projeto, copie **todo** o conteúdo e cole no editor.
3. Clique em **Run**. Deve terminar com *Success*. Isso cria tabelas, regras de segurança (RLS), funções, gatilhos e o *bucket* de imagens.

> Rode **uma única vez**, em um projeto novo. Se der erro no meio, o mais seguro é criar outro projeto vazio e repetir, em vez de rodar de novo sobre um banco pela metade.

> **Deu erro?** Este arquivo foi montado a partir das migrations, mas ainda conta com poucos testes em instalações reais. Se o SQL falhar, [abra uma issue](https://github.com/pedrospenques/adota-ong/issues/new/choose) com a **mensagem de erro completa** e o nome da *migration* indicada no comentário mais próximo do erro. Isso ajuda muito o projeto.

**Opção B: Supabase CLI (recomendada se você pretende atualizar o sistema no futuro)**

```bash
npx supabase login
npx supabase link --project-ref <PROJECT_REF>   # o ref está na URL do painel
npx supabase db push --dry-run                  # simula
npx supabase db push                            # aplica as migrations em ordem
```

O `PROJECT_REF` é o trecho `abcdxyz` de `https://abcdxyz.supabase.co`. O CLI pedirá a senha do banco quando necessário.

### 2.2 Dados de demonstração (opcional)

O arquivo `supabase/seed.sql` (anexo) cria animais, campanhas e eventos **fictícios** para você ver o sistema preenchido. Se quiser, cole-o no SQL Editor e execute. **Não use em um site que já esteja em operação real** e apague os dados de exemplo pelo painel administrativo antes de divulgar.

### 2.3 Pegar a URL e a chave pública

No Supabase, abra **Project Settings > API** (ou o botão **Connect**) e anote:

- **Project URL**, algo como `https://abcdxyz.supabase.co`;
- **Publishable key** (`sb_publishable_...`) ou, em projetos mais antigos, a chave **anon**.

> ⚠️ Use **somente** a chave pública. A chave `service_role` / *secret* dá acesso total ao banco: nunca a coloque no site, no GitHub ou em variáveis visíveis ao navegador. O script de configuração recusa chaves secretas.

## 3. Publicar o site

O site é estático: não precisa de servidor. Escolha uma hospedagem. Em ambas, você informa duas variáveis de ambiente:

| Variável | Valor |
| --- | --- |
| `SUPABASE_URL` | a *Project URL* do passo 2.3 |
| `SUPABASE_ANON_KEY` | a chave pública do passo 2.3 |

Durante a publicação, o script `scripts/generate-config.mjs` grava esses valores no site. Assim nenhuma chave precisa ficar no código.

### Opção A: Vercel

1. Entre em <https://vercel.com> com o GitHub e clique em **Add New > Project**.
2. Importe o seu fork.
3. Em **Environment Variables**, adicione `SUPABASE_URL` e `SUPABASE_ANON_KEY`.
4. Deixe o restante como está (o `vercel.json` já define build e pasta de saída) e clique em **Deploy**.

### Opção B: Netlify

1. Entre em <https://netlify.com>, clique em **Add new site > Import an existing project** e escolha o seu fork.
2. O `netlify.toml` já define comando de build e pasta (`web`).
3. Em **Site configuration > Environment variables**, adicione `SUPABASE_URL` e `SUPABASE_ANON_KEY`.
4. Faça o deploy.

### Opção C: outra hospedagem estática (GitHub Pages, Cloudflare Pages, servidor próprio)

1. No seu computador: copie `.env.example` para `.env`, preencha e rode `npm run config`.
2. Publique o conteúdo da pasta `web/` em qualquer servidor de arquivos estáticos.
3. Atenção: nesses casos os cabeçalhos de segurança (CSP etc.) de `vercel.json`/`netlify.toml` **não** são aplicados automaticamente; replique-os se a hospedagem permitir.

Ao terminar, você terá um endereço como `https://sua-ong.vercel.app`. Anote-o.

## 4. Ligar o site ao Supabase Auth

Sem este passo o cadastro, a confirmação de e-mail e a recuperação de senha **não funcionam**.

1. No Supabase, abra **Authentication > URL Configuration**.
2. Em **Site URL**, informe o endereço do seu site (ex.: `https://sua-ong.vercel.app`).
3. Em **Redirect URLs**, adicione `https://sua-ong.vercel.app/**` (e, para testes locais, `http://localhost:8080/**`).
4. Em **Authentication > Providers > Email**, mantenha **Confirm email** ativado.
5. **E-mails de verdade:** o envio padrão do Supabase é limitado a poucas mensagens por hora e só entrega a membros da equipe do projeto. Para uso real, configure um SMTP em **Authentication > Emails > SMTP Settings** (ex.: Resend, Brevo, Amazon SES). Os textos em português estão em `supabase/templates/confirmation.html` (anexo); cole-os em **Authentication > Emails > Templates**.

## 5. Criar o primeiro administrador

1. Abra o seu site, vá em **Cadastro** e crie a conta de quem será administrador. Confirme o e-mail pelo link recebido.
2. No Supabase, abra **SQL Editor** e execute, trocando o e-mail:

   ```sql
   update public.usuarios
   set tipo = 'ADMIN'
   where email = 'admin@suaong.org';
   ```

3. Saia e entre novamente no site. O menu passa a mostrar o **Painel administrativo**.

A partir daí, o administrador promove outras pessoas pela aba **Usuários** do painel, sem mexer no banco. Veja o [manual de uso](MANUAL_DE_USO.md).

## 6. Conferir se está tudo certo

Em uma janela anônima do navegador:

- [ ] a página inicial carrega com estilos e imagens;
- [ ] o cadastro envia e-mail e só permite entrar depois de confirmá-lo;
- [ ] o login e a recuperação de senha funcionam;
- [ ] o administrador consegue cadastrar um animal **com foto**;
- [ ] o animal aparece no catálogo para quem não está logado;
- [ ] uma candidatura de adoção chega à aba *Adoções* do painel;
- [ ] o mapa carrega.

Se algo falhar, veja a seção de problemas abaixo e o Console do navegador (`F12`).

## 7. Personalizar

O nome ("ONG Exemplo"), os contatos, o estatuto e o WhatsApp são genéricos e **precisam ser trocados pelos da sua organização**. Veja o guia de [personalização](PERSONALIZACAO.md).

## 8. Atualizar o sistema no futuro

1. No GitHub, no seu fork, use **Sync fork** para trazer as novidades.
2. A hospedagem republica sozinha.
3. Se houver novas migrations em `supabase/migrations/`, aplique **apenas as novas**: com o CLI, `npx supabase db push`; ou cole o conteúdo de cada migration nova no SQL Editor, na ordem do nome do arquivo.
4. **Faça backup antes** (Supabase: *Database > Backups*, ou exporte pelo CLI).

Não edite migrations antigas; correções entram como novas migrations.

## Rodar tudo localmente (opcional)

```bash
cp .env.example .env     # preencha com um projeto Supabase de TESTE
npm run config
npm start                # http://localhost:8080
```

Para um banco local descartável (exige Docker): `npx supabase start` e depois `npx supabase db reset`, que aplica as migrations e o `seed.sql`. Use a URL e a chave que o comando `supabase status` mostrar.

## Problemas comuns

| Sintoma | Causa provável e solução |
| --- | --- |
| Deploy falha com "The specified Root Directory ... does not exist" | O *Root Directory* da Vercel aponta para uma pasta que não existe (ex.: `vanilla`). Em **Settings > General > Root Directory**, deixe o campo **vazio** (não use `web`; o `vercel.json` já define a pasta publicada) e faça **Redeploy**. |
| Deploy falha com `node scripts/generate-config.mjs exited with 1` | Faltam `SUPABASE_URL` e `SUPABASE_ANON_KEY` no ambiente **Production** (Settings > Environment Variables). Crie as duas, sem aspas nem espaços, e faça **Redeploy** sem cache. |
| O site está no ar, mas sem as funções novas | O último deploy de produção não é o commit mais recente da `main` (um build falhou e a Vercel manteve a versão antiga). Veja a aba **Deployments**. |
| Tela branca | Abriu o arquivo direto (`file://`) ou há erro de JavaScript. Use `npm start` e veja o Console (`F12`). |
| Aviso para configurar `SUPABASE_URL` | As variáveis não foram definidas antes do deploy. Defina-as e **refaça o deploy** (variáveis só valem em um novo build). |
| O build falha com "Defina SUPABASE_URL..." | Variável ausente, URL fora do formato `https://xxx.supabase.co` ou chave secreta usada por engano. |
| Link do e-mail de confirmação abre página de erro/localhost | *Site URL* e *Redirect URLs* do passo 4 não conferem com o endereço real. |
| Não chega e-mail | Limite do envio padrão; configure SMTP (passo 4.5) e olhe a pasta de spam. |
| Erro de permissão ao salvar | O usuário não é `ADMIN` (passo 5) ou saiu e não entrou de novo. |
| Imagem não envia | O *bucket* `imagens` não foi criado (SQL executado pela metade) ou o arquivo excede o limite/formato aceito. |
| Projeto "pausado" | Planos gratuitos do Supabase pausam por inatividade. Reative em *Restore project*. |
| `full_schema.sql` deu erro | Rodou em um banco que já tinha as migrations. Use um projeto novo e vazio. |
