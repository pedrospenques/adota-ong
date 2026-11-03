import { ValidationError } from './validation.js';

/**
 * Perfil do lar ("Como é o seu lar"): informações opcionais que ajudam a ONG a indicar
 * o animal mais compatível com a casa de quem quer adotar.
 *
 * Os campos do formulário usam o prefixo `lar_` (ex.: `lar_tipoMoradia`) e o objeto salvo
 * (coluna `usuarios.lar`, jsonb) usa os mesmos nomes sem o prefixo.
 */

export const HOME_FIELD_PREFIX = 'lar_';
export const HOME_PROFILE_VERSION = 1;

/* Cada opção é [valor, rótulo do formulário]. */
export const TIPOS_MORADIA = [
  ['CASA', 'Casa'],
  ['SOBRADO', 'Sobrado'],
  ['CASA_CONDOMINIO', 'Casa em condomínio fechado'],
  ['APARTAMENTO', 'Apartamento'],
  ['KITNET', 'Kitnet / studio'],
  ['CHACARA', 'Chácara / sítio'],
  ['OUTRO', 'Outro'],
];
export const TIPOS_COM_ANDAR = ['APARTAMENTO', 'KITNET'];

export const REGIMES_MORADIA = [
  ['PROPRIA', 'Própria'],
  ['ALUGADA', 'Alugada'],
  ['CEDIDA', 'Cedida / de familiares'],
];

export const PERMITE_ANIMAIS = [
  ['SIM', 'Sim'],
  ['NAO', 'Não'],
  ['NAO_SEI', 'Preciso confirmar'],
];

export const SIM_NAO = [
  ['SIM', 'Sim'],
  ['NAO', 'Não'],
];

export const QUINTAL_TAMANHOS = [
  ['PEQUENO', 'Pequeno (até 20 m²)'],
  ['MEDIO', 'Médio (20 a 60 m²)'],
  ['GRANDE', 'Grande (mais de 60 m²)'],
];

export const QUINTAL_FECHAMENTOS = [
  ['MURO', 'Murado (muro alto)'],
  ['GRADE_TELA', 'Cercado com grade, tela ou alambrado'],
  ['PARCIAL', 'Parcialmente fechado'],
  ['ABERTO', 'Aberto, sem fechamento'],
];

export const PROTECAO_JANELAS = [
  ['TODAS', 'Todas as janelas e sacadas têm tela ou grade'],
  ['PARCIAL', 'Só algumas têm proteção'],
  ['NENHUMA', 'Nenhuma tem proteção'],
  ['INSTALAR', 'Ainda não, mas vou instalar antes da adoção'],
];

export const PRESENCA_EM_CASA = [
  ['SEMPRE', 'Quase sempre tem alguém em casa'],
  ['PARCIAL', 'A casa fica vazia por parte do dia'],
  ['POUCA', 'A casa fica vazia a maior parte do dia'],
];

export const ONDE_VAI_FICAR = [
  ['DENTRO', 'Dentro de casa'],
  ['DENTRO_FORA', 'Dentro de casa e na área externa'],
  ['FORA', 'Somente na área externa'],
];

export const TIPOS_PET = [
  ['CAES', 'Cães'],
  ['GATOS', 'Gatos'],
  ['AVES', 'Aves'],
  ['OUTROS', 'Outros'],
];

const FAIXAS = {
  andar: { min: 0, max: 200, mensagem: 'Informe o andar com um número entre 0 e 200.' },
  moradores: { min: 1, max: 30, mensagem: 'Informe o número de moradores com um valor entre 1 e 30.' },
  petsQuantidade: { min: 1, max: 50, mensagem: 'Informe a quantidade de animais com um valor entre 1 e 50.' },
};

