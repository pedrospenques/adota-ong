import { getSupabase } from '../supabase.js';
import { eventCreatePayload, eventDeleteParams, eventUpdateParams } from '../domain/contracts.js';
import { requireResponse, unwrapResponse } from './result.js';

const EVENT_DETAIL_FIELDS = 'id, nome, data, horario, local, endereco, cep, estado, cidade, bairro, logradouro, numero, complemento, latitude, longitude, descricao, tipo, imagem_storage_path, imagem_url_externa, inscricoes_count, criado_em, atualizado_em';

export async function listarEventos() {
  return unwrapResponse(await getSupabase().from('eventos').select('*').order('data', { ascending: true }));
}

export async function obterEventoPorId(id) {
  return requireResponse(
    await getSupabase().from('eventos').select(EVENT_DETAIL_FIELDS).eq('id', id).maybeSingle(),
  );
}

export async function cadastrarEvento(dados) {
  return requireResponse(await getSupabase().from('eventos').insert(eventCreatePayload(dados, dados)).select().single());
}

export async function atualizarEvento(id, atualizadoEmEsperado, dados) {
  return requireResponse(
    await getSupabase().rpc('admin_atualizar_evento', eventUpdateParams(id, atualizadoEmEsperado, dados, dados)),
  );
}

export async function excluirEvento(id, atualizadoEmEsperado) {
  return requireResponse(
    await getSupabase().rpc('admin_excluir_evento', eventDeleteParams(id, atualizadoEmEsperado)),
  );
}

/** IDs dos eventos em que o usuario logado esta inscrito. */
export async function listarMinhasInscricoes() {
  const { data: { user } = {}, error } = await getSupabase().auth.getUser();
  if (error) throw error;
  if (!user?.id) {
    const authError = new Error('AUTH_REQUIRED');
    authError.code = '42501';
    throw authError;
  }
  const linhas = unwrapResponse(
    await getSupabase().from('evento_inscricoes').select('evento_id').eq('usuario_id', user.id),
  );
  return linhas.map((linha) => linha.evento_id);
}

export async function inscreverEmEvento(eventoId) {
  return requireResponse(
    await getSupabase().rpc('inscrever_me_em_evento', { p_evento_id: eventoId }),
  );
}

export async function cancelarInscricaoEvento(eventoId) {
  return requireResponse(
    await getSupabase().rpc('cancelar_minha_inscricao_evento', { p_evento_id: eventoId }),
  );
}
