import { getSupabase } from '../supabase.js';
import { profileUpdateParams, profileHomeParams } from '../domain/contracts.js';
import { requireResponse } from './result.js';

const PROFILE_DETAIL_FIELDS = 'id, nome, cpf, data_nascimento, telefone, whatsapp, email, endereco, cidade, estado, cep, bairro, logradouro, numero, complemento, latitude, longitude, tipo, avatar_url, lar, criado_em, atualizado_em';

export async function obterPerfilAtual() {
  const supabase = getSupabase();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!authData?.user?.id) {
    const error = new Error('AUTH_REQUIRED');
    error.code = '42501';
    throw error;
  }
  return requireResponse(
    await supabase.from('usuarios').select(PROFILE_DETAIL_FIELDS).eq('id', authData.user.id).maybeSingle(),
  );
}

/**
 * Salva o perfil do lar ("Como é o seu lar") do próprio usuário; `null` apaga.
 * Usa uma RPC própria (atualizar_meu_lar) para não alterar o contrato de atualizar_meu_perfil.
 */
export async function atualizarLar(lar) {
  const { error } = await getSupabase().rpc('atualizar_meu_lar', profileHomeParams(lar));
  if (error) throw error;
}

/**
 * Atualiza o próprio perfil. O grant de UPDATE em `usuarios` só libera estas colunas —
 * e-mail e tipo (papel do usuário) não são editáveis por aqui.
 */
export async function atualizarPerfil(atualizadoEmEsperado, dados) {
  return requireResponse(
    await getSupabase().rpc('atualizar_meu_perfil', profileUpdateParams(atualizadoEmEsperado, dados)),
  );
}