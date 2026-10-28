import { getSupabase } from '../supabase.js';
import {
  mapPointCreatePayload,
  mapPointDeleteParams,
  mapPointStatusParams,
  mapPointUpdateParams,
} from '../domain/contracts.js';
import { requireResponse, unwrapResponse } from './result.js';

const MAP_POINT_DETAIL_FIELDS = 'id, tipo, nome, endereco, cep, estado, cidade, bairro, logradouro, numero, complemento, latitude, longitude, contato, telefone, whatsapp, horarios, descricao, ativo, criado_em, atualizado_em';

export async function listarPontosMapa() {
  return unwrapResponse(
    await getSupabase().from('pontos_mapa').select('*').order('nome', { ascending: true }),
  );
}

export async function obterPontoMapaPorId(id) {
  return requireResponse(
    await getSupabase().from('pontos_mapa').select(MAP_POINT_DETAIL_FIELDS).eq('id', id).maybeSingle(),
  );
}

export async function cadastrarPontoMapa(dados) {
  return requireResponse(
    await getSupabase()
      .from('pontos_mapa')
      .insert(mapPointCreatePayload(dados))
      .select()
      .single(),
  );
}

export async function atualizarPontoMapa(id, atualizadoEmEsperado, dados) {
  return requireResponse(
    await getSupabase().rpc('admin_atualizar_ponto_mapa', mapPointUpdateParams(id, atualizadoEmEsperado, dados)),
  );
}

export async function atualizarStatusPontoMapa(id, atualizadoEmEsperado, ativo) {
  return requireResponse(
    await getSupabase().rpc('admin_alterar_status_ponto_mapa', mapPointStatusParams(id, atualizadoEmEsperado, ativo)),
  );
}

export async function excluirPontoMapa(id, atualizadoEmEsperado) {
  return requireResponse(
    await getSupabase().rpc('admin_excluir_ponto_mapa', mapPointDeleteParams(id, atualizadoEmEsperado)),
  );
}
