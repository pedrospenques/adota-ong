import { getSupabase } from '../supabase.js';
import {
  campaignCreatePayload,
  campaignDeleteParams,
  campaignStatusParams,
  campaignUpdateParams,
} from '../domain/contracts.js';
import { requireResponse, unwrapResponse } from './result.js';

const SELECT_WITH_UPDATES = 'id, animal_id, titulo, historia, diagnostico, valor_meta, valor_arrecadado, chave_pix, nome_favorecido_pix, status, foto_storage_path, foto_url_externa, criado_em, atualizado_em, campanha_atualizacoes(id, texto, autor_nome, criado_em)';

function withUpdatesSorted(campanha) {
  if (!campanha) return campanha;
  const atualizacoes = [...(campanha.campanha_atualizacoes || [])]
    .sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));
  return { ...campanha, campanha_atualizacoes: atualizacoes };
}

export async function listarCampanhas() {
  const campanhas = unwrapResponse(
    await getSupabase()
      .from('campanhas')
      .select(SELECT_WITH_UPDATES)
      .order('criado_em', { ascending: false }),
  );
  return campanhas.map(withUpdatesSorted);
}

export async function obterCampanhaPorId(id) {
  const campanha = requireResponse(
    await getSupabase().from('campanhas').select(SELECT_WITH_UPDATES).eq('id', id).maybeSingle(),
  );
  return withUpdatesSorted(campanha);
}

/** Cadastro usado no painel admin (titulo, historia, diagnostico, meta e chave PIX). */
export async function cadastrarCampanha(dados) {
  const campanha = requireResponse(
    await getSupabase()
      .from('campanhas')
      .insert(campaignCreatePayload(dados, dados))
      .select()
      .single(),
  );
  return campanha;
}

export async function atualizarCampanha(id, atualizadoEmEsperado, dados) {
  return requireResponse(
    await getSupabase().rpc(
      'admin_atualizar_campanha',
      campaignUpdateParams(id, atualizadoEmEsperado, dados, dados),
    ),
  );
}

/** Troca o status da campanha (ATIVA/PAUSADA/CONCLUIDA) sem apagar o cadastro nem o historico de doacoes. */
export async function atualizarStatusCampanha(id, atualizadoEmEsperado, status) {
  return requireResponse(
    await getSupabase().rpc('admin_alterar_status_campanha', campaignStatusParams(id, atualizadoEmEsperado, status)),
  );
}

/** Atencao: doacoes ligadas a esta campanha ficam com campanha_id nulo (nao sao apagadas). */
export async function excluirCampanha(id, atualizadoEmEsperado) {
  return requireResponse(
    await getSupabase().rpc('admin_excluir_campanha', campaignDeleteParams(id, atualizadoEmEsperado)),
  );
}
