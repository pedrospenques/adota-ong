import { TIPOS_PET, normalizeHomeProfile, isHomeProfileEmpty } from './home-profile.js';

/**
 * Requisitos do animal para o lar ("com que tipo de casa ele combina").
 *
 * Os códigos são propositalmente os mesmos do perfil do lar (home-profile.js):
 * DENTRO / DENTRO_FORA / FORA, CAES / GATOS / AVES / OUTROS etc. Assim a comparação entre
 * animal e adotante é direta. Salvo em `animais.requisitos_lar` (jsonb); campos do formulário
 * usam o prefixo `req_`.
 */

export const REQ_FIELD_PREFIX = 'req_';
export const REQ_VERSION = 1;

export const REQ_APARTAMENTO = [
  ['SIM', 'Sim, se adapta bem'],
  ['NAO', 'Não, precisa de mais espaço'],
];
export const REQ_QUINTAL = [
  ['NAO', 'Dispensa quintal'],
  ['DESEJAVEL', 'Prefere ter quintal'],
  ['OBRIGATORIO', 'Precisa de quintal'],
];
export const REQ_CRIANCAS = [
  ['SIM', 'Convive bem'],
  ['SUPERVISAO', 'Só com supervisão (crianças maiores)'],
  ['NAO', 'Não indicado para casas com crianças'],
];
export const REQ_OUTROS_ANIMAIS = [
  ['SIM', 'Convive bem'],
  ['SELETIVO', 'Convive com alguns (apresentação gradual)'],
  ['NAO', 'Deve ser o único animal da casa'],
];
export const REQ_COMPANHIA = [
  ['BAIXA', 'Fica bem sozinho(a) boa parte do dia'],
  ['MEDIA', 'Aguenta algumas horas sozinho(a)'],
  ['ALTA', 'Precisa de alguém por perto quase sempre'],
];
export const REQ_ONDE_VIVE = [
  ['DENTRO', 'Só dentro de casa'],
  ['DENTRO_FORA', 'Dentro de casa e na área externa'],
  ['FORA', 'Acostumado(a) à área externa'],
];
export const REQ_ENERGIA = [
  ['BAIXA', 'Calmo(a)'],
  ['MEDIA', 'Moderado(a)'],
  ['ALTA', 'Muito ativo(a)'],
];

