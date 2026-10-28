begin;

-- Funções de trigger são chamadas pelo PostgreSQL e não precisam ficar
-- expostas como funções executáveis pelos papéis da API.
revoke all on function public.set_atualizado_em() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.preparar_nova_adocao() from public, anon, authenticated;
revoke all on function public.registrar_nova_adocao() from public, anon, authenticated;
revoke all on function public.atualizar_contador_evento() from public, anon, authenticated;

commit;
