const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class ContractError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ContractError';
    this.code = code;
  }
}

function resourceId(value) {
  if (!UUID_PATTERN.test(String(value || ''))) throw new ContractError('CONTRACT_INVALID_ID', 'Identificador inválido.');
  return value;
}

function expectedVersion(value) {
  if (typeof value !== 'string' || !value.trim() || Number.isNaN(Date.parse(value))) {
    throw new ContractError('CONTRACT_MISSING_VERSION', 'A versão atual do registro é obrigatória.');
  }
  return value;
}

function imagePatch(storageKey, externalKey, image = {}, storageInput = 'storagePath', externalInput = 'url') {
  if (image?.[storageInput]) return { [storageKey]: image[storageInput], [externalKey]: null };
  if (image?.[externalInput]) return { [storageKey]: null, [externalKey]: image[externalInput] };
  return {};
}

export function animalCreatePayload(value) {
  const isNotDocile = value.docil === false;
  return {
    nome: value.nome,
    especie: value.especie,
    genero: value.genero,
    docil: value.docil,
    raca: value.raca || 'SRD (Sem Raca Definida)',
    idade_aproximada: value.idadeAproximada || '1 ano',
    porte: value.porte,
    local_resgate: value.localResgate || 'A definir',
    cidade: value.cidade,
    estado: value.estado,
    cep: value.cep,
    bairro: value.bairro,
    logradouro: value.logradouro,
    numero: value.numero,
    complemento: value.complemento,
    latitude: value.latitude,
    longitude: value.longitude,
    status: 'DISPONIVEL',
    comportamentos: isNotDocile ? ['Precisa de adaptacao'] : ['Docil', 'Amavel', 'Brincalhao'],
    compativel_criancas: true,
    compativel_outros_animais: true,
    compativel_apartamento: true,
    compativel_quintal: true,
    vacinas: ['Vacinado'],
    castrado: true,
    historia: value.historia || 'Historia de resgate a ser detalhada.',
  };
}

export function animalUpdateParams(id, version, value, photo) {
  const params = {
    p_animal_id: resourceId(id),
    p_atualizado_em_esperado: expectedVersion(version),
    p_nome: value.nome,
    p_especie: value.especie,
    p_genero: value.genero,
    p_docil: value.docil,
    p_raca: value.raca,
    p_idade_aproximada: value.idadeAproximada,
    p_porte: value.porte,
    p_local_resgate: value.localResgate,
    p_cidade: value.cidade,
    p_estado: value.estado,
    p_cep: value.cep,
    p_bairro: value.bairro,
    p_logradouro: value.logradouro,
    p_numero: value.numero,
    p_complemento: value.complemento,
    p_latitude: value.latitude,
    p_longitude: value.longitude,
    p_historia: value.historia,
  };
  if (photo?.storagePath) {
    params.p_foto_storage_path = photo.storagePath;
    params.p_foto_texto_alternativo = photo.textoAlternativo || value.nome || '';
  }
  return params;
}

export function animalPhotoParams(id, version, photo) {
  return {
    p_animal_id: resourceId(id),
    p_atualizado_em_esperado: expectedVersion(version),
    p_storage_path: photo.storagePath,
    p_texto_alternativo: photo.textoAlternativo || '',
  };
}

export function campaignCreatePayload(value, image) {
  return {
    titulo: value.titulo,
    historia: value.historia,
    diagnostico: value.diagnostico,
    valor_meta: value.valorMeta,
    chave_pix: value.chavePix,
    nome_favorecido_pix: value.nomeFavorecidoPix,
    animal_id: value.animalId,
    ...imagePatch('foto_storage_path', 'foto_url_externa', image, 'fotoStoragePath', 'fotoUrl'),
  };
}

export function campaignUpdateParams(id, version, value, image) {
  return {
    p_campanha_id: resourceId(id),
    p_atualizado_em_esperado: expectedVersion(version),
    p_titulo: value.titulo,
    p_historia: value.historia,
    p_diagnostico: value.diagnostico,
    p_valor_meta: value.valorMeta,
    p_chave_pix: value.chavePix,
    p_nome_favorecido_pix: value.nomeFavorecidoPix,
    p_animal_id: value.animalId,
    ...imagePatch('p_foto_storage_path', 'p_foto_url_externa', image, 'fotoStoragePath', 'fotoUrl'),
  };
}

