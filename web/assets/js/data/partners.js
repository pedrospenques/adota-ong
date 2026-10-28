import { getSupabase } from '../supabase.js';
import {
  partnerCreatePayload,
  partnerDeleteParams,
  partnerStatusParams,
  partnerUpdateParams,
} from '../domain/contracts.js';
import { requireResponse, unwrapResponse } from './result.js';

const PARTNER_DETAIL_FIELDS = 'id, nome, tipo, contato, telefone, whatsapp, endereco, cep, estado, cidade, bairro, logradouro, numero, complemento, latitude, longitude, logo_storage_path, logo_url_externa, link_externo, ativo, criado_em, atualizado_em';

export async function listarParceiros() {
  const parceiros = unwrapResponse(
    await getSupabase()
      .from('parceiros')
      .select('*, parceiro_produtos(*)')
      .eq('ativo', true)
      .order('nome', { ascending: true }),
  );
  return parceiros.map((parceiro) => ({
    ...parceiro,
    parceiro_produtos: (parceiro.parceiro_produtos || []).filter((produto) => produto.ativo),
  }));
}

export async function obterParceiroPorId(id) {
  return requireResponse(
    await getSupabase().from('parceiros').select(PARTNER_DETAIL_FIELDS).eq('id', id).maybeSingle(),
  );
}

export async function listarParceirosAdmin() {
  return unwrapResponse(
    await getSupabase()
      .from('parceiros')
      .select('*, parceiro_produtos(*)')
      .order('nome', { ascending: true }),
  );
}

export async function cadastrarParceiro(dados) {
  return requireResponse(await getSupabase().from('parceiros').insert(partnerCreatePayload(dados, dados)).select().single());
}

export async function atualizarParceiro(id, atualizadoEmEsperado, dados) {
  return requireResponse(
    await getSupabase().rpc('admin_atualizar_parceiro', partnerUpdateParams(id, atualizadoEmEsperado, dados, dados)),
  );
}

export async function atualizarStatusParceiro(id, atualizadoEmEsperado, ativo) {
  return requireResponse(
    await getSupabase().rpc('admin_alterar_status_parceiro', partnerStatusParams(id, atualizadoEmEsperado, ativo)),
  );
}

export async function excluirParceiro(id, atualizadoEmEsperado) {
  return requireResponse(
    await getSupabase().rpc('admin_excluir_parceiro', partnerDeleteParams(id, atualizadoEmEsperado)),
  );
}
