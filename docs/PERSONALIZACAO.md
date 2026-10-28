# Personalização para a sua ONG

O projeto nasceu para uma organização específica. Antes de divulgar o seu site, troque os itens abaixo pelos dados da **sua** ONG. Todos ficam na pasta `web/` e podem ser editados direto no GitHub (ícone de lápis), o que dispara uma nova publicação.

| O que trocar | Onde |
| --- | --- |
| Nome da ONG, título e descrição da página | `web/index.html` (`<title>` e `<meta name="description">`) |
| Textos de cabeçalho, rodapé, home e chamadas (nome, endereço, e-mail de contato) | `web/assets/js/main.js` (busque por "ONG Exemplo" e por `example.org`) |
| **Número de WhatsApp da ONG** | `web/assets/js/utils/whatsapp.js` (`WHATSAPP_ONG_PADRAO`, só dígitos com DDD) |
| Chave PIX e favorecido padrão para doação geral | `web/assets/js/main.js` (busque por `chavePix` e `nomeFavorecido`); as campanhas têm chave própria, cadastrada no painel |
| Estatuto e textos institucionais | `web/assets/js/data/statute.js` |
| Logo e ícone | `web/assets/img/favicon.svg` e `Cachorro.png` (coloque a sua logo nessa pasta e ajuste as referências) |
| Cores e tipografia | `web/assets/css/tokens.css` e `theme.css` |
| Cidade/região inicial do mapa | `web/assets/js/main.js` (busque por `MAPA_CENTRO_PADRAO` e `MAPA_ZOOM_PADRAO`) |
| Nome nos e-mails de confirmação | `supabase/templates/confirmation.html` e `supabase/config.toml` |

Dica: no repositório, use a busca (`Ctrl+Shift+F` no VS Code) pelo nome da ONG de exemplo ("ONG Exemplo") e pelo nome da cidade para achar todas as ocorrências.

## Dados que ficam no banco (não no código)

Animais, campanhas (inclusive a chave PIX de cada uma), eventos, parceiros e pontos do mapa são cadastrados pelo painel administrativo. Nada disso é versionado no Git.

## O que NÃO versionar no seu fork

- `.env` (já ignorado);
- `web/assets/js/config.js` com valores reais, se você o preencher manualmente;
- backups e exportações do banco;
- chaves `service_role`/*secret* e senhas.