export function eventCreatePayload(value, image) {
  return {
    nome: value.nome,
    data: value.data,
    horario: value.horario,
    local: value.local,
    endereco: value.endereco,
    cep: value.cep,
    estado: value.estado,
    cidade: value.cidade,
    bairro: value.bairro,
    logradouro: value.logradouro,
    numero: value.numero,
    complemento: value.complemento,
    latitude: value.latitude,
    longitude: value.longitude,
    descricao: value.descricao,
    tipo: value.tipo,
    ...imagePatch('imagem_storage_path', 'imagem_url_externa', image, 'imagemStoragePath', 'imagemUrl'),
  };
}

export function eventUpdateParams(id, version, value, image) {
  return {
    p_evento_id: resourceId(id),
    p_atualizado_em_esperado: expectedVersion(version),
    p_nome: value.nome,
    p_data: value.data,
    p_horario: value.horario,
    p_local: value.local,
    p_endereco: value.endereco,
    p_cep: value.cep,
    p_estado: value.estado,
    p_cidade: value.cidade,
    p_bairro: value.bairro,
    p_logradouro: value.logradouro,
    p_numero: value.numero,
    p_complemento: value.complemento,
    p_latitude: value.latitude,
    p_longitude: value.longitude,
    p_descricao: value.descricao,
    p_tipo: value.tipo,
    ...imagePatch('p_imagem_storage_path', 'p_imagem_url_externa', image, 'imagemStoragePath', 'imagemUrl'),
  };
}

export function partnerCreatePayload(value, image) {
  return {
    nome: value.nome,
    tipo: value.tipo,
    contato: value.contato,
    telefone: value.telefone,
    whatsapp: value.whatsapp,
    endereco: value.endereco,
    cep: value.cep,
    estado: value.estado,
    cidade: value.cidade,
    bairro: value.bairro,
    logradouro: value.logradouro,
    numero: value.numero,
    complemento: value.complemento,
    latitude: value.latitude,
    longitude: value.longitude,
    link_externo: value.linkExterno,
    ativo: value.ativo,
    ...imagePatch('logo_storage_path', 'logo_url_externa', image, 'logoStoragePath', 'logoUrl'),
  };
}

export function partnerUpdateParams(id, version, value, image) {
  return {
    p_parceiro_id: resourceId(id),
    p_atualizado_em_esperado: expectedVersion(version),
    p_nome: value.nome,
    p_tipo: value.tipo,
    p_contato: value.contato,
    p_telefone: value.telefone,
    p_whatsapp: value.whatsapp,
    p_endereco: value.endereco,
    p_cep: value.cep,
    p_estado: value.estado,
    p_cidade: value.cidade,
    p_bairro: value.bairro,
    p_logradouro: value.logradouro,
    p_numero: value.numero,
    p_complemento: value.complemento,
    p_latitude: value.latitude,
    p_longitude: value.longitude,
    p_link_externo: value.linkExterno,
    ...imagePatch('p_logo_storage_path', 'p_logo_url_externa', image, 'logoStoragePath', 'logoUrl'),
  };
}

export function mapPointCreatePayload(value) {
  return {
    tipo: value.tipo,
    nome: value.nome,
    endereco: value.endereco,
    cep: value.cep,
    estado: value.estado,
    cidade: value.cidade,
    bairro: value.bairro,
    logradouro: value.logradouro,
    numero: value.numero,
    complemento: value.complemento,
    latitude: value.latitude,
    longitude: value.longitude,
    contato: value.contato,
    telefone: value.telefone,
    whatsapp: value.whatsapp,
    horarios: value.horarios,
    descricao: value.descricao,
  };
}

export function mapPointUpdateParams(id, version, value) {
  return {
    p_ponto_id: resourceId(id),
    p_atualizado_em_esperado: expectedVersion(version),
    p_tipo: value.tipo,
    p_nome: value.nome,
    p_endereco: value.endereco,
    p_cep: value.cep,
    p_estado: value.estado,
    p_cidade: value.cidade,
    p_bairro: value.bairro,
    p_logradouro: value.logradouro,
    p_numero: value.numero,
    p_complemento: value.complemento,
    p_latitude: value.latitude,
    p_longitude: value.longitude,
    p_contato: value.contato,
    p_telefone: value.telefone,
    p_whatsapp: value.whatsapp,
    p_horarios: value.horarios,
    p_descricao: value.descricao,
  };
}

