# Manual de uso (simplificado)

Este manual é para quem usa o sistema no dia a dia: o público e a equipe da ONG. Para instalar, veja o [guia de instalação](INSTALACAO.md).

## Como acessar

O sistema funciona direto no navegador, no computador ou no celular, sem instalar nada. A versão em funcionamento está em **https://ongvidaanimal.vercel.app/**. Para ver tudo (animais, campanhas, eventos, mapa) não é preciso conta; para adotar, doar ou se inscrever em eventos, crie uma conta e faça login. Se o endereço mudar (domínio próprio, por exemplo), use o que a ONG divulgar.

## Perfis de acesso

| Perfil | O que pode fazer |
| --- | --- |
| **Visitante** (sem login) | Ver animais, campanhas, eventos, parceiros, mapa e estatuto. |
| **Usuário** (Adotante, Doador, Voluntário) | Tudo do visitante, mais: candidatar-se à adoção, registrar doação, inscrever-se em eventos e editar o perfil. |
| **Parceiro** | Tudo do usuário, mais gerenciar o próprio anúncio na **Área do parceiro**. |
| **Admin** | Tudo, mais o **Painel administrativo**. |

## Para o público

### Criar conta e entrar

1. Clique em **Cadastro**, preencha os dados e envie.
2. Abra o e-mail recebido e clique em **Confirmar meu e-mail** (veja também a pasta de spam).
3. Volte ao site e faça **Login**. Esqueceu a senha? Use **Recuperar senha**.

### Contar como é o seu lar (opcional)

No cadastro ou em **Minha conta > Como é o seu lar**, informe tipo de moradia, quintal, telas nas janelas, moradores, crianças, outros animais e tempo em casa. Essas respostas só servem para comparar você com cada animal; a decisão final é sempre da ONG, na entrevista.

### Adotar um animal

1. Em **Animais**, use os filtros (espécie, porte, características, etc.) e abra o animal para ver fotos, história e compatibilidades. Com o lar preenchido, use o filtro **Combina com o meu lar** e veja, na página do animal, a comparação (compatível ou pontos de atenção).
2. Clique em **Quero adotar** e preencha o formulário. É preciso estar logado.
3. A equipe analisa a candidatura. Você acompanha o resultado no seu **Perfil** e pode ser contatado por WhatsApp.

### Doar via PIX

1. Em **Campanhas**, escolha uma campanha (ou use a doação geral) e clique em doar.
2. Escolha o valor, pague com o **QR Code** ou o **PIX copia e cola** no aplicativo do seu banco.
3. Registre a doação informando o código do comprovante. A equipe confere o pagamento e, depois de confirmada, ela aparece no mural de transparência.

### Eventos, mapa e parceiros

- **Eventos:** veja a agenda e inscreva-se ou cancele a inscrição; é possível baixar o evento para o calendário.
- **Mapa:** mostra abrigos, clínicas, pontos de coleta e parceiros; filtre por tipo e clique em um ponto para ver endereço e contato.
- **Parceiros:** lista de empresas apoiadoras.
- **Perfil:** altere seus dados e acompanhe suas candidaturas e doações.

## Para a equipe: Painel administrativo

Disponível no menu para contas **Admin**. As abas:

| Aba | Para que serve |
| --- | --- |
| **Adoções** | Lista as candidaturas. **Aprovar** ou **Rejeitar** as pendentes; uma aprovada pode ser **cancelada**. O número em parênteses indica as pendentes. |
| **Doações** | Compare o comprovante com o extrato bancário e use **Aprovar** ou **Rejeitar**. Só as aprovadas somam na campanha e aparecem no mural. |
| **Animais** | Cadastre, edite, mude o status (disponível, em tratamento, aguardando adoção, adotado, inativo) e envie fotos. Preencha também as características de compatibilidade (apartamento, quintal, crianças, outros animais, energia etc.); o que ficar em "Não informado" não entra na comparação com o lar do adotante. |
| **Campanhas** | Crie campanhas com meta, história, diagnóstico, chave PIX e favorecido; publique atualizações. |
| **Eventos** | Cadastre eventos (data não pode estar no passado), local e tipo. |
| **Parceiros** | Cadastre e edite empresas parceiras e seus anúncios. |
| **Mapa** | Adicione pontos com endereço e coordenadas (busque o endereço ou escolha no mapa). |
| **Usuários** | Veja contas e altere o tipo de acesso (Adotante, Doador, Voluntário, Parceiro, Admin). |

### Rotinas recomendadas

- **Diária:** conferir *Adoções* e *Doações* pendentes.
- **Ao receber um animal:** cadastrar com fotos nítidas e leves (use imagens comprimidas).
- **Depois de adoção concluída:** mudar o status do animal para não aparecer como disponível.
- **Mensal:** revisar eventos passados, campanhas encerradas e pontos do mapa desatualizados.

### Boas práticas

- Dê acesso **Admin** a poucas pessoas, de confiança, e use senhas fortes com autenticação em dois fatores na conta do Supabase.
- Dados de candidatos (telefone, endereço, CPF) são pessoais: use-os só para a adoção e respeite a LGPD.
- Confirme doações somente com o pagamento visto no extrato.
- Antes de operações grandes (importações, limpezas), faça backup no Supabase.

## Dúvidas frequentes

**Não consigo entrar logo após cadastrar.** É preciso confirmar o e-mail pelo link enviado.

**O menu do painel não aparece.** A conta precisa ser *Admin*. Peça a outro administrador ou veja o passo 5 do [guia de instalação](INSTALACAO.md). Depois, saia e entre novamente.

**Uma foto não sobe.** Só são aceitos JPG, PNG e WebP de até 5 MB. O sistema reduz a imagem automaticamente antes do envio; se ainda assim ficar grande demais, escolha uma foto menor.

**Cadastrei algo errado.** Edite o item pela aba correspondente; se outra pessoa o alterou antes, o sistema avisa para recarregar a lista e tentar de novo.
