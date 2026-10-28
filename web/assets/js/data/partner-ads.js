import { getSupabase } from '../supabase.js';
import {
  partnerAdCreatePayload,
  partnerAdDeleteParams,
  partnerAdStatusParams,
  partnerAdUpdateParams,
} from '../domain/contracts.js';
import { requireResponse, unwrapResponse } from './result.js';

const PARTNER_AD_DETAIL_FIELDS = 'id, usuario_id, titulo, descricao, imagem_storage_path, imagem_url_externa, categoria, telefone, link_externo, ativo, criado_em, atualizado_em';

export async function listarMeusAnuncios() {
  return unwrapResponse(
    await getSupabase()
      .from('anuncios_parceiros')
      .select('*')
      .order('criado_em', { ascending: false }),
  );
}

export async function obterAnuncioParceiroPorId(id) {
  return requireResponse(
    await getSupabase().from('anuncios_parceiros').select(PARTNER_AD_DETAIL_FIELDS).eq('id', id).maybeSingle(),
  );
}

export async function cadastrarAnuncioParceiro(dados) {
  return requireResponse(
    await getSupabase()
      .from('anuncios_parceiros')
      .insert(partnerAdCreatePayload(dados, dados))
      .select()
      .single(),
  );
}

export async function atualizarAnuncioParceiro(id, atualizadoEmEsperado, dados) {
  return requireResponse(
    await getSupabase().rpc(
      'atualizar_meu_anuncio_parceiro',
      partnerAdUpdateParams(id, atualizadoEmEsperado, dados, dados),
    ),
  );
}

export async function alternarStatusAnuncioParceiro(id, atualizadoEmEsperado, ativo) {
  return requireResponse(
    await getSupabase().rpc(
      'alterar_status_meu_anuncio_parceiro',
      partnerAdStatusParams(id, atualizadoEmEsperado, ativo),
    ),
  );
}

export async function excluirAnuncioParceiro(id, atualizadoEmEsperado) {
  return requireResponse(
    await getSupabase().rpc('excluir_meu_anuncio_parceiro', partnerAdDeleteParams(id, atualizadoEmEsperado)),
  );
}
