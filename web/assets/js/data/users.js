import { getSupabase } from '../supabase.js';

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

export async function listarUsuariosAdmin() {
  return unwrap(
    await getSupabase()
      .from('usuarios')
      .select('id,nome,email,telefone,whatsapp,estado,cidade,tipo,criado_em')
      .order('criado_em', { ascending: false }),
  );
}

export async function atualizarTipoUsuarioAdmin(usuarioId, tipo) {
  return unwrap(
    await getSupabase().rpc('admin_atualizar_tipo_usuario', {
      p_usuario_id: usuarioId,
      p_tipo: tipo,
    }),
  );
}
