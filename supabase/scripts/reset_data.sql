-- ATENCAO: operacao destrutiva e irreversivel.
--
-- Use este arquivo manualmente apenas quando quiser zerar os dados da aplicacao.
-- Ele preserva o schema, as migrations, os usuarios de auth.users e os arquivos
-- de storage.objects. Perfis em public.usuarios serao removidos.
--
-- Antes de executar em producao, confirme que existe um backup valido.
-- DELETE e usado em vez de TRUNCATE para nao exigir AccessExclusiveLock enquanto
-- o Supabase estiver atendendo leituras. A ordem abaixo respeita as chaves estrangeiras.

begin;

delete from public.adocao_historico;
delete from public.adocao_notas_internas;
delete from public.evento_inscricoes;
delete from public.anuncios_parceiros;
delete from public.animal_fotos;
delete from public.campanha_atualizacoes;
delete from public.parceiro_produtos;

delete from public.adocoes;
delete from public.doacoes;
delete from public.campanhas;
delete from public.eventos;
delete from public.pontos_mapa;
delete from public.parceiros;
delete from public.animais;
delete from public.usuarios;

commit;
