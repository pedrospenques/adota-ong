import { getSupabase } from '../supabase.js';
import { donationCreateParams } from '../domain/contracts.js';

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

/** Mural público: só doações confirmadas e com opt-in, doador sempre anonimizado (RPC no banco). */
export async function listarFeedPublico(limite = 20) {
  return unwrap(await getSupabase().rpc('feed_doacoes_confirmadas', { p_limite: limite }));
}

export async function listarMinhasDoacoes(usuarioId) {
  return unwrap(
    await getSupabase()
      .from('doacoes')
      .select('*, campanhas(titulo)')
      .eq('usuario_id', usuarioId)
      .order('criada_em', { ascending: false }),
  );
}

export async function listarDoacoesAdmin() {
  return unwrap(
    await getSupabase()
      .from('doacoes')
      .select('*, campanhas(titulo)')
      .order('criada_em', { ascending: false }),
  );
}

export async function registrarComprovantePix(dados) {
  return unwrap(
    await getSupabase().rpc('registrar_doacao_pix', donationCreateParams(dados)),
  );
}

export async function confirmarDoacao(doacaoId) {
  return unwrap(await getSupabase().rpc('admin_confirmar_doacao', { p_doacao_id: doacaoId }));
}

export async function rejeitarDoacao(doacaoId) {
  return unwrap(await getSupabase().rpc('admin_rejeitar_doacao', { p_doacao_id: doacaoId }));
}