const APARTAMENTOS = ['APARTAMENTO', 'KITNET'];
const pick = (valor, opcoes) => (opcoes.some(([v]) => v === valor) ? valor : '');
const bool = (valor) => valor === true || valor === 'on' || valor === 'true';
const texto = (valor, max) => String(valor ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const rotuloPet = (codigo) => (TIPOS_PET.find(([v]) => v === codigo)?.[1] ?? codigo).toLowerCase();
const lista = (itens) => (itens.length > 1 ? `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}` : itens[0] ?? '');

export function emptyAnimalRequirements() {
  return {
    apartamento: '',
    quintal: '',
    exigeQuintalFechado: false,
    exigeTelaJanelas: false,
    criancas: '',
    outrosAnimais: '',
    convivePets: [],
    companhia: '',
    ondeVive: '',
    energia: '',
    observacoes: '',
  };
}

/** Aceita qualquer valor (banco ou formulário), descarta o inválido e zera campos dependentes. */
export function normalizeAnimalRequirements(raw) {
  const base = emptyAnimalRequirements();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const req = {
    ...base,
    apartamento: pick(raw.apartamento, REQ_APARTAMENTO),
    quintal: pick(raw.quintal, REQ_QUINTAL),
    exigeQuintalFechado: bool(raw.exigeQuintalFechado),
    exigeTelaJanelas: bool(raw.exigeTelaJanelas),
    criancas: pick(raw.criancas, REQ_CRIANCAS),
    outrosAnimais: pick(raw.outrosAnimais, REQ_OUTROS_ANIMAIS),
    convivePets: Array.isArray(raw.convivePets) ? TIPOS_PET.map(([v]) => v).filter((v) => raw.convivePets.includes(v)) : [],
    companhia: pick(raw.companhia, REQ_COMPANHIA),
    ondeVive: pick(raw.ondeVive, REQ_ONDE_VIVE),
    energia: pick(raw.energia, REQ_ENERGIA),
    observacoes: texto(raw.observacoes, 300),
  };

  if (!['DESEJAVEL', 'OBRIGATORIO'].includes(req.quintal)) req.exigeQuintalFechado = false;
  if (!['SIM', 'SELETIVO'].includes(req.outrosAnimais)) req.convivePets = [];
  return req;
}

export function isAnimalRequirementsEmpty(raw) {
  const req = normalizeAnimalRequirements(raw);
  const vazio = emptyAnimalRequirements();
  return Object.keys(vazio).every((chave) => JSON.stringify(req[chave]) === JSON.stringify(vazio[chave]));
}

/* ------------------------------------------------------- formulário <-> objeto */

export function flattenRequirementsForm(form) {
  const plano = {};
  for (const el of form?.elements ?? []) {
    if (!el.name?.startsWith(REQ_FIELD_PREFIX)) continue;
    plano[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  }
  return plano;
}

export function hasRequirementFields(plano = {}) {
  return Object.keys(plano).some((chave) => chave.startsWith(REQ_FIELD_PREFIX));
}

export function animalRequirementsFromFlat(plano = {}) {
  const get = (campo) => plano[REQ_FIELD_PREFIX + campo];
  return normalizeAnimalRequirements({
    apartamento: get('apartamento'),
    quintal: get('quintal'),
    exigeQuintalFechado: get('exigeQuintalFechado'),
    exigeTelaJanelas: get('exigeTelaJanelas'),
    criancas: get('criancas'),
    outrosAnimais: get('outrosAnimais'),
    convivePets: TIPOS_PET.map(([v]) => v).filter((v) => bool(get(`pet_${v}`))),
    companhia: get('companhia'),
    ondeVive: get('ondeVive'),
    energia: get('energia'),
    observacoes: get('observacoes'),
  });
}

/** Lê o formulário do animal e devolve o objeto para salvar, ou `null` se nada foi preenchido. */
export function readAnimalRequirements(form) {
  const req = animalRequirementsFromFlat(flattenRequirementsForm(form));
  return isAnimalRequirementsEmpty(req) ? null : { versao: REQ_VERSION, ...req };
}

/* ------------------------------------------------------------------- resumo */

/** Frases curtas (chips) com o que o animal precisa/oferece. */
export function animalRequirementsSummary(raw) {
  const req = normalizeAnimalRequirements(raw);
  const itens = [];
  if (req.apartamento === 'SIM') itens.push('Se adapta a apartamento');
  if (req.apartamento === 'NAO') itens.push('Não indicado para apartamento');
  if (req.quintal === 'NAO') itens.push('Dispensa quintal');
  if (req.quintal === 'DESEJAVEL') itens.push(req.exigeQuintalFechado ? 'Prefere quintal fechado' : 'Prefere quintal');
  if (req.quintal === 'OBRIGATORIO') itens.push(req.exigeQuintalFechado ? 'Precisa de quintal fechado' : 'Precisa de quintal');
  if (req.exigeTelaJanelas) itens.push('Exige telas/grades nas janelas');
  if (req.criancas === 'SIM') itens.push('Convive com crianças');
  if (req.criancas === 'SUPERVISAO') itens.push('Crianças só com supervisão');
  if (req.criancas === 'NAO') itens.push('Sem crianças em casa');
  if (req.outrosAnimais === 'SIM') {
    itens.push(req.convivePets.length ? `Convive com ${lista(req.convivePets.map(rotuloPet))}` : 'Convive com outros animais');
  }
  if (req.outrosAnimais === 'SELETIVO') itens.push('Convive só com alguns animais');
  if (req.outrosAnimais === 'NAO') itens.push('Deve ser o único animal');
  if (req.companhia === 'BAIXA') itens.push('Fica bem sozinho(a)');
  if (req.companhia === 'MEDIA') itens.push('Aguenta algumas horas sozinho(a)');
  if (req.companhia === 'ALTA') itens.push('Precisa de companhia');
  if (req.ondeVive === 'DENTRO') itens.push('Vive dentro de casa');
  if (req.ondeVive === 'DENTRO_FORA') itens.push('Dentro e área externa');
  if (req.ondeVive === 'FORA') itens.push('Acostumado(a) à área externa');
  if (req.energia) itens.push({ BAIXA: 'Energia baixa', MEDIA: 'Energia moderada', ALTA: 'Muito ativo(a)' }[req.energia]);
  return itens;
}

/* ------------------------------------------------- filtros por característica */

/**
 * Um seletor do catálogo para CADA característica cadastrada no animal. `testa(requisitos, valor)` diz se
 * o animal atende à opção escolhida. Animal sem requisitos cadastrados nunca passa por estes filtros.
 */
export const FILTROS_REQUISITOS = [
  {
    chave: 'apartamento', rotulo: 'Apartamento',
    opcoes: [['SIM', 'Se adapta a apartamento']],
    testa: (r) => r.apartamento === 'SIM',
  },
  {
    chave: 'quintal', rotulo: 'Quintal',
    opcoes: [['DISPENSA', 'Dispensa quintal'], ['ABERTO', 'Aceita quintal sem fechamento total']],
    testa: (r, v) => (v === 'DISPENSA' ? r.quintal === 'NAO' : r.quintal === 'NAO' || (r.quintal !== '' && !r.exigeQuintalFechado)),
  },
  {
    chave: 'telas', rotulo: 'Telas nas janelas',
    opcoes: [['DISPENSA', 'Não exige tela ou grade']],
    testa: (r) => !r.exigeTelaJanelas,
  },
  {
    chave: 'criancas', rotulo: 'Crianças',
    opcoes: [['SIM', 'Convive com crianças'], ['SUPERVISAO', 'Convive, ao menos com supervisão']],
    testa: (r, v) => (v === 'SIM' ? r.criancas === 'SIM' : ['SIM', 'SUPERVISAO'].includes(r.criancas)),
  },
  {
    chave: 'outrosAnimais', rotulo: 'Outros animais',
    opcoes: [['SIM', 'Convive com outros animais'], ['CAES', 'Já avaliado(a) com cães'], ['GATOS', 'Já avaliado(a) com gatos']],
    testa: (r, v) => (v === 'SIM'
      ? r.outrosAnimais === 'SIM'
      : ['SIM', 'SELETIVO'].includes(r.outrosAnimais) && r.convivePets.includes(v)),
  },
  {
    chave: 'companhia', rotulo: 'Tempo sozinho(a)',
    opcoes: [['BAIXA', 'Fica bem sozinho(a)'], ['ATE_MEDIA', 'Aguenta algumas horas sozinho(a)']],
    testa: (r, v) => (v === 'BAIXA' ? r.companhia === 'BAIXA' : ['BAIXA', 'MEDIA'].includes(r.companhia)),
  },
  {
    chave: 'ondeVive', rotulo: 'Onde vive',
    opcoes: REQ_ONDE_VIVE,
    testa: (r, v) => r.ondeVive === v,
  },
  {
    chave: 'energia', rotulo: 'Energia',
    opcoes: [['BAIXA', 'Calmo(a)'], ['MEDIA', 'Moderado(a)'], ['ALTA', 'Muito ativo(a)']],
    testa: (r, v) => r.energia === v,
  },
];

/**
 * `selecao` é `{ chave: valor }` (valor vazio = indiferente). O animal precisa atender a TODAS as escolhas.
 * Chaves ou valores desconhecidos são ignorados; animal sem requisitos cadastrados não passa.
 */
export function animalHasFeatures(animal, selecao = {}) {
  const ativas = Object.entries(selecao ?? {})
    .map(([chave, valor]) => [FILTROS_REQUISITOS.find((f) => f.chave === chave), valor])
    .filter(([filtro, valor]) => filtro && valor && filtro.opcoes.some(([v]) => v === valor));
  if (!ativas.length) return true;

  const req = normalizeAnimalRequirements(animal?.requisitos_lar);
  if (isAnimalRequirementsEmpty(req)) return false;
  return ativas.every(([filtro, valor]) => filtro.testa(req, valor) === true);
}

/** Quantos filtros de característica estão ativos. */
export function countActiveFeatureFilters(selecao = {}) {
  return Object.values(selecao ?? {}).filter(Boolean).length;
}

/* ------------------------------------------------- compatibilidade animal x lar */

export const NIVEL = {
  COMPATIVEL: 'COMPATIVEL',
  ATENCAO: 'ATENCAO',
  INCOMPATIVEL: 'INCOMPATIVEL',
  INDEFINIDO: 'INDEFINIDO', // o animal não tem requisitos cadastrados, ou não há o que comparar
  SEM_PERFIL: 'SEM_PERFIL', // o usuário ainda não preencheu "Como é o seu lar"
};

/**
 * Compara os requisitos do animal com o perfil do lar, regra por regra.
 * Retorna `{ nivel, motivos: [{ tipo: 'ok' | 'atencao' | 'bloqueio', texto, geral? }], avaliados }`.
 *
 * Só entram na conta as regras em que os DOIS lados responderam. Uma resposta ausente nunca
 * vira "compatível" nem "incompatível" por suposição. `avaliados` diz em quantos critérios a
 * conclusão se baseia.
 */
export function evaluateAnimalMatch(animal, rawLar) {
  const req = normalizeAnimalRequirements(animal?.requisitos_lar);
  if (isAnimalRequirementsEmpty(req)) return { nivel: NIVEL.INDEFINIDO, motivos: [], avaliados: 0 };

  const lar = normalizeHomeProfile(rawLar);
  if (isHomeProfileEmpty(lar)) return { nivel: NIVEL.SEM_PERFIL, motivos: [], avaliados: 0 };

  const motivos = [];
  const ok = (texto) => motivos.push({ tipo: 'ok', texto });
  const atencao = (texto, extra = {}) => motivos.push({ tipo: 'atencao', texto, ...extra });
  const bloqueio = (texto, extra = {}) => motivos.push({ tipo: 'bloqueio', texto, ...extra });
  const emApartamento = APARTAMENTOS.includes(lar.tipoMoradia);

  // Regra geral, vale para qualquer animal.
  if (lar.permiteAnimais === 'NAO') bloqueio('Sua moradia não permite animais.', { geral: true });
  else if (lar.permiteAnimais === 'NAO_SEI') atencao('Confirme se o contrato, o condomínio ou o proprietário permitem animais.', { geral: true });

  // Apartamento
  if (req.apartamento && emApartamento) {
    if (req.apartamento === 'SIM') ok('Se adapta bem a apartamento, como a sua moradia.');
    else bloqueio('Não se adapta a apartamento e a sua moradia é um apartamento.');
  }

  // Quintal
  if (req.quintal && lar.quintal === 'NAO') {
    if (req.quintal === 'OBRIGATORIO') bloqueio('Precisa de quintal e você não tem.');
    else if (req.quintal === 'DESEJAVEL') atencao('Prefere ter quintal; será preciso compensar com passeios e brincadeiras.');
    else ok('Dispensa quintal, como a sua casa.');
  }
  if (req.quintal && req.quintal !== 'NAO' && lar.quintal === 'SIM') {
    ok('Você tem o quintal de que ele(a) precisa.');
    if (req.exigeQuintalFechado) {
      if (['MURO', 'GRADE_TELA'].includes(lar.quintalFechamento)) ok('Seu quintal é fechado, como o animal exige.');
      else if (lar.quintalFechamento === 'PARCIAL') atencao('O quintal precisa ser totalmente fechado e o seu é só parcialmente fechado.');
      else if (lar.quintalFechamento === 'ABERTO') bloqueio('O quintal precisa ser fechado e o seu é aberto.');
      else atencao('Confirme se o seu quintal é totalmente fechado (muro, grade ou tela).');
    }
  }

  // Telas e grades
  if (req.exigeTelaJanelas) {
    if (lar.protecaoJanelas === 'TODAS') ok('Suas janelas e sacadas já têm tela ou grade, como o animal exige.');
    else if (lar.protecaoJanelas === 'INSTALAR') atencao('Instale tela ou grade em todas as janelas e sacadas antes da adoção.');
    else if (['PARCIAL', 'NENHUMA'].includes(lar.protecaoJanelas)) {
      bloqueio('Exige todas as janelas e sacadas protegidas com tela ou grade, e as suas não estão.');
    } else atencao('Este animal exige tela ou grade em todas as janelas e sacadas; informe como é a sua casa.');
  }

  // Crianças
  if (req.criancas && lar.temCriancas) {
    if (req.criancas === 'SIM') ok('Convive bem com crianças.');
    else if (req.criancas === 'SUPERVISAO') atencao('Convive com crianças apenas com supervisão.');
    else bloqueio('Não é indicado para casas com crianças.');
  }

  // Outros animais
  if (req.outrosAnimais && lar.outrosAnimais === 'SIM') {
    if (req.outrosAnimais === 'NAO') bloqueio('Precisa ser o único animal da casa.');
    else {
      const naoAvaliados = req.convivePets.length ? lar.pets.filter((p) => !req.convivePets.includes(p)) : [];
      if (req.outrosAnimais === 'SELETIVO') atencao('Convive só com alguns animais; a apresentação deve ser gradual.');
      else if (naoAvaliados.length) atencao(`Ainda não foi avaliado(a) com ${lista(naoAvaliados.map(rotuloPet))}.`);
      else ok('Convive bem com outros animais, como na sua casa.');
    }
  } else if (req.outrosAnimais === 'NAO' && lar.outrosAnimais === 'NAO') {
    ok('Prefere ser o único animal, como na sua casa.');
  }

  // Tempo sozinho
  if (req.companhia && lar.presencaEmCasa) {
    const tabela = {
      ALTA: { SEMPRE: 'ok', PARCIAL: 'atencao', POUCA: 'bloqueio' },
      MEDIA: { SEMPRE: 'ok', PARCIAL: 'ok', POUCA: 'atencao' },
      BAIXA: { SEMPRE: 'ok', PARCIAL: 'ok', POUCA: 'ok' },
    }[req.companhia][lar.presencaEmCasa];
    if (tabela === 'ok') ok('A rotina da sua casa combina com o tempo que ele(a) fica sozinho(a).');
    if (tabela === 'atencao') atencao('Ele(a) precisa de mais companhia do que a sua rotina costuma permitir.');
    if (tabela === 'bloqueio') bloqueio('Precisa de alguém por perto quase sempre e a sua casa fica vazia a maior parte do dia.');
  }

  // Onde vive
  if (req.ondeVive && lar.ondeVaiFicar) {
    if (req.ondeVive === 'DENTRO') {
      if (lar.ondeVaiFicar === 'DENTRO') ok('Vai viver dentro de casa, como precisa.');
      else if (lar.ondeVaiFicar === 'DENTRO_FORA') atencao('Precisa viver dentro de casa; a área externa só com supervisão.');
      else bloqueio('Precisa viver dentro de casa e você pretende deixá-lo(a) só na área externa.');
    } else if (req.ondeVive === 'DENTRO_FORA') {
      if (lar.ondeVaiFicar === 'FORA') atencao('Precisa também do convívio dentro de casa.');
      else ok('O ambiente em que ficará combina com o que ele(a) precisa.');
    } else if (lar.ondeVaiFicar === 'DENTRO') {
      atencao('É acostumado(a) à área externa; vai precisar de adaptação e de espaço.');
    } else ok('O ambiente em que ficará combina com o que ele(a) está acostumado(a).');
  }

  // Energia
  if (req.energia === 'ALTA') {
    const espacoBom = lar.quintal === 'SIM' && ['MEDIO', 'GRANDE'].includes(lar.quintalTamanho);
    if (espacoBom) ok('Muito ativo(a): o seu quintal ajuda a gastar energia.');
    else if (emApartamento || lar.quintal === 'NAO') atencao('Muito ativo(a): vai precisar de passeios e brincadeiras todos os dias.');
  }

  // Porte x espaço
  if (animal?.porte === 'PORTE_GRANDE') {
    if (emApartamento) atencao('Animal de grande porte em apartamento: exige espaço e passeios diários.');
    else if (lar.quintal === 'SIM' && lar.quintalTamanho === 'PEQUENO') atencao('Animal de grande porte e quintal pequeno.');
  }

  const avaliados = motivos.filter((m) => !m.geral).length;
  let nivel = NIVEL.COMPATIVEL;
  if (motivos.some((m) => m.tipo === 'bloqueio')) nivel = NIVEL.INCOMPATIVEL;
  else if (motivos.some((m) => m.tipo === 'atencao')) nivel = NIVEL.ATENCAO;
  else if (avaliados === 0) nivel = NIVEL.INDEFINIDO;

  return { nivel, motivos, avaliados };
}

/** Aplica o filtro "Combina com o meu lar": 'ALL' | 'COMPATIVEL' | 'ATENCAO'. */
export function passesHomeFilter(animal, rawLar, modo = 'ALL') {
  if (modo === 'ALL') return true;
  const { nivel } = evaluateAnimalMatch(animal, rawLar);
  if (modo === 'COMPATIVEL') return nivel === NIVEL.COMPATIVEL;
  if (modo === 'ATENCAO') return nivel === NIVEL.COMPATIVEL || nivel === NIVEL.ATENCAO;
  return true;
}

/** `true` se os dois requisitos são equivalentes (usado para só gravar quando algo mudou). */
export function sameAnimalRequirements(a, b) {
  return JSON.stringify(normalizeAnimalRequirements(a)) === JSON.stringify(normalizeAnimalRequirements(b));
}