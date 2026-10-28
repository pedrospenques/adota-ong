# Política de segurança

## Reportar uma vulnerabilidade

**Não abra uma issue pública** com detalhes de falhas. Use a aba **Security > Report a vulnerability** deste repositório no GitHub (relato privado). Descreva o problema, como reproduzir e o impacto.

## Escopo

O repositório é um modelo que cada organização instala com o seu próprio Supabase. A segurança dos dados depende de RLS, grants e funções definidas nas migrations, e também da configuração de cada instalação (confirmação de e-mail, SMTP, acesso de administradores, backups).

## Se você expôs uma chave

1. Gere uma nova no painel do serviço e **revogue** a antiga;
2. se foi a `service_role`/*secret* do Supabase, rotacione-a em *Project Settings > API*;
3. lembre que remover o arquivo do Git não apaga o histórico.
