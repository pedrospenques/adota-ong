const ENUMS = Object.freeze({
  animalSpecies: new Set(['CAO', 'GATO', 'OUTRO']),
  animalGender: new Set(['MACHO', 'FEMEA', 'NAO_INFORMADO']),
  animalSize: new Set(['PORTE_PEQUENO', 'PORTE_MEDIO', 'PORTE_GRANDE']),
  eventType: new Set(['FEIRA_ADOCAO', 'MUTIRAO_CASTRACAO', 'BAZAR', 'EVENTO_BENEFICENTE']),
  partnerType: new Set(['PETSHOP', 'CLINICA_VET', 'ALIMENTOS', 'SERVICOS', 'OUTROS']),
  mapPointType: new Set(['ABRIGO', 'CLINICA', 'PONTO_ENTREGA', 'EVENTO', 'PETSHOP', 'PARCEIRO']),
});

export class ValidationError extends Error {
  constructor(code, message, field) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
    if (field) this.field = field;
  }
}

function fail(code, message, field) {
  throw new ValidationError(code, message, field);
}

function text(value) {
  return String(value ?? '').trim();
}

function cap(value) {
  return `${value[0].toUpperCase()}${value.slice(1)}`;
}

function noMarkup(normalized, field, label) {
  if (/[<>]/.test(normalized)) fail('VALIDATION_CHARACTERS', `${cap(label)} não pode conter os caracteres < ou >.`, field);
}

function requiredText(value, field, label, { min = 1, max = 500, letters = false } = {}) {
  const normalized = text(value);
  if (!normalized) fail('VALIDATION_REQUIRED', `Informe ${label}.`, field);
  noMarkup(normalized, field, label);
  if (letters && !/\p{L}/u.test(normalized)) fail('VALIDATION_LETTERS', `${cap(label)} deve conter letras, não apenas números ou símbolos.`, field);
  if (normalized.length < min) fail('VALIDATION_MIN_LENGTH', `${cap(label)} deve ter pelo menos ${min} caracteres.`, field);
  if (normalized.length > max) fail('VALIDATION_MAX_LENGTH', `${cap(label)} deve ter no máximo ${max} caracteres.`, field);
  return normalized;
}

function optionalText(value, field, label, { max = 500, empty = null } = {}) {
  const normalized = text(value);
  if (!normalized) return empty;
  noMarkup(normalized, field, label);
  if (normalized.length > max) fail('VALIDATION_MAX_LENGTH', `${label} deve ter no máximo ${max} caracteres.`, field);
  return normalized;
}

function enumValue(value, field, label, allowed) {
  const normalized = text(value).toUpperCase();
  if (!allowed.has(normalized)) fail('VALIDATION_ENUM', `Selecione ${label} válido.`, field);
  return normalized;
}

function booleanValue(value, field, { nullable = false } = {}) {
  if (nullable && (value === '' || value === null || value === undefined)) return null;
  if (value === true || value === 'true' || value === 1 || value === '1') return true;
  if (value === false || value === 'false' || value === 0 || value === '0') return false;
  fail('VALIDATION_BOOLEAN', 'Informe uma opção válida.', field);
}

function finiteNumber(value, field, label) {
  if (value === '' || value === null || value === undefined) fail('VALIDATION_NUMBER', `Informe ${label}.`, field);
  const normalized = Number(value);
  if (!Number.isFinite(normalized)) fail('VALIDATION_NUMBER', `Informe ${label} válido.`, field);
  return normalized;
}

function positiveNumber(value, field, label) {
  const normalized = finiteNumber(value, field, label);
  if (normalized <= 0) fail('VALIDATION_POSITIVE', `${label} deve ser maior que zero.`, field);
  return normalized;
}

function coordinate(value, field, min, max) {
  if (value === '' || value === null || value === undefined) fail('VALIDATION_NUMBER', 'Selecione a localização no mapa (botão "Selecionar / ajustar localização no mapa").', field);
  const normalized = finiteNumber(value, field, field === 'latitude' ? 'a latitude' : 'a longitude');
  if (normalized < min || normalized > max) fail('VALIDATION_RANGE', 'A localização selecionada no mapa não é válida. Selecione o ponto novamente.', field);
  return normalized;
}