export function partnerAdCreatePayload(value, image) {
  return {
    titulo: value.titulo,
    descricao: value.descricao,
    categoria: value.categoria,
    telefone: value.telefone,
    link_externo: value.linkExterno,
    ativo: value.ativo,
    ...imagePatch('imagem_storage_path', 'imagem_url_externa', image, 'imagemStoragePath', 'imagemUrl'),
  };
}

export function partnerAdUpdateParams(id, version, value, image) {
  return {
    p_anuncio_id: resourceId(id),
    p_atualizado_em_esperado: expectedVersion(version),
    p_titulo: value.titulo,
    p_descricao: value.descricao,
    p_categoria: value.categoria,
    p_telefone: value.telefone,
    p_link_externo: value.linkExterno,
    ...imagePatch('p_imagem_storage_path', 'p_imagem_url_externa', image, 'imagemStoragePath', 'imagemUrl'),
  };
}

export function profileUpdateParams(version, value) {
  return {
    p_atualizado_em_esperado: expectedVersion(version),
    p_nome: value.nome,
    p_telefone: value.telefone,
    p_whatsapp: value.whatsapp,
    p_cep: value.cep,
    p_estado: value.estado,
    p_cidade: value.cidade,
    p_bairro: value.bairro,
    p_logradouro: value.logradouro,
    p_numero: value.numero,
    p_complemento: value.complemento,
    p_latitude: value.latitude,
    p_longitude: value.longitude,
  };
}

/** Perfil do lar ("Como é o seu lar"); `null` apaga. RPC própria: atualizar_meu_lar. */
export function profileHomeParams(lar) {
  if (lar !== null && lar !== undefined && (typeof lar !== 'object' || Array.isArray(lar))) {
    throw new ContractError('CONTRACT_INVALID_HOME_PROFILE', 'Perfil do lar inválido.');
  }
  return { p_lar: lar ?? null };
}

/** Requisitos do animal para o lar (admin). `null` apaga. RPC própria: atualizar_requisitos_animal. */
export function animalRequirementsParams(id, requisitos) {
  if (requisitos !== null && requisitos !== undefined && (typeof requisitos !== 'object' || Array.isArray(requisitos))) {
    throw new ContractError('CONTRACT_INVALID_ANIMAL_REQUIREMENTS', 'Requisitos do animal inválidos.');
  }
  return { p_animal_id: resourceId(id), p_requisitos: requisitos ?? null };
}

export function donationCreateParams(value) {
  return {
    p_campanha_id: value.campanhaId,
    p_nome_doador: value.nomeDoador,
    p_email_doador: value.emailDoador,
    p_valor: value.valor,
    p_exibir_publicamente: value.exibirPublicamente,
    p_codigo_comprovante: value.codigoComprovante,
  };
}

function statusParams(idKey, id, version, valueKey, value) {
  return { [idKey]: resourceId(id), p_atualizado_em_esperado: expectedVersion(version), [valueKey]: value };
}

function deleteParams(idKey, id, version) {
  return { [idKey]: resourceId(id), p_atualizado_em_esperado: expectedVersion(version) };
}

export const animalStatusParams = (id, version, status) => statusParams('p_animal_id', id, version, 'p_status', status);
export const campaignStatusParams = (id, version, status) => statusParams('p_campanha_id', id, version, 'p_status', status);
export const partnerStatusParams = (id, version, active) => statusParams('p_parceiro_id', id, version, 'p_ativo', Boolean(active));
export const mapPointStatusParams = (id, version, active) => statusParams('p_ponto_id', id, version, 'p_ativo', Boolean(active));
export const partnerAdStatusParams = (id, version, active) => statusParams('p_anuncio_id', id, version, 'p_ativo', Boolean(active));

export const animalDeleteParams = (id, version) => deleteParams('p_animal_id', id, version);
export const campaignDeleteParams = (id, version) => deleteParams('p_campanha_id', id, version);
export const eventDeleteParams = (id, version) => deleteParams('p_evento_id', id, version);
export const partnerDeleteParams = (id, version) => deleteParams('p_parceiro_id', id, version);
export const mapPointDeleteParams = (id, version) => deleteParams('p_ponto_id', id, version);
export const partnerAdDeleteParams = (id, version) => deleteParams('p_anuncio_id', id, version);