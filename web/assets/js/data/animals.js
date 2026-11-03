import { getSupabase } from '../supabase.js';
import {
  animalCreatePayload,
  animalDeleteParams,
  animalPhotoParams,
  animalRequirementsParams,
  animalStatusParams,
  animalUpdateParams,
} from '../domain/contracts.js';

const SELECT_WITH_PHOTOS = '*, animal_fotos(id, storage_path, url_externa, texto_alternativo, ordem)';

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

function requiredResult(result) {
  if (result) return result;
  const error = new Error('NOT_FOUND');
  error.code = 'P0002';
  throw error;
}

function withPhotosSorted(animal) {
  if (!animal) return animal;
  const fotos = [...(animal.animal_fotos || [])].sort((a, b) => a.ordem - b.ordem);
  return { ...animal, animal_fotos: fotos };
}

/**
 * @param {{ busca?: string, especie?: string, porte?: string, genero?: string,
 *   somenteCastrados?: boolean, somenteNecessidadesEspeciais?: boolean, incluirRestritos?: boolean }} [filtros]
 */
export async function listarAnimais(filtros = {}) {
  let query = getSupabase()
    .from('animais')
    .select(SELECT_WITH_PHOTOS)
    .order('criado_em', { ascending: false })
    .order('ordem', { foreignTable: 'animal_fotos', ascending: true })
    .limit(1, { foreignTable: 'animal_fotos' });

  if (!filtros.incluirRestritos) query = query.in('status', ['DISPONIVEL', 'EM_TRATAMENTO', 'EM_ANALISE']);
  if (filtros.busca) {
    const termo = filtros.busca.replace(/[%_]/g, '');
    query = query.or(
      `nome.ilike.%${termo}%,raca.ilike.%${termo}%,local_resgate.ilike.%${termo}%,historia.ilike.%${termo}%`,
    );
  }
  if (filtros.especie && filtros.especie !== 'ALL') query = query.eq('especie', filtros.especie);
  if (filtros.porte && filtros.porte !== 'ALL') query = query.eq('porte', filtros.porte);
  if (filtros.genero && filtros.genero !== 'ALL') query = query.eq('genero', filtros.genero);
  if (filtros.somenteCastrados) query = query.eq('castrado', true);
  if (filtros.somenteNecessidadesEspeciais) query = query.not('necessidades_especiais', 'is', null);

  const animais = unwrap(await query);
  return animais.map(withPhotosSorted);
}

export async function obterAnimalPorId(id) {
  const animal = unwrap(
    await getSupabase()
      .from('animais')
      .select(SELECT_WITH_PHOTOS)
      .eq('id', id)
      .order('ordem', { foreignTable: 'animal_fotos', ascending: true })
      .maybeSingle(),
  );
  return withPhotosSorted(animal);
}

export async function cadastrarAnimalRapido(dados) {
  return unwrap(
    await getSupabase()
      .from('animais')
      .insert(animalCreatePayload(dados))
      .select()
      .single(),
  );
}

export async function atualizarAnimal(id, atualizadoEmEsperado, dados, {
  storagePath,
  textoAlternativo,
  removerFotoAnterior,
} = {}) {
  const resultado = requiredResult(unwrap(
    await getSupabase().rpc(
      'admin_atualizar_animal',
      animalUpdateParams(id, atualizadoEmEsperado, dados, { storagePath, textoAlternativo }),
    ),
  ));
  const animal = requiredResult(resultado.registro);

  if (
    storagePath
    && resultado.foto_anterior_storage_path
    && resultado.foto_anterior_storage_path !== storagePath
    && removerFotoAnterior
  ) {
    try {
      await removerFotoAnterior(resultado.foto_anterior_storage_path);
    } catch {
      // A referência nova já foi confirmada no banco. O objeto antigo pode ser limpo posteriormente.
    }
  }

  return animal;
}

/**
 * Salva (ou apaga, com `null`) os requisitos do animal para o lar do adotante. Só admin: a RPC valida no banco
 * e mantém os campos compativel_* coerentes. A leitura não precisa de nada novo, pois SELECT_WITH_PHOTOS usa `*`.
 */
export async function atualizarRequisitosAnimal(animalId, requisitos) {
  const { error } = await getSupabase().rpc('atualizar_requisitos_animal', animalRequirementsParams(animalId, requisitos));
  if (error) throw error;
}

export async function salvarFotoAnimal(animalId, atualizadoEmEsperado, { storagePath, textoAlternativo }) {
  if (!storagePath) return null;
  return requiredResult(unwrap(
    await getSupabase().rpc(
      'admin_definir_foto_animal',
      animalPhotoParams(animalId, atualizadoEmEsperado, { storagePath, textoAlternativo }),
    ),
  ));
}

export async function atualizarStatusAnimal(id, atualizadoEmEsperado, status) {
  return requiredResult(unwrap(
    await getSupabase().rpc('admin_alterar_status_animal', animalStatusParams(id, atualizadoEmEsperado, status)),
  ));
}

export async function excluirAnimal(id, atualizadoEmEsperado) {
  return requiredResult(unwrap(
    await getSupabase().rpc('admin_excluir_animal', animalDeleteParams(id, atualizadoEmEsperado)),
  ));
}