function phone(value, field, { required = true } = {}) {
  const normalized = text(value);
  if (!normalized && !required) return null;
  if (!normalized) fail('VALIDATION_REQUIRED', 'Informe o telefone.', field);
  const digits = normalized.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) fail('VALIDATION_PHONE', 'Informe um telefone válido.', field);
  return normalized;
}

function cep(value) {
  const normalized = text(value);
  if (!/^\d{5}-?\d{3}$/.test(normalized)) fail('VALIDATION_CEP', 'Informe um CEP válido.', 'cep');
  return normalized.length === 8 ? `${normalized.slice(0, 5)}-${normalized.slice(5)}` : normalized;
}

function state(value) {
  const normalized = text(value).toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized)) fail('VALIDATION_STATE', 'Informe um estado válido.', 'estado');
  return normalized;
}

export function todayIso(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isoDate(value, field) {
  const normalized = text(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
  if (!match) fail('VALIDATION_DATE', 'Informe uma data válida.', field);
  const date = new Date(`${normalized}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== normalized) {
    fail('VALIDATION_DATE', 'Informe uma data válida.', field);
  }
  return normalized;
}

function time(value, field) {
  const normalized = text(value);
  if (!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(normalized)) {
    fail('VALIDATION_TIME', 'Informe um horário válido.', field);
  }
  return normalized;
}

function email(value, field, { required = false } = {}) {
  const normalized = text(value).toLowerCase();
  if (!normalized && !required) return null;
  if (!normalized) fail('VALIDATION_REQUIRED', 'Informe o e-mail.', field);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 160) {
    fail('VALIDATION_EMAIL', 'O e-mail informado não é válido.', field);
  }
  return normalized;
}

/** Endereço opcional: campos vazios viram nulos; os informados continuam validados. */
function optionalAddress(input) {
  const cepValue = text(input.cep);
  const stateValue = text(input.estado);
  const blank = (value) => value === '' || value === null || value === undefined;
  if (blank(input.latitude) !== blank(input.longitude)) {
    fail('VALIDATION_NUMBER', 'Selecione o ponto no mapa novamente: a localização precisa de latitude e longitude.', 'latitude');
  }
  return {
    cep: cepValue ? cep(cepValue) : null,
    estado: stateValue ? state(stateValue) : null,
    cidade: optionalText(input.cidade, 'cidade', 'A cidade', { max: 120, empty: '' }),
    bairro: optionalText(input.bairro, 'bairro', 'O bairro', { max: 120, empty: null }),
    logradouro: optionalText(input.logradouro, 'logradouro', 'A rua', { max: 180, empty: null }),
    numero: optionalText(input.numero, 'numero', 'O número', { max: 30, empty: null }),
    complemento: optionalText(input.complemento, 'complemento', 'O complemento', { max: 120, empty: null }),
    latitude: blank(input.latitude) ? null : coordinate(input.latitude, 'latitude', -90, 90),
    longitude: blank(input.longitude) ? null : coordinate(input.longitude, 'longitude', -180, 180),
  };
}

function address(input, { requireCoordinates = true } = {}) {
  const normalized = {
    cep: cep(input.cep),
    estado: state(input.estado),
    cidade: requiredText(input.cidade, 'cidade', 'a cidade', { max: 120 }),
    bairro: requiredText(input.bairro, 'bairro', 'o bairro', { max: 120 }),
    logradouro: requiredText(input.logradouro, 'logradouro', 'a rua', { max: 180 }),
    numero: requiredText(input.numero, 'numero', 'o número', { max: 30 }),
    complemento: optionalText(input.complemento, 'complemento', 'O complemento', { max: 120, empty: null }),
  };
  if (requireCoordinates) {
    normalized.latitude = coordinate(input.latitude, 'latitude', -90, 90);
    normalized.longitude = coordinate(input.longitude, 'longitude', -180, 180);
  } else {
    normalized.latitude = input.latitude === '' || input.latitude == null ? null : coordinate(input.latitude, 'latitude', -90, 90);
    normalized.longitude = input.longitude === '' || input.longitude == null ? null : coordinate(input.longitude, 'longitude', -180, 180);
  }
  return normalized;
}

export function isValidCPF(value) {
  const digits = text(value).replace(/\D/g, '');
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  const digitAt = (length) => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) sum += Number(digits[index]) * (length + 1 - index);
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return digitAt(9) === Number(digits[9]) && digitAt(10) === Number(digits[10]);
}

export function validateAnimalInput(input, { operation = 'create' } = {}) {
  if (!['create', 'update'].includes(operation)) fail('VALIDATION_OPERATION', 'Operação inválida.');
  return {
    nome: requiredText(input?.nome, 'nome', 'o nome do animal', { min: 2, max: 80, letters: true }),
    especie: enumValue(input?.especie, 'especie', 'uma espécie', ENUMS.animalSpecies),
    genero: enumValue(input?.genero, 'genero', 'um gênero', ENUMS.animalGender),
    docil: booleanValue(input?.docil, 'docil', { nullable: true }),
    raca: optionalText(input?.raca, 'raca', 'A raça', { max: 80, empty: '' }),
    idadeAproximada: optionalText(input?.idadeAproximada, 'idadeAproximada', 'A idade aproximada', { max: 40, empty: '' }),
    porte: enumValue(input?.porte, 'porte', 'um porte', ENUMS.animalSize),
    localResgate: optionalText(input?.localResgate, 'localResgate', 'O local de resgate', { max: 120, empty: '' }),
    historia: requiredText(input?.historia, 'historia', 'A história', { min: 10, max: 900 }),
    ...optionalAddress(input || {}),
  };
}

export function validateCampaignInput(input) {
  return {
    titulo: requiredText(input?.titulo, 'titulo', 'o título', { min: 3, max: 120 }),
    historia: requiredText(input?.historia, 'historia', 'a história', { min: 10, max: 1200 }),
    diagnostico: requiredText(input?.diagnostico, 'diagnostico', 'o diagnóstico', { min: 3, max: 700 }),
    valorMeta: positiveNumber(input?.valorMeta, 'valorMeta', 'A meta'),
    chavePix: requiredText(input?.chavePix, 'chavePix', 'a chave PIX', { max: 120 }),
    nomeFavorecidoPix: requiredText(input?.nomeFavorecidoPix, 'nomeFavorecidoPix', 'o nome do favorecido', { max: 120 }),
    animalId: optionalText(input?.animalId, 'animalId', 'O animal', { max: 36, empty: null }),
  };
}

/**
 * Eventos novos não podem ser criados no passado. Na edição, a regra só vale se a data foi alterada,
 * para que eventos históricos continuem editáveis.
 */
export function validateEventInput(input, { operation = 'create', originalDate = null, today = todayIso() } = {}) {
  const data = isoDate(input?.data, 'data');
  const dateChanged = operation === 'create' || data !== String(originalDate || '').slice(0, 10);
  if (dateChanged && data < today) {
    fail('VALIDATION_DATE_PAST', 'A data do evento não pode ser anterior à data atual.', 'data');
  }
  return {
    nome: requiredText(input?.nome, 'nome', 'o nome', { min: 3, max: 120, letters: true }),
    data,
    horario: time(input?.horario, 'horario'),
    local: requiredText(input?.local, 'local', 'o local', { max: 120 }),
    endereco: requiredText(input?.endereco, 'endereco', 'o endereço', { max: 300 }),
    descricao: requiredText(input?.descricao, 'descricao', 'a descrição', { min: 10, max: 900 }),
    tipo: enumValue(input?.tipo, 'tipo', 'um tipo de evento', ENUMS.eventType),
    ...address(input || {}),
  };
}

export function validatePartnerInput(input) {
  const telefone = phone(input?.telefone, 'telefone');
  return {
    nome: requiredText(input?.nome, 'nome', 'o nome', { min: 3, max: 120 }),
    tipo: enumValue(input?.tipo, 'tipo', 'um tipo de parceiro', ENUMS.partnerType),
    contato: requiredText(input?.contato, 'contato', 'o contato', { max: 80 }),
    telefone,
    whatsapp: phone(input?.whatsapp || telefone, 'whatsapp'),
    endereco: requiredText(input?.endereco, 'endereco', 'o endereço', { max: 300 }),
    linkExterno: optionalText(input?.linkExterno, 'linkExterno', 'O link externo', { max: 500, empty: null }),
    ativo: booleanValue(input?.ativo ?? true, 'ativo'),
    ...address(input || {}),
  };
}

export function validateMapPointInput(input) {
  const telefone = phone(input?.telefone, 'telefone');
  return {
    tipo: enumValue(input?.tipo, 'tipo', 'um tipo de ponto', ENUMS.mapPointType),
    nome: requiredText(input?.nome, 'nome', 'o nome', { min: 2, max: 100 }),
    endereco: requiredText(input?.endereco, 'endereco', 'o endereço', { max: 300 }),
    contato: requiredText(input?.contato, 'contato', 'o contato', { max: 80 }),
    telefone,
    whatsapp: phone(input?.whatsapp || telefone, 'whatsapp'),
    horarios: requiredText(input?.horarios, 'horarios', 'os horários', { max: 120 }),
    descricao: requiredText(input?.descricao, 'descricao', 'a descrição', { min: 10, max: 700 }),
    ...address(input || {}),
  };
}

export function validatePartnerAdInput(input) {
  return {
    titulo: requiredText(input?.titulo, 'titulo', 'o título', { min: 3, max: 90 }),
    descricao: requiredText(input?.descricao, 'descricao', 'a descrição', { min: 10, max: 600 }),
    categoria: optionalText(input?.categoria, 'categoria', 'A categoria', { max: 60, empty: null }),
    telefone: phone(input?.telefone, 'telefone'),
    linkExterno: optionalText(input?.linkExterno, 'linkExterno', 'O link externo', { max: 500, empty: null }),
    ativo: booleanValue(input?.ativo ?? true, 'ativo'),
  };
}

export function validateProfileInput(input) {
  const telefone = phone(input?.telefone, 'telefone');
  return {
    nome: requiredText(input?.nome, 'nome', 'o nome', { min: 2, max: 120, letters: true }),
    telefone,
    whatsapp: phone(input?.whatsapp || telefone, 'whatsapp'),
    ...address(input || {}),
  };
}

export function validateDonationInput(input) {
  return {
    campanhaId: optionalText(input?.campanhaId, 'campanhaId', 'A campanha', { max: 36, empty: null }),
    nomeDoador: requiredText(input?.nomeDoador, 'nomeDoador', 'o nome do doador', { min: 2, max: 120, letters: true }),
    emailDoador: email(input?.emailDoador, 'emailDoador'),
    valor: positiveNumber(input?.valor, 'valor', 'O valor'),
    exibirPublicamente: booleanValue(input?.exibirPublicamente ?? false, 'exibirPublicamente'),
    codigoComprovante: optionalText(input?.codigoComprovante, 'codigoComprovante', 'O código do comprovante', { max: 120, empty: null }),
  };
}

export const PASSWORD_MIN_LENGTH = 8;

export function validatePassword(value) {
  const password = String(value ?? '');
  if (!password) fail('VALIDATION_REQUIRED', 'Informe uma senha.', 'password');
  if (password.length < PASSWORD_MIN_LENGTH) fail('VALIDATION_MIN_LENGTH', `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`, 'password');
  if (password.length > 72) fail('VALIDATION_MAX_LENGTH', 'A senha deve ter no máximo 72 caracteres.', 'password');
  if (!/\p{L}/u.test(password) || !/\d/.test(password)) {
    fail('VALIDATION_PASSWORD_WEAK', 'A senha deve conter letras e números.', 'password');
  }
  if (/^(.)\1+$/u.test(password)) fail('VALIDATION_PASSWORD_WEAK', 'A senha não pode repetir o mesmo caractere.', 'password');
  return password;
}

export function validateSignupInput(input) {
  // A ordem segue a do formulário, para que o primeiro erro seja o primeiro campo a corrigir.
  const nome = requiredText(input?.nome, 'nome', 'o nome completo', { min: 2, max: 120, letters: true });
  const emailValue = email(input?.email, 'email', { required: true });
  const telefone = phone(input?.telefone, 'telefone');
  const endereco = address(input || {}, { requireCoordinates: false });
  const password = validatePassword(input?.password);
  if (password !== String(input?.confirmPassword ?? '')) {
    fail('VALIDATION_PASSWORD_MISMATCH', 'A confirmação da senha não confere com a senha informada.', 'confirmPassword');
  }
  const cpf = text(input?.cpf);
  if (cpf && !isValidCPF(cpf)) fail('VALIDATION_CPF', 'Informe um CPF válido.', 'cpf');
  return { nome, email: emailValue, telefone, password, cpf: cpf || null, ...endereco };
}
