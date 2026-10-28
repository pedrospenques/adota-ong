# Guia do desenvolvedor

Este guia ajuda quem está começando no projeto. Leia primeiro esta página e consulte a [arquitetura](ARQUITETURA.md) quando quiser entender como as partes se conectam.

## 1. O que você precisa instalar

- Git;
- um editor, como Visual Studio Code;
- Node.js em versão LTS;
- Python 3 ou outro servidor HTTP estático;
- Docker Desktop apenas se for executar o Supabase localmente;
- Supabase CLI para trabalhar com o banco.

O site não precisa ser compilado. O Node.js é usado pelas ferramentas de desenvolvimento, e não para servir a aplicação em produção.

## 2. Preparar o projeto

Clone o repositório usando o endereço fornecido pela equipe:

```powershell
git clone <URL_DO_REPOSITORIO>
cd adota-ong
npm install
```

Nunca coloque senhas ou tokens no comando de clone, em arquivos versionados ou no histórico do terminal.

## 3. Executar o frontend

A forma mais simples é servir a pasta `web` com Python:

```powershell
cd web
python -m http.server 8080
```

Acesse `http://localhost:8080`.

Outra opção é usar um servidor estático pelo Node.js:

```powershell
cd web
npx.cmd serve . -l 8080
```

Se a página ficar totalmente branca:

1. abra as ferramentas do desenvolvedor com `F12`;
2. consulte a aba **Console**;
3. procure o primeiro erro em vermelho;
4. confirme que o projeto foi aberto por HTTP, e não por `file://`;
5. verifique a sintaxe do arquivo indicado no erro.

## 4. Conhecer as pastas

### `web/`

Contém tudo que é enviado ao navegador.

- `index.html`: ponto de entrada da aplicação;
- `assets/css/`: estilos divididos por responsabilidade;
- `assets/js/main.js`: estado da interface, renderização e eventos;
- `assets/js/auth.js`: sessão, login, cadastro e recuperação de senha;
- `assets/js/data/`: consultas e mutações separadas por recurso;
- `assets/js/domain/`: validações e montagem de contratos;
- `assets/js/ui/`: comportamentos reutilizáveis da interface;
- `assets/js/utils/`: formatação, URLs, imagens, localização e mensagens de erro.

### `supabase/`

Contém a definição versionada do backend.

- `migrations/`: mudanças incrementais do banco;
- `seed.sql`: dados de demonstração para ambiente local;
- `tests/`: verificações SQL de autorização e segurança;
- `scripts/reset_data.sql`: reset manual e destrutivo dos dados da aplicação;
- `config.toml`: configuração do Supabase local.

### Arquivos da raiz

- `README.md`: apresentação pública;
- `vercel.json`: pasta publicada e headers de segurança;
- `package.json`: comandos e dependências de desenvolvimento.

## 5. Como uma tela funciona

O fluxo mais comum é:

1. `main.js` identifica a tela ativa;
2. uma função de renderização cria o HTML;
3. um evento de clique ou envio de formulário é capturado;
4. os dados são validados em `domain/validation.js`;
5. um contrato transforma os dados para o formato esperado pelo banco;
6. um módulo de `data/` chama o Supabase;
7. o estado local é atualizado e a tela é renderizada novamente.

Ao investigar um problema, siga esse caminho na ordem inversa até encontrar onde o valor incorreto surgiu.

## 6. Fluxo recomendado de trabalho

Crie uma branch curta para cada alteração:

```powershell
git switch -c tipo/resumo-da-alteracao
```

Antes de editar:

```powershell
git status
git pull --ff-only
```

Durante o desenvolvimento:

- faça mudanças pequenas;
- teste o fluxo alterado no navegador;
- confira o Console e a aba Network;
- não misture correções sem relação no mesmo commit;
- não apague mudanças de outra pessoa.

Antes do commit:

```powershell
git diff --check
git diff
git status
```

Use mensagens que expliquem o resultado:

```powershell
git commit -m "fix: evita render repetido no diálogo"
```

## 7. Alterar o frontend

### Criar ou alterar uma consulta

Edite o módulo correspondente em `web/assets/js/data/`. Não espalhe chamadas ao Supabase diretamente pela interface.

### Criar ou alterar uma validação

Use `web/assets/js/domain/validation.js`. Mensagens destinadas ao usuário devem ser claras e não podem revelar detalhes internos do banco.

### Alterar uma tela

Localize a função de renderização e o evento correspondente em `main.js`. Lembre-se de que `render()` substitui grande parte do DOM; valores que precisam sobreviver devem estar no estado da aplicação.

### Alterar estilos

- `tokens.css`: cores, fontes, espaçamentos e variáveis;
- `base.css`: normalização e elementos HTML;
- `components.css`: botões, campos, cards e componentes reutilizáveis;
- `layout.css`: estrutura geral e responsividade;
- `views.css`: regras específicas das telas.

Evite estilos inline e valores repetidos quando já existir um token.

## 8. Alterar o banco

Nunca edite uma migration que já foi aplicada em outro ambiente. Crie uma nova migration com data e descrição:

```text
supabase/migrations/AAAAMMDDHHMMSS_descricao_curta.sql
```

Uma alteração segura normalmente precisa considerar:

- tabela ou coluna;
- constraints e índices;
- grants;
- RLS;
- funções ou triggers;
- compatibilidade com o frontend;
- rollback operacional ou plano de recuperação.

Veja o [manual do Supabase](../supabase/README.md) antes de aplicar mudanças remotas.

## 9. Regras de segurança

- Nunca use `service_role` no navegador.
- Nunca confie apenas em botões ocultos para controlar acesso.
- Toda autorização precisa existir no banco por RLS ou função protegida.
- Nunca mostre mensagens cruas do PostgreSQL ao usuário.
- Valide uploads por tipo, tamanho, pasta e proprietário.
- Use placeholders em documentação e exemplos.
- Remova dados pessoais de prints, logs e relatórios.

## 10. Problemas comuns

### O PowerShell bloqueia `npm` ou `npx`

Use os executáveis com extensão `.cmd`:

```powershell
npm.cmd install
npx.cmd supabase status
```

### As alterações não aparecem

Faça uma atualização forçada no navegador, confirme o arquivo editado e verifique se o servidor está apontando para a pasta `web` correta.

### O login redireciona para o endereço errado

Confira as URLs permitidas na configuração de autenticação do ambiente usado. Desenvolvimento e produção precisam estar cadastrados separadamente.

### Uma consulta funciona como administrador, mas não como usuário comum

Revise a policy de RLS, os grants e a identidade retornada por `auth.uid()`. Não desative a RLS para contornar o problema.

### Uma migration falhou

Leia o primeiro erro, confirme qual ambiente está vinculado e não repita comandos destrutivos sem entender o estado atual. Em produção, faça backup antes de continuar.
