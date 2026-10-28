# Como contribuir

Obrigado por ajudar! Qualquer pessoa pode propor melhorias.

1. Faça um **fork** e crie uma branch descritiva (`feat/filtro-de-eventos`, `fix/upload-de-imagem`).
2. Rode localmente seguindo o [guia do desenvolvedor](docs/GUIA_DESENVOLVEDOR.md). Use **um projeto Supabase de teste**, nunca dados reais.
3. Rode `npm test` antes de abrir o *pull request*.
4. **Banco de dados:** nunca edite uma migration já existente. Crie uma nova em `supabase/migrations/` e rode `npm run schema` para atualizar `supabase/setup/full_schema.sql`. Inclua RLS e `grant`/`revoke` explícitos.
5. **Documentação:** se alterou `README.md` ou `docs/`, rode `npm run pdf` para atualizar `docs/pdf/`.
6. Descreva no PR o que mudou e como testar.

## O que nunca deve entrar no Git

Chaves `service_role`/*secret*, senhas, `.env`, `.mcp.json`, dumps ou dados pessoais reais, URLs/IDs de uma instalação específica. A chave pública do Supabase também não deve ser commitada: ela entra pelas variáveis de ambiente (veja o [guia de instalação](docs/INSTALACAO.md)).

## Padrões

- JavaScript puro com ES Modules, sem etapa de compilação;
- textos da interface em português do Brasil;
- toda regra de segurança deve existir no banco, não só na tela.