const rotulo = (opcoes, valor) => opcoes.find(([v]) => v === valor)?.[1] ?? '';
const pick = (valor, opcoes) => (opcoes.some(([v]) => v === valor) ? valor : '');
const bool = (valor) => valor === true || valor === 'on' || valor === 'true';
const texto = (valor, max) => String(valor ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const vazio = (valor) => valor === '' || valor === null || valor === undefined;

function inteiroNaFaixa(valor, { min, max }) {
  if (vazio(valor)) return null;
  const n = Number(valor);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

export function emptyHomeProfile() {
  return {
    tipoMoradia: '',
    regime: '',
    permiteAnimais: '',
    andar: null,
    quintal: '',
    quintalTamanho: '',
    quintalFechamento: '',
    quintalAreaCoberta: false,
    protecaoJanelas: '',
    moradores: null,
    temCriancas: false,
    presencaEmCasa: '',
    ondeVaiFicar: '',
    outrosAnimais: '',
    pets: [],
    petsQuantidade: null,
    petsVacinados: false,
    petsCastrados: false,
    petsDetalhes: '',
    observacoes: '',
  };
}

/**
 * Aceita qualquer valor vindo do banco ou do formulário e devolve um objeto com a forma
 * esperada. Valores fora das listas são descartados, e campos que dependem de uma resposta
 * anterior (ex.: tamanho do quintal sem quintal) são zerados.
 */
export function normalizeHomeProfile(raw) {
  const base = emptyHomeProfile();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const lar = {
    ...base,
    tipoMoradia: pick(raw.tipoMoradia, TIPOS_MORADIA),
    regime: pick(raw.regime, REGIMES_MORADIA),
    permiteAnimais: pick(raw.permiteAnimais, PERMITE_ANIMAIS),
    andar: inteiroNaFaixa(raw.andar, FAIXAS.andar),
    quintal: pick(raw.quintal, SIM_NAO),
    quintalTamanho: pick(raw.quintalTamanho, QUINTAL_TAMANHOS),
    quintalFechamento: pick(raw.quintalFechamento, QUINTAL_FECHAMENTOS),
    quintalAreaCoberta: bool(raw.quintalAreaCoberta),
    protecaoJanelas: pick(raw.protecaoJanelas, PROTECAO_JANELAS),
    moradores: inteiroNaFaixa(raw.moradores, FAIXAS.moradores),
    temCriancas: bool(raw.temCriancas),
    presencaEmCasa: pick(raw.presencaEmCasa, PRESENCA_EM_CASA),
    ondeVaiFicar: pick(raw.ondeVaiFicar, ONDE_VAI_FICAR),
    outrosAnimais: pick(raw.outrosAnimais, SIM_NAO),
    pets: Array.isArray(raw.pets) ? TIPOS_PET.map(([v]) => v).filter((v) => raw.pets.includes(v)) : [],
    petsQuantidade: inteiroNaFaixa(raw.petsQuantidade, FAIXAS.petsQuantidade),
    petsVacinados: bool(raw.petsVacinados),
    petsCastrados: bool(raw.petsCastrados),
    petsDetalhes: texto(raw.petsDetalhes, 300),
    observacoes: texto(raw.observacoes, 400),
  };

  if (!TIPOS_COM_ANDAR.includes(lar.tipoMoradia)) lar.andar = null;
  if (lar.quintal !== 'SIM') {
    lar.quintalTamanho = '';
    lar.quintalFechamento = '';
    lar.quintalAreaCoberta = false;
  }
  if (lar.outrosAnimais !== 'SIM') {
    lar.pets = [];
    lar.petsQuantidade = null;
    lar.petsVacinados = false;
    lar.petsCastrados = false;
    lar.petsDetalhes = '';
  }
  return lar;
}

export function isHomeProfileEmpty(lar) {
  const atual = normalizeHomeProfile(lar);
  const vazioPadrao = emptyHomeProfile();
  return Object.keys(vazioPadrao).every((chave) => JSON.stringify(atual[chave]) === JSON.stringify(vazioPadrao[chave]));
}

/* ------------------------------------------------------- formulário <-> objeto */

/** Lê os campos `lar_*` de um <form> numa estrutura plana (checkbox vira boolean). */
export function flattenHomeForm(form) {
  const plano = {};
  for (const el of form?.elements ?? []) {
    if (!el.name?.startsWith(HOME_FIELD_PREFIX)) continue;
    plano[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  }
  return plano;
}

/** Indica se uma estrutura plana (ex.: rascunho do formulário) contém campos do lar. */
export function hasHomeFields(plano = {}) {
  return Object.keys(plano).some((chave) => chave.startsWith(HOME_FIELD_PREFIX));
}

/** Converte a estrutura plana `lar_*` (formulário ou rascunho) no objeto normalizado. */
export function homeProfileFromFlat(plano = {}) {
  const get = (campo) => plano[HOME_FIELD_PREFIX + campo];
  return normalizeHomeProfile({
    tipoMoradia: get('tipoMoradia'),
    regime: get('regime'),
    permiteAnimais: get('permiteAnimais'),
    andar: get('andar'),
    quintal: get('quintal'),
    quintalTamanho: get('quintalTamanho'),
    quintalFechamento: get('quintalFechamento'),
    quintalAreaCoberta: get('quintalAreaCoberta'),
    protecaoJanelas: get('protecaoJanelas'),
    moradores: get('moradores'),
    temCriancas: get('temCriancas'),
    presencaEmCasa: get('presencaEmCasa'),
    ondeVaiFicar: get('ondeVaiFicar'),
    outrosAnimais: get('outrosAnimais'),
    pets: TIPOS_PET.map(([v]) => v).filter((v) => bool(get(`pet_${v}`))),
    petsQuantidade: get('petsQuantidade'),
    petsVacinados: get('petsVacinados'),
    petsCastrados: get('petsCastrados'),
    petsDetalhes: get('petsDetalhes'),
    observacoes: get('observacoes'),
  });
}

/**
 * Valida a estrutura plana do formulário. Só considera os campos que estão visíveis
 * (ex.: o andar só vale para apartamento/kitnet), para não barrar o envio por causa de
 * um valor esquecido num campo escondido.
 */
export function validateHomeFlat(plano = {}) {
  const get = (campo) => plano[HOME_FIELD_PREFIX + campo];
  const checarFaixa = (campo) => {
    const valor = get(campo);
    if (vazio(valor) || String(valor).trim() === '') return;
    if (inteiroNaFaixa(valor, FAIXAS[campo]) === null) {
      throw new ValidationError('VALIDATION_RANGE', FAIXAS[campo].mensagem, HOME_FIELD_PREFIX + campo);
    }
  };

  if (TIPOS_COM_ANDAR.includes(get('tipoMoradia'))) checarFaixa('andar');
  checarFaixa('moradores');

  if (get('outrosAnimais') === 'SIM') {
    const algumTipo = TIPOS_PET.some(([v]) => bool(get(`pet_${v}`)));
    if (!algumTipo) {
      throw new ValidationError('VALIDATION_REQUIRED', 'Marque quais tipos de animais vivem com você.', `${HOME_FIELD_PREFIX}outrosAnimais`);
    }
    checarFaixa('petsQuantidade');
  }
}

/**
 * Valida e devolve o objeto pronto para salvar. Retorna `null` quando nada foi
 * preenchido (assim o banco não guarda um objeto vazio).
 */
export function readHomeProfile(form) {
  const plano = flattenHomeForm(form);
  validateHomeFlat(plano);
  const lar = homeProfileFromFlat(plano);
  return isHomeProfileEmpty(lar) ? null : { versao: HOME_PROFILE_VERSION, ...lar };
}

/* ----------------------------------------------------------------- exibição */

const CURTO = {
  regime: { PROPRIA: 'Moradia própria', ALUGADA: 'Moradia alugada', CEDIDA: 'Moradia cedida' },
  permite: { SIM: 'Permite animais', NAO: 'Não permite animais', NAO_SEI: 'Permissão de animais a confirmar' },
  fechamento: { MURO: 'murado', GRADE_TELA: 'cercado com grade/tela', PARCIAL: 'parcialmente fechado', ABERTO: 'aberto' },
  tamanho: { PEQUENO: 'pequeno', MEDIO: 'médio', GRANDE: 'grande' },
  janelas: {
    TODAS: 'Janelas e sacadas protegidas',
    PARCIAL: 'Janelas parcialmente protegidas',
    NENHUMA: 'Janelas sem proteção',
    INSTALAR: 'Vai instalar telas/grades',
  },
  presenca: { SEMPRE: 'Sempre há alguém em casa', PARCIAL: 'Casa vazia por parte do dia', POUCA: 'Casa vazia a maior parte do dia' },
  onde: { DENTRO: 'Ficará dentro de casa', DENTRO_FORA: 'Ficará dentro e na área externa', FORA: 'Ficará só na área externa' },
};

/** Lista de frases curtas para exibir como "chips" (perfil do usuário e painel da ONG). */
export function homeProfileSummary(raw) {
  const lar = normalizeHomeProfile(raw);
  if (isHomeProfileEmpty(lar)) return [];
  const itens = [];

  if (lar.tipoMoradia) {
    const base = rotulo(TIPOS_MORADIA, lar.tipoMoradia);
    itens.push(lar.andar !== null ? `${base} • ${lar.andar === 0 ? 'térreo' : `${lar.andar}º andar`}` : base);
  }
  if (lar.regime) itens.push(CURTO.regime[lar.regime]);
  if (lar.permiteAnimais) itens.push(CURTO.permite[lar.permiteAnimais]);

  if (lar.quintal === 'NAO') itens.push('Sem quintal');
  if (lar.quintal === 'SIM') {
    const partes = ['Quintal', CURTO.tamanho[lar.quintalTamanho], CURTO.fechamento[lar.quintalFechamento]].filter(Boolean);
    itens.push(partes.join(' '));
    if (lar.quintalAreaCoberta) itens.push('Área coberta para o animal');
  }

  if (lar.protecaoJanelas) itens.push(CURTO.janelas[lar.protecaoJanelas]);
  if (lar.moradores) itens.push(lar.moradores === 1 ? '1 morador' : `${lar.moradores} moradores`);
  if (lar.temCriancas) itens.push('Crianças em casa');
  if (lar.presencaEmCasa) itens.push(CURTO.presenca[lar.presencaEmCasa]);
  if (lar.ondeVaiFicar) itens.push(CURTO.onde[lar.ondeVaiFicar]);

  if (lar.outrosAnimais === 'NAO') itens.push('Sem outros animais');
  if (lar.outrosAnimais === 'SIM') itens.push(descricaoOutrosAnimais(lar) || 'Tem outros animais');

  return itens;
}

/** Texto como "Cães e gatos (3) • vacinados • castrados" para pré-preencher a ficha de adoção. */
export function descricaoOutrosAnimais(raw) {
  const lar = normalizeHomeProfile(raw);
  if (lar.outrosAnimais !== 'SIM') return '';
  const tipos = lar.pets.map((v) => rotulo(TIPOS_PET, v).toLowerCase());
  const lista = tipos.length > 1 ? `${tipos.slice(0, -1).join(', ')} e ${tipos.at(-1)}` : tipos[0] || '';
  const partes = [
    lista ? `${lista[0].toUpperCase()}${lista.slice(1)}${lar.petsQuantidade ? ` (${lar.petsQuantidade})` : ''}` : '',
    lar.petsVacinados ? 'vacinados' : '',
    lar.petsCastrados ? 'castrados' : '',
    lar.petsDetalhes,
  ].filter(Boolean);
  return partes.join(' • ').slice(0, 400);
}

/** Converte o tipo de moradia do perfil para o `residencia` da ficha de adoção. */
export function residenciaDoLar(raw) {
  const { tipoMoradia } = normalizeHomeProfile(raw);
  if (['CASA', 'SOBRADO', 'CASA_CONDOMINIO'].includes(tipoMoradia)) return 'CASA';
  if (['APARTAMENTO', 'KITNET'].includes(tipoMoradia)) return 'APARTAMENTO';
  if (tipoMoradia === 'CHACARA') return 'CHACARA';
  return '';
}