# Supabase para desenvolvedores

Esta pasta contém a definição versionada do backend da aplicação. As migrations são a fonte oficial do schema, das permissões e das regras executadas pelo banco.

## Estrutura

- `config.toml`: configuração do ambiente local;
- `migrations/`: alterações incrementais do banco;
- `seed.sql`: dados fictícios para desenvolvimento;
- `tests/security_checks.sql`: verificações transacionais de segurança;
- `scripts/reset_data.sql`: remoção manual de todos os dados de `public`.

## Conceitos essenciais

### Migration

É um arquivo SQL aplicado uma vez e registrado no histórico do ambiente. Depois que uma migration for compartilhada ou aplicada, não a edite. Crie outra migration para corrigir ou evoluir o banco.

### Seed

É um conjunto de dados fictícios para facilitar o desenvolvimento. Seeds não devem conter dados pessoais ou credenciais e não devem ser aplicados rotineiramente em produção.

### RLS

Row Level Security controla quais registros cada usuário pode acessar. Uma tela esconder um botão não impede uma requisição direta; a regra precisa existir no banco.

### RPC

É uma função PostgreSQL chamada pela API. O projeto usa RPCs em operações que exigem validação centralizada, autorização administrativa ou atualização atômica.

## Preparar o ambiente local

Instale Docker Desktop e autentique o Supabase CLI:

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref <PROJECT_REF>
```

Informe senhas somente quando o terminal solicitar. Não coloque senha, token ou chave secreta na linha de comando.

Inicie os serviços locais:

```powershell
npx.cmd supabase start
```

Para recriar o banco local com migrations e seed:

```powershell
npx.cmd supabase db reset
```

`db reset` é destrutivo para o banco local. Confirme o ambiente antes de executar qualquer comando de reset.

## Criar uma migration

Crie um nome curto que explique a mudança:

```powershell
npx.cmd supabase migration new descricao_da_mudanca
```

Edite o arquivo gerado e revise:

- tipos e valores padrão;
- `not null`, `check`, chaves e índices;
- relacionamentos e comportamento de exclusão;
- grants;
- RLS;
- funções, triggers e permissões de execução.

Teste a sequência completa em ambiente local:

```powershell
npx.cmd supabase db reset
```

## Aplicar migrations no projeto remoto

Confirme primeiro qual projeto está vinculado:

```powershell
npx.cmd supabase status
npx.cmd supabase migration list
```

Faça uma simulação antes da aplicação:

```powershell
npx.cmd supabase db push --dry-run
```

Somente depois da revisão e do backup:

```powershell
npx.cmd supabase db push
```

Não use `--include-seed` em produção sem uma decisão explícita da equipe.

## Verificações de segurança

O arquivo `tests/security_checks.sql` cria cenários temporários, verifica permissões e termina com `rollback`. Execute-o somente em um ambiente preparado para desenvolvimento:

```powershell
psql "<LOCAL_DATABASE_URL>" -v ON_ERROR_STOP=1 -f supabase/tests/security_checks.sql
```

Um erro deve interromper a execução. Nunca altere o `rollback` final para `commit`.

## Imagens

As migrations configuram o bucket e as policies necessárias. Administradores e parceiros possuem permissões diferentes, e os caminhos dos arquivos ajudam a identificar o domínio e o proprietário.

Ao alterar uploads, revise em conjunto:

- extensões aceitas;
- tamanho máximo;
- pasta permitida;
- papel do usuário;
- remoção de arquivo antigo;
- referência salva na tabela.

## Reset manual de dados

`scripts/reset_data.sql` remove todos os registros das tabelas da aplicação no schema `public`. Ele não apaga contas de `auth.users`, objetos do Storage, schema ou migrations.

Esse arquivo é destrutivo e não é uma migration. Faça backup e execute manualmente apenas quando o objetivo for realmente zerar o ambiente.

## Segredos

Nunca versione:

- senha do banco;
- token do Supabase CLI;
- chave `service_role` ou secret key;
- credenciais SMTP ou OAuth;
- dumps com dados reais;
- valores copiados do painel administrativo.

O frontend pode usar somente a chave pública destinada ao navegador. Ela nunca substitui RLS, grants e validações no banco.
