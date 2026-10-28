# Arquitetura do sistema

Este documento apresenta a arquitetura em linguagem direta. Ele não substitui a leitura do código, mas indica onde procurar cada responsabilidade.

## Visão geral

```text
Navegador
   │
   ├── HTML, CSS e JavaScript da Vercel
   │
   ├── Supabase Auth ── identidade e sessão
   ├── Supabase API  ── tabelas, views e funções RPC
   ├── Supabase Storage ── imagens
   │
   └── Serviços públicos ── endereço, localização e mapas
```

Não existe um servidor de aplicação próprio entre o navegador e o Supabase. Por isso, regras de acesso não podem depender do JavaScript: elas precisam existir no banco.

## Frontend

O frontend é uma SPA feita com JavaScript puro.

### Entrada

`web/index.html` carrega os estilos, bibliotecas externas permitidas e `assets/js/main.js`.

### Estado e renderização

`main.js` mantém o estado atual da interface: tela ativa, sessão, perfil, filtros, formulários, diálogos, carregamentos, erros e caches.

A função principal de renderização transforma esse estado em HTML. Eventos são tratados por delegação, procurando atributos como `data-action` e `data-tab`.

### Camadas do JavaScript

| Camada | Responsabilidade |
| --- | --- |
| `main.js` | Coordena telas, estado e eventos |
| `auth.js` | Opera autenticação e sessão |
| `data/` | Acessa tabelas e RPCs |
| `domain/validation.js` | Valida entradas do usuário |
| `domain/contracts.js` | Monta payloads com formato controlado |
| `ui/` | Comportamentos visuais reutilizáveis |
| `utils/` | Funções pequenas e independentes |

Essa separação evita que regras de negócio, HTML e detalhes do banco fiquem misturados.

## Supabase

O Supabase fornece quatro partes importantes:

1. PostgreSQL para os dados;
2. Auth para contas e sessões;
3. API para consultas feitas pelo navegador;
4. Storage para imagens.

### Identidade e perfil

`auth.users` pertence ao Supabase Auth e guarda a identidade de acesso. `public.usuarios` guarda o perfil usado pela aplicação. Os registros são relacionados pelo identificador do usuário.

Apagar um perfil público não apaga automaticamente a conta de autenticação quando a operação parte da tabela pública. Desenvolvedores devem considerar as duas camadas em rotinas administrativas.

### Tabelas por domínio

- usuários e perfis;
- animais e fotos;
- campanhas, atualizações e doações;
- adoções, histórico e notas internas;
- parceiros, produtos e anúncios;
- eventos e inscrições;
- pontos do mapa.

As relações e regras exatas ficam nas migrations. Elas são a fonte oficial da estrutura do banco.

## Segurança

### Chave pública não é autorização

O frontend precisa de uma chave pública para chamar a API. Essa chave identifica o projeto, mas não concede privilégios administrativos por si só.

A proteção real vem de:

- grants do PostgreSQL;
- Row Level Security;
- `auth.uid()` para identificar o usuário;
- funções RPC com validação explícita;
- constraints, tipos e triggers.

### RLS

RLS decide quais linhas cada papel pode consultar ou alterar. Uma nova tabela pública não está pronta enquanto suas permissões não forem revisadas.

### Funções administrativas

Operações sensíveis usam funções PostgreSQL controladas. Elas verificam autorização, dados recebidos e versão esperada do registro antes de modificar o banco.

O campo de atualização é usado para detectar conflitos: se duas pessoas editarem o mesmo registro, uma atualização antiga não deve sobrescrever silenciosamente a mais recente.

## Fluxos principais

### Leitura pública

```text
Tela → módulo data → Supabase → RLS → dados permitidos → renderização
```

### Operação autenticada

```text
Formulário → validação → contrato → sessão → RLS/RPC → banco → atualização da tela
```

### Upload de imagem

```text
Arquivo → validação e compressão → Storage → caminho salvo na tabela → URL pública derivada
```

Se o banco rejeitar a mudança, o código deve evitar deixar arquivos órfãos. Se uma substituição for concluída, a imagem anterior pode ser removida depois da confirmação do banco.

## Integrações externas

O sistema usa serviços externos para:

- estados e municípios;
- consulta de CEP;
- busca e geocodificação de endereços;
- mapas;
- geração de QR Code e calendário.

Esses serviços podem ficar indisponíveis. A interface deve apresentar erro amigável e preservar os dados que o usuário já digitou.

## Deploy

A Vercel publica somente `web/`. A pasta `supabase/`, a documentação e os arquivos de desenvolvimento não fazem parte do site servido ao usuário.

Headers definidos em `vercel.json` limitam fontes de scripts, estilos, imagens e conexões. Ao adicionar uma integração externa, revise a Content Security Policy em vez de simplesmente removê-la.

## Onde implementar uma mudança

| Necessidade | Primeiro local a verificar |
| --- | --- |
| Alterar aparência | `web/assets/css/` |
| Alterar tela ou evento | `web/assets/js/main.js` |
| Alterar validação | `web/assets/js/domain/validation.js` |
| Alterar formato enviado ao banco | `web/assets/js/domain/contracts.js` |
| Alterar consulta | `web/assets/js/data/` |
| Alterar autenticação | `web/assets/js/auth.js` |
| Alterar permissões ou schema | nova migration em `supabase/migrations/` |
| Alterar deploy | `vercel.json`, `netlify.toml` e [INSTALACAO.md](INSTALACAO.md) |
