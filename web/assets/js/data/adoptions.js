import { getSupabase } from '../supabase.js';

const SELECT_ADMIN = `*,
  usuarios ( nome, telefone, whatsapp, email, lar ),
  animais ( nome, animal_fotos ( url_externa, storage_path, ordem ) )`;

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

/** Ficha de candidatura enviada pelo próprio adotante (usuario_id/status são definidos pelo trigger no banco). */
export async function candidatarAdocao({
  animalId, residencia, possuiOutrosAnimais, detalhesOutrosAnimais, espacoAdequado,
  horasSozinho, experiencia, motivo, adultoResponsavel, condicoesFinanceiras,
}) {
  return unwrap(
    await getSupabase()
      .from('adocoes')
      .insert({
        animal_id: animalId,
        residencia,
        possui_outros_animais: possuiOutrosAnimais,
        detalhes_outros_animais: possuiOutrosAnimais ? (detalhesOutrosAnimais || null) : null,
        espaco_adequado: espacoAdequado,
        horas_sozinho: horasSozinho,
        experiencia,
        motivo,
        adulto_responsavel: adultoResponsavel,
        condicoes_financeiras: condicoesFinanceiras,
      })
      .select()
      .single(),
  );
}

export async function listarMinhasAdocoes(usuarioId) {
  return unwrap(
    await getSupabase()
      .from('adocoes')
      .select('*, animais ( nome, animal_fotos ( url_externa, storage_path, ordem ) )')
      .eq('usuario_id', usuarioId)
      .order('criado_em', { ascending: false }),
  );
}

export async function listarAdocoesAdmin() {
  return unwrap(
    await getSupabase().from('adocoes').select(SELECT_ADMIN).order('criado_em', { ascending: false }),
  );
}

export async function atualizarStatusAdocao(adocaoId, status, observacao) {
  return unwrap(
    await getSupabase().rpc('admin_atualizar_adocao', {
      p_adocao_id: adocaoId,
      p_status: status,
      p_observacao: observacao || null,
    }),
  );
}

export async function cancelarMinhaAdocao(adocaoId) {
  return unwrap(await getSupabase().rpc('cancelar_minha_adocao', { p_adocao_id: adocaoId }));
}