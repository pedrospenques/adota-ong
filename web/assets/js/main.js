import {
  signUp, signIn, signOut, requestPasswordReset, updatePassword, resendConfirmation,
  getSession, getCurrentProfile, onAuthStateChange,
} from './auth.js';
import { getSupabase } from './supabase.js';
import { escapeHtml } from './utils/escape-html.js';
import { formatBRL, formatDate } from './utils/formatters.js';
import { sanitizeExternalUrl, getQueryParam } from './utils/url.js';
import {
  IMAGE_BUCKET, removeImageFile, resolveImageUrl, selectedImageFile, uploadImageFile,
} from './utils/storage-images.js';
import { AppError, toAppError, userMessage } from './utils/errors.js';
import { maskCpf, maskPhone, parseLocaleNumber, submitButton } from './ui/form-controls.js';
import { preserveDialogElement, setDialogBusy } from './ui/dialog-state.js';
import { createLatestRequestGuard, isCurrentAfter, mergeCepSuggestion } from './utils/address-suggestions.js';
import {
  fetchEstados, fetchCidades, fetchCep, fetchCepPorEndereco, reverseGeocode, searchAddress,
  maskCep, composeAddress, normalizeAddress,
} from './utils/location.js';
import { gerarPayloadPix, baixarConviteCalendario } from './utils/pix.js';
import { WHATSAPP_ONG_PADRAO, linkWhatsApp, linkWhatsAppAdocao } from './utils/whatsapp.js';
import {
  ValidationError, validateAnimalInput, validateCampaignInput, validateDonationInput, validateEventInput,
  validateMapPointInput, validatePartnerAdInput, validatePartnerInput, validateProfileInput, validateSignupInput, validatePassword, todayIso,
} from './domain/validation.js';
import {
  emptyHomeProfile, normalizeHomeProfile, readHomeProfile, hasHomeFields, homeProfileFromFlat, homeProfileSummary,
  descricaoOutrosAnimais, residenciaDoLar, isHomeProfileEmpty,
  TIPOS_MORADIA, TIPOS_COM_ANDAR, REGIMES_MORADIA, PERMITE_ANIMAIS, SIM_NAO, QUINTAL_TAMANHOS, QUINTAL_FECHAMENTOS,
  PROTECAO_JANELAS, PRESENCA_EM_CASA, ONDE_VAI_FICAR, TIPOS_PET,
} from './domain/home-profile.js';

import {
  listarAnimais, obterAnimalPorId, cadastrarAnimalRapido, atualizarAnimal, atualizarRequisitosAnimal,
  salvarFotoAnimal, excluirAnimal, atualizarStatusAnimal,
} from './data/animals.js';
import {
  normalizeAnimalRequirements, readAnimalRequirements, hasRequirementFields, animalRequirementsFromFlat,
  animalRequirementsSummary, sameAnimalRequirements, evaluateAnimalMatch, passesHomeFilter, animalHasFeatures, countActiveFeatureFilters, FILTROS_REQUISITOS, NIVEL,
  REQ_APARTAMENTO, REQ_QUINTAL, REQ_CRIANCAS, REQ_OUTROS_ANIMAIS, REQ_COMPANHIA, REQ_ONDE_VIVE, REQ_ENERGIA,
} from './domain/animal-requirements.js';
import { listarCampanhas, obterCampanhaPorId, cadastrarCampanha, atualizarCampanha, atualizarStatusCampanha, excluirCampanha } from './data/campaigns.js';
import {
  listarFeedPublico, listarMinhasDoacoes, listarDoacoesAdmin,
  registrarComprovantePix, confirmarDoacao, rejeitarDoacao,
} from './data/donations.js';
import {
  candidatarAdocao, listarMinhasAdocoes, listarAdocoesAdmin, atualizarStatusAdocao, cancelarMinhaAdocao,
} from './data/adoptions.js';
import {
  listarEventos, obterEventoPorId, cadastrarEvento, atualizarEvento, excluirEvento,
  listarMinhasInscricoes, inscreverEmEvento, cancelarInscricaoEvento,
} from './data/events.js';
import {
  listarParceiros, listarParceirosAdmin, obterParceiroPorId, cadastrarParceiro,
  atualizarParceiro, atualizarStatusParceiro, excluirParceiro,
} from './data/partners.js';
import {
  listarPontosMapa, obterPontoMapaPorId, cadastrarPontoMapa, atualizarPontoMapa, atualizarStatusPontoMapa, excluirPontoMapa,
} from './data/map-points.js';
import {
  listarMeusAnuncios, obterAnuncioParceiroPorId, cadastrarAnuncioParceiro, atualizarAnuncioParceiro,
  alternarStatusAnuncioParceiro, excluirAnuncioParceiro,
} from './data/partner-ads.js';
import { obterPerfilAtual, atualizarPerfil, atualizarLar } from './data/profile.js';
import { listarUsuariosAdmin, atualizarTipoUsuarioAdmin } from './data/users.js';
import { ESTATUTO } from './data/statute.js';
import QRCode from 'https://esm.sh/qrcode@1.5.4';

const app = document.querySelector('#app');
// TODO: religar quando a chave PIX real da ONG estiver configurada.
const PIX_ATIVO = true;
const VIEWS_VALIDAS = new Set([
  'home', 'animais', 'campanhas', 'parceiros', 'eventos', 'mapa', 'estatuto',
  'perfil', 'admin', 'area-parceiro', 'login', 'cadastro', 'recuperar-senha', 'redefinir-senha',
]);
const state = {
  activeTab: 'home',
  modal: null,
  dialog: null,
  animalPhotoIndex: 0,
  copied: false,
  animalFilters: filtrosAnimaisPadrao(),
  pix: { selectedAmount: 50, customAmount: '', tab: 'QR', submitted: false },
  adoption: { possuiOutrosAnimais: false, submittedId: null },
  mapType: 'ALL',
  mapPointId: null,
  profileEditing: false,
  adminTab: 'ADOCOES',
  showAddAnimal: false,
  editingAnimalId: null,
  showAddCampanha: false,
  editingCampanhaId: null,
  adminCampaignForm: emptyAdminCampaignForm(),
  showAddMapPoint: false,
  editingMapPointId: null,
  mapPointForm: { latitude: null, longitude: null },
  location: { estados: [], cidadesPorUf: {}, loadingEstados: false, loadingCidades: {}, erro: '' },
  locationModal: null,
  locationFormDrafts: {},
  locationMap: null,
  formDrafts: {},
  showAddEvento: false,
  editingEventoId: null,
  showAddParceiro: false,
  editingParceiroId: null,
  showAddPartnerAd: false,
  editingPartnerAdId: null,
  partnerAdForm: emptyPartnerAdForm(),
  session: null,
  profile: null,
  authLoaded: false,
  authError: '',
  authNotice: '',
  /** E-mail aguardando confirmação: habilita o botão "Reenviar e-mail" na tela de login. */
  unconfirmedEmail: '',
  authBusy: false,
  fieldError: null,
  loginDraft: { email: '', password: '' },
  pendingAction: null,
  editingRecords: { animal: null, campanha: null, evento: null, parceiro: null, mapPoint: null, partnerAd: null, profile: null },
  mutationBusy: {},
  cache: { animalDetalhes: {} },
  loading: {},
  errors: {},
};

const cepRequestGuards = new WeakMap();
let lastRenderedModalKey = '';
let modalReturnFocus = null;
let lastRenderedDialog = null;
let lastRenderedDialogElement = null;

function cepRequestGuardFor(form) {
  if (!cepRequestGuards.has(form)) cepRequestGuards.set(form, createLatestRequestGuard());
  return cepRequestGuards.get(form);
}

/* ---------------------------------------------------------------- helpers */

function emptyAdminCampaignForm() {
  return { titulo: '', valorMeta: '', foto: '', chavePix: '', nomeFavorecidoPix: '', historia: '', diagnostico: '' };
}

function emptyPartnerAdForm() {
  return { titulo: '', descricao: '', imagemUrl: '', categoria: '', telefone: '', linkExterno: '', ativo: true };
}

function ic(nome) {
  const paths = {
    add: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M9 14l-4-4 4-4"/><path d="M5 10h8a6 6 0 0 1 0 12h-1"/>',
    block: '<circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/>',
    calendar: '<path d="M8 3v4M16 3v4"/><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16"/>',
    check: '<path d="M5 12l4 4L19 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    copy: '<rect x="8" y="8" width="10" height="12" rx="2"/><path d="M6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    delete: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    edit: '<path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="M13 7l4 4"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 10.6A3 3 0 0 0 13.4 13.4"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a16.4 16.4 0 0 1-3.1 4.1"/><path d="M6.6 6.6C3.6 8.4 2 12 2 12s3.5 7 10 7a10.7 10.7 0 0 0 5.4-1.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    heart: '<path d="M20.8 8.6c0 5.4-8.8 10.4-8.8 10.4S3.2 14 3.2 8.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.8 1.9z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    law: '<path d="M12 3v18M6 6h12M7 6l-4 7h8L7 6zM17 6l-4 7h8l-4-7z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 9v.01M18 15v.01"/>',
    paw: '<circle cx="7" cy="9" r="2"/><circle cx="12" cy="7" r="2"/><circle cx="17" cy="9" r="2"/><path d="M7 18c1.5-4 8.5-4 10 0 1 3-11 3-10 0z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.4 2.8a2 2 0 0 1-.6 1.8L7.6 9.6a16 16 0 0 0 6.8 6.8l1.3-1.3a2 2 0 0 1 1.8-.6l2.8.4a2 2 0 0 1 1.7 2z"/>',
    pin: '<path d="M12 21s7-5.3 7-12a7 7 0 1 0-14 0c0 6.7 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    play: '<path d="M8 5v14l11-7-11-7z"/>',
    prev: '<path d="M15 18l-6-6 6-6"/>',
    qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v6h-6v-2h4zM14 18h2v2h-2z"/>',
    next: '<path d="M9 18l6-6-6-6"/>',
    reset: '<path d="M4 4v6h6"/><path d="M20 20v-6h-6"/><path d="M5 10a7 7 0 0 1 11.9-4.9L20 8M4 16l3.1 2.9A7 7 0 0 0 19 14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>',
    share: '<path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1 1"/><path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1-1"/>',
    shop: '<path d="M4 10h16l-1-5H5l-1 5z"/><path d="M6 10v10h12V10"/><path d="M9 20v-6h6v6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    warning: '<path d="M12 3l10 18H2L12 3z"/><path d="M12 9v5M12 17h.01"/>',
  };
  const path = paths[nome];
  if (!path) return '';
  return `<svg class="ui-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function pageHeader({ title, description = '', actions = '' }) {
  return `
    <header class="page-header">
      <div class="page-header__text">
        <h1>${escapeHtml(title)}</h1>
        ${description ? `<p class="page-header__lead">${escapeHtml(description)}</p>` : ''}
      </div>
      ${actions ? `<div class="page-header__actions">${actions}</div>` : ''}
    </header>`;
}

function sectionHeader(title, actions = '') {
  return `
    <div class="section-heading">
      <h2>${escapeHtml(title)}</h2>
      ${actions}
    </div>`;
}

/** Logo do WhatsApp em SVG (currentColor), usado nos botões de contato dos parceiros. */
function icWhatsApp() {
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91C21.96 6.45 17.5 2 12.04 2zm5.8 14.19c-.24.68-1.4 1.31-1.93 1.36-.5.05-1.02.24-3.43-.75-2.9-1.19-4.76-4.15-4.9-4.34-.14-.19-1.17-1.55-1.17-2.96 0-1.4.74-2.09 1-2.38.26-.28.57-.35.76-.35h.55c.18 0 .42-.03.65.5.24.55.82 1.9.89 2.04.07.14.12.31.02.5-.1.19-.15.31-.3.48-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.35 1.46.29.15.46.13.63-.08.17-.21.72-.84.91-1.13.19-.29.38-.24.63-.15.26.1 1.63.77 1.91.91.28.14.47.21.53.33.07.12.07.68-.17 1.36z"/></svg>`;
}

const especieLabel = (v) => ({ CAO: 'Cão', GATO: 'Gato', OUTRO: 'Outro' }[v] || v);
const generoLabel = (v) => ({ MACHO: 'Macho', FEMEA: 'Fêmea', NAO_INFORMADO: 'Não informado' }[v] || 'Não informado');
const docilLabel = (v) => (v === true ? 'Sim' : v === false ? 'Não' : 'Não informado');
const porteLabel = (v) => ({ PORTE_PEQUENO: 'Pequeno', PORTE_MEDIO: 'Médio', PORTE_GRANDE: 'Grande' }[v] || v);
const statusAnimalLabel = (v) => ({ DISPONIVEL: 'Disponível', EM_TRATAMENTO: 'Em tratamento', EM_ANALISE: 'Aguardando adoção', ADOTADO: 'Adotado', INATIVO: 'Inativo' }[v] || v);
const statusCampanhaLabel = (v) => ({ ATIVA: 'Ativa', PAUSADA: 'Pausada', CONCLUIDA: 'Concluída' }[v] || v);
const statusAdocaoLabel = (v) => ({ RECEBIDO: 'Recebido', EM_ANALISE: 'Em análise', ENTREVISTA: 'Entrevista', APROVADO: 'Aprovado', FINALIZADO: 'Finalizado', REJEITADO: 'Rejeitado' }[v] || v);
const tipoEventoLabel = (v) => ({ FEIRA_ADOCAO: 'Feira de adoção', MUTIRAO_CASTRACAO: 'Mutirão de castração', BAZAR: 'Bazar', EVENTO_BENEFICENTE: 'Evento beneficente' }[v] || v);
const tipoPontoLabel = (v) => ({ ABRIGO: 'Abrigo', CLINICA: 'Clínica veterinária', PONTO_ENTREGA: 'Ponto de coleta', EVENTO: 'Evento', PETSHOP: 'Petshop parceiro', PARCEIRO: 'Empresa parceira' }[v] || v);
const tipoPontoIcone = (v) => ({ ABRIGO: 'AB', CLINICA: 'CL', PONTO_ENTREGA: 'PE', EVENTO: 'EV', PETSHOP: 'PT', PARCEIRO: 'PR' }[v] || 'PT');
const tipoPontoCor = (v) => ({ ABRIGO: '#d2603c', CLINICA: '#0d9488', PONTO_ENTREGA: '#7c3aed', EVENTO: '#e11d48', PETSHOP: '#2563eb', PARCEIRO: '#ca8a04' }[v] || '#334155');
const tipoParceiroLabel = (v) => ({ PETSHOP: 'Pet shop', CLINICA_VET: 'Clínica veterinária', ALIMENTOS: 'Alimentos', SERVICOS: 'Serviços', OUTROS: 'Outros' }[v] || v);
const tipoUsuarioLabel = (v) => ({ ADOTANTE: 'Adotante', DOADOR: 'Doador', VOLUNTARIO: 'Voluntario', PARCEIRO: 'Parceiro', ADMIN: 'Administrador' }[v] || v);
const cidadeCurta = (cidade) => String(cidade ?? '').split('-')[0].trim();
const cidadeEstadoLabel = (item = {}) => [item.cidade, item.estado].filter(Boolean).join(' - ');
const checked = (v) => (v ? 'checked' : '');
const selected = (v, esperado) => (v === esperado ? 'selected' : '');

function fotoAnimal(animal, indice = 0, options = {}) {
  const fotos = animal.animal_fotos || [];
  const foto = fotos[indice] || fotos[0];
  return imagemPublica({ storagePath: foto?.storage_path, externalUrl: foto?.url_externa, ...options });
}

function imagemPublica({
  storagePath,
  externalUrl,
  fallback = 'assets/img/placeholder-animal.svg',
} = {}) {
  const url = resolveImageUrl({
    storagePath,
    externalUrl,
    fallback,
    getPublicUrl: (path) => getSupabase().storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl,
  });
  return failedImageUrls.has(url) ? fallback : url;
}

/* Arquivos escolhidos em campos de imagem sobrevivem às renderizações (render() recria todo o DOM). */
const pendingImageFiles = new Map();
const pendingImageUrls = new Map();
const IMAGE_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function imageInputKey(input) {
  const form = input.closest('form');
  return `${form?.dataset.draftKey || form?.id || 'form'}:${input.name}`;
}

function clearAllPendingImages() {
  clearPendingImages('');
}

function clearPendingImages(prefix) {
  [...pendingImageFiles.keys()].filter((key) => !prefix || key.startsWith(`${prefix}:`)).forEach((key) => {
    pendingImageFiles.delete(key);
    const url = pendingImageUrls.get(key);
    if (url) URL.revokeObjectURL(url);
    pendingImageUrls.delete(key);
  });
}

function imageFileField({ name, label, currentUrl }) {
  return `
    <div class="image-field">
      <img class="form-image-preview" data-image-preview data-current-src="${escapeHtml(currentUrl || '')}" ${currentUrl ? `src="${escapeHtml(currentUrl)}"` : 'hidden'} alt="Pré-visualização da foto" />
      <label>
        <span class="form-label">${label}</span>
        <input name="${name}" type="file" accept="image/jpeg,image/png,image/webp" data-image-upload data-max-size="5242880" />
        <small class="form-help">JPG, PNG ou WEBP. Máximo 5 MB.</small>
        <small class="form-error" data-image-error role="alert" hidden></small>
      </label>
    </div>`;
}

function showImagePreview(input, file) {
  const preview = input.closest('.image-field')?.querySelector('[data-image-preview]');
  if (!preview) return;
  const key = imageInputKey(input);
  if (file) {
    let url = pendingImageUrls.get(key);
    if (!url) { url = URL.createObjectURL(file); pendingImageUrls.set(key, url); }
    preview.src = url;
    preview.hidden = false;
  } else if (preview.dataset.currentSrc) {
    preview.src = preview.dataset.currentSrc;
  } else {
    preview.removeAttribute('src');
    preview.hidden = true;
  }
}

function setImageError(input, message) {
  const box = input.closest('.image-field')?.querySelector('[data-image-error]');
  if (!box) return;
  box.textContent = message || '';
  box.hidden = !message;
}

function restorePendingImages() {
  const present = new Set([...document.querySelectorAll('input[data-image-upload]')].map(imageInputKey));
  [...pendingImageFiles.keys()].filter((key) => !present.has(key)).forEach((key) => {
    pendingImageFiles.delete(key);
    const url = pendingImageUrls.get(key);
    if (url) URL.revokeObjectURL(url);
    pendingImageUrls.delete(key);
  });
  document.querySelectorAll('input[data-image-upload]').forEach((input) => {
    const file = pendingImageFiles.get(imageInputKey(input));
    if (!file) return;
    if (!input.files?.length) {
      try {
        const transfer = new DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
      } catch {
        return;
      }
    }
    showImagePreview(input, file);
  });
}

document.addEventListener('change', (event) => {
  const input = event.target;
  if (!input.matches?.('[data-image-upload]')) return;

  const key = imageInputKey(input);
  const file = input.files?.[0];
  const reject = (message) => {
    input.value = '';
    pendingImageFiles.delete(key);
    showImagePreview(input, null);
    setImageError(input, message);
  };

  if (!file) { reject(''); return; }
  if (!IMAGE_ALLOWED_TYPES.includes(file.type)) { reject('Formato inválido. Envie uma imagem JPG, PNG ou WEBP.'); return; }
  if (file.size > Number(input.dataset.maxSize)) { reject('A imagem deve ter no máximo 5 MB.'); return; }

  const previousUrl = pendingImageUrls.get(key);
  if (previousUrl) { URL.revokeObjectURL(previousUrl); pendingImageUrls.delete(key); }
  pendingImageFiles.set(key, file);
  setImageError(input, '');
  showImagePreview(input, file);
});

/* Imagem que falha ao carregar troca para o placeholder uma única vez e não é pedida de novo. */
const failedImageUrls = new Set();
const FALLBACK_IMAGE = 'assets/img/placeholder-animal.svg';

document.addEventListener('error', (event) => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || img.dataset.fallbackDone || img.dataset.noFallback !== undefined) return;
  img.dataset.fallbackDone = '1';
  if (img.currentSrc) failedImageUrls.add(img.currentSrc);
  img.src = FALLBACK_IMAGE;
}, true);

function renderPasswordField({
  label = 'Senha',
  name = 'password',
  autocomplete = 'current-password',
  value = '',
  minlength = '',
  invalid = false,
} = {}) {
  const minAttr = minlength ? ` minlength="${minlength}"` : '';
  const invalidAttr = invalid ? ' aria-invalid="true"' : '';
  return `
    <label class="password-field">
      <span class="form-label">${escapeHtml(label)}</span>
      <input name="${escapeHtml(name)}" type="password" required${minAttr}${invalidAttr} autocomplete="${escapeHtml(autocomplete)}" value="${escapeHtml(value)}" />
      <button type="button" data-action="toggle-password" class="password-field__toggle" aria-label="Mostrar senha" title="Mostrar senha">${ic('eye')}</button>
    </label>`;
}

function loginDraftFromForm(form) {
  return {
    email: form?.elements.email?.value || '',
    password: form?.elements.password?.value || '',
  };
}

function mensagemErro(erro, contexto = {}) {
  return userMessage(erro, contexto);
}

/* Erros de formulário aparecem junto do campo quando a validação informa qual é. */
const FIELD_ERROR_ALIASES = { idadeAproximada: 'idade', endereco: 'logradouro' };

function formErrorMessage(formId, erro, contexto = {}) {
  const appError = toAppError(erro, contexto);
  state.fieldError = appError.field ? { formId, field: appError.field, message: appError.message, focused: false } : null;
  return appError.message;
}

function fieldErrorInput(info) {
  const form = document.getElementById(info.formId);
  const input = form?.elements?.[FIELD_ERROR_ALIASES[info.field] || info.field]
    || (info.field === 'fotoArquivo' ? form?.querySelector('input[data-image-upload]') : null);
  return input && input.type !== 'hidden' && !('length' in input) ? input : null;
}

function applyFieldError() {
  const info = state.fieldError;
  if (!info) return;
  const input = fieldErrorInput(info);
  if (!input) return;
  const host = input.closest('label') || input.parentElement;
  let box = host.querySelector('[data-field-error]');
  if (!box) {
    box = document.createElement('small');
    box.className = 'form-error';
    box.dataset.fieldError = '';
    box.setAttribute('role', 'alert');
    host.appendChild(box);
  }
  box.id = `field-error-${info.formId}-${info.field}`;
  box.textContent = info.message;
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', box.id);
  if (!info.focused) {
    info.focused = true;
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

function clearFieldError(target) {
  const info = state.fieldError;
  if (!info || fieldErrorInput(info) !== target) return;
  state.fieldError = null;
  target.removeAttribute('aria-invalid');
  target.removeAttribute('aria-describedby');
  (target.closest('label') || target.parentElement)?.querySelector('[data-field-error]')?.remove();
}

function limparTexto(valor, max = 255) {
  return String(valor || '').trim().replace(/\s+/g, ' ').slice(0, max);
}

function somenteDigitos(valor) {
  return String(valor || '').replace(/\D/g, '');
}

function validarCPF(cpf) {
  const d = somenteDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const calc = (base) => {
    const soma = base.split('').reduce((acc, n, i) => acc + Number(n) * (base.length + 1 - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return calc(d.slice(0, 9)) === Number(d[9]) && calc(d.slice(0, 10)) === Number(d[10]);
}

function formError(form, mensagem, campo) {
  const alvo = campo ? form.elements[campo] : null;
  alvo?.setCustomValidity(mensagem);
  alvo?.reportValidity();
  if (alvo) setTimeout(() => alvo.setCustomValidity(''), 0);
  return mensagem;
}

function saveFormDraft(form) {
  if (!form?.id && !form?.dataset.draftKey) return;
  const key = form.dataset.draftKey || form.id;
  const dados = Object.fromEntries([...new FormData(form).entries()].filter(([, value]) => !(value instanceof File)));
  form.querySelectorAll('input[type="checkbox"]').forEach((input) => { dados[input.name] = input.checked; });
  state.formDrafts[key] = dados;
}

function getFormDraft(id) {
  return state.formDrafts[id] || {};
}

function clearFormDraft(id) {
  delete state.formDrafts[id];
  clearPendingImages(id);
}

function clearPersistedFormDrafts() {
  try {
    const keys = [];
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index);
      if (key?.startsWith('toca-form:')) keys.push(key);
    }
    keys.forEach((key) => sessionStorage.removeItem(key));
  } catch (erro) {
    console.warn('Nao foi possivel limpar rascunhos antigos de formulario.', erro);
  }
}

function clearLocationFormDraft(formId) {
  delete state.locationFormDrafts[formId];
}

function getEnderecoFromEntity(entity = {}) {
  return normalizeAddress(entity);
}

function enderecoFromForm(form) {
  const dados = new FormData(form);
  return {
    cep: maskCep(dados.get('cep')),
    estado: dados.get('estado') || '',
    cidade: dados.get('cidade') || '',
    bairro: limparTexto(dados.get('bairro'), 90),
    logradouro: limparTexto(dados.get('logradouro'), 140),
    numero: limparTexto(dados.get('numero'), 20),
    complemento: limparTexto(dados.get('complemento'), 120),
    latitude: dados.get('latitude') === '' ? null : Number(dados.get('latitude')),
    longitude: dados.get('longitude') === '' ? null : Number(dados.get('longitude')),
  };
}

function enderecoPayload(endereco) {
  return {
    ...endereco,
    endereco: composeAddress(endereco),
    cidade: endereco.cidade,
    estado: endereco.estado,
  };
}

/** Endereço opcional: sem nenhum campo preenchido não há o que validar; se algo foi informado, só confere a coerência. */
async function validarEnderecoOpcional(endereco) {
  if (endereco.cep && somenteDigitos(endereco.cep).length !== 8) {
    throw new ValidationError('VALIDATION_CEP', 'Informe um CEP válido com 8 dígitos ou deixe o campo vazio.', 'cep');
  }
  if (!endereco.estado || !endereco.cidade) return;
  await carregarCidades(endereco.estado, { silent: true });
  const cidades = state.location.cidadesPorUf[endereco.estado] || [];
  if (cidades.length && !cidades.includes(endereco.cidade)) {
    throw new ValidationError('VALIDATION_CITY_STATE', 'A cidade selecionada não pertence ao estado informado. Escolha a cidade novamente.', 'cidade');
  }
}

async function validarEndereco(endereco) {
  const obrigatorios = [
    ['cep', 'Informe o CEP.'], ['estado', 'Selecione o estado.'], ['cidade', 'Selecione a cidade.'],
    ['bairro', 'Informe o bairro.'], ['logradouro', 'Informe a rua ou logradouro.'],
    ['numero', 'Informe o número do endereço (use S/N se não houver).'],
  ];
  const faltando = obrigatorios.find(([campo]) => !endereco[campo]);
  if (faltando) throw new ValidationError('VALIDATION_ADDRESS', faltando[1], faltando[0]);
  if (somenteDigitos(endereco.cep).length !== 8) throw new ValidationError('VALIDATION_CEP', 'Informe um CEP válido com 8 dígitos.', 'cep');
  await carregarCidades(endereco.estado, { silent: true });
  const cidades = state.location.cidadesPorUf[endereco.estado] || [];
  if (cidades.length && !cidades.includes(endereco.cidade)) {
    throw new ValidationError('VALIDATION_CITY_STATE', 'A cidade selecionada não pertence ao estado informado. Escolha a cidade novamente.', 'cidade');
  }
  if (endereco.latitude != null && !Number.isFinite(endereco.latitude)) throw new ValidationError('VALIDATION_RANGE', 'Informe uma latitude válida.', 'latitude');
  if (endereco.longitude != null && !Number.isFinite(endereco.longitude)) throw new ValidationError('VALIDATION_RANGE', 'Informe uma longitude válida.', 'longitude');
}

async function carregarEstados({ silent = false } = {}) {
  if (state.location.estados.length || state.location.loadingEstados) return;
  state.location.loadingEstados = true;
  if (!silent) render();
  try {
    state.location.estados = await fetchEstados();
    state.location.erro = '';
  } catch (erro) {
    state.location.erro = mensagemErro(erro);
  } finally {
    state.location.loadingEstados = false;
    if (!silent) render();
  }
}

async function carregarCidades(uf, { silent = false } = {}) {
  if (!uf || state.location.cidadesPorUf[uf] || state.location.loadingCidades[uf]) return;
  state.location.loadingCidades[uf] = true;
  if (!silent) render();
  try {
    state.location.cidadesPorUf[uf] = await fetchCidades(uf);
    state.location.erro = '';
  } catch (erro) {
    state.location.erro = mensagemErro(erro);
  } finally {
    state.location.loadingCidades[uf] = false;
    if (!silent) render();
  }
}

function estadoOptions(estadoAtual = '') {
  const estados = state.location.estados;
  const inicial = `<option value="">Selecione um estado</option>`;
  const opts = estados.map((uf) => `<option value="${uf.sigla}" ${selected(estadoAtual, uf.sigla)}>${escapeHtml(uf.nome)} - ${uf.sigla}</option>`).join('');
  return inicial + opts;
}

function cidadeOptions(estado, cidadeAtual = '') {
  if (!estado) return '<option value="">Selecione um estado primeiro</option>';
  if (state.location.loadingCidades[estado]) return '<option value="">Carregando cidades...</option>';
  const cidades = state.location.cidadesPorUf[estado] || [];
  if (!cidades.length) return '<option value="">Selecione uma cidade</option>';
  return '<option value="">Selecione uma cidade</option>'
    + cidades.map((cidade) => `<option value="${escapeHtml(cidade)}" ${selected(cidadeAtual, cidade)}>${escapeHtml(cidade)}</option>`).join('');
}

function renderEnderecoFields(values = {}, { required = true, showMap = true, mapOptional = false, layout = 'default' } = {}) {
  const endereco = normalizeAddress(values);
  const estadoTravado = somenteDigitos(endereco.cep).length === 8 && Boolean(endereco.estado);
  if (endereco.estado && !state.location.cidadesPorUf[endereco.estado] && !state.location.loadingCidades[endereco.estado]) {
    carregarCidades(endereco.estado, { silent: true }).then(render);
  }
  const resumo = composeAddress(endereco);
  const signupLayout = layout === 'signup';
  const cepLookupAttr = signupLayout ? 'data-cep-lookup="address"' : 'data-cep-lookup="cep"';
  const classes = `address-grid${signupLayout ? ' address-grid--signup' : ''}`;
  const requiredAttr = required ? 'required' : '';
  const requiredMark = required ? ' *' : '';
  const streetField = `<label class="${signupLayout ? 'address-field--street' : ''}"><span class="form-label">Rua / Logradouro${requiredMark}</span><input name="logradouro" maxlength="140" value="${escapeHtml(endereco.logradouro || '')}" ${requiredAttr} /></label>`;
  const numberField = `<label class="${signupLayout ? 'address-field--number' : ''}"><span class="form-label">Número${requiredMark}</span><input name="numero" maxlength="20" placeholder="Digite o número" value="${escapeHtml(endereco.numero || '')}" ${requiredAttr} /></label>`;
  const bairroField = `<label><span class="form-label">Bairro${requiredMark}</span><input name="bairro" maxlength="90" value="${escapeHtml(endereco.bairro || '')}" ${requiredAttr} /></label>`;
  const estadoField = `<label><span class="form-label">Estado ${required ? '*' : ''}</span><select name="estado" data-location-state ${estadoTravado ? 'data-cep-locked tabindex="-1" aria-readonly="true" title="Definido pelo CEP. Apague o CEP para escolher outro estado."' : ''} ${required ? 'required' : ''}>${estadoOptions(endereco.estado)}</select></label>`;
  const cidadeField = `<label><span class="form-label">Cidade ${required ? '*' : ''}</span><select name="cidade" data-location-city ${required ? 'required' : ''} ${endereco.estado ? '' : 'disabled'}>${cidadeOptions(endereco.estado, endereco.cidade)}</select></label>`;
  const cepField = `<label class="${signupLayout ? 'address-field--cep' : ''}"><span class="form-label">CEP${requiredMark}</span><input name="cep" data-mask="cep" ${cepLookupAttr} inputmode="numeric" maxlength="9" placeholder="19000-000" value="${escapeHtml(endereco.cep || '')}" ${requiredAttr} /></label>`;
  const complementoField = `<label class="${signupLayout ? 'address-field--complement' : ''}"><span class="form-label">Complemento</span><input name="complemento" maxlength="120" value="${escapeHtml(endereco.complemento || '')}" /></label>`;
  const fields = signupLayout
    ? [streetField, numberField, bairroField, estadoField, cidadeField, cepField, complementoField]
    : [cepField, estadoField, cidadeField, bairroField, streetField, numberField, complementoField];
  return `
    <div class="${classes}">
      ${fields.join('')}
      <input type="hidden" name="latitude" value="${escapeHtml(endereco.latitude ?? '')}" />
      <input type="hidden" name="longitude" value="${escapeHtml(endereco.longitude ?? '')}" />
    </div>
    ${showMap ? `<div class="address-summary">
      <div><strong>Localização selecionada${mapOptional ? ' (opcional)' : ''}</strong><p>${resumo ? escapeHtml(resumo) : 'Nenhum ponto selecionado.'}${mapOptional ? ' Marcar no mapa é opcional: serve só para mostrar o ponto exato.' : ''}</p></div>
      <button type="button" data-action="open-location-map" class="btn btn--secondary btn--small">Selecionar / ajustar localização no mapa</button>
    </div>` : ''}`;
}

/* ------------------------------------------------------ "Como é o seu lar" */

/** Atributos de um bloco que só aparece quando `lar_<campo>` vale um dos `valores` (ver syncHomeFields). */
function larQuando(campo, valores, atual) {
  return `data-lar-when="lar_${campo}=${valores.join(',')}" ${valores.includes(atual) ? '' : 'hidden'}`;
}

function larSelect(campo, rotulo, opcoes, valor) {
  return `<label><span class="form-label">${escapeHtml(rotulo)}</span><select name="lar_${campo}"><option value="">Selecione</option>${opcoes.map(([v, r]) => `<option value="${v}" ${selected(valor, v)}>${escapeHtml(r)}</option>`).join('')}</select></label>`;
}

function larNumero(campo, rotulo, valor, placeholder = '') {
  return `<label><span class="form-label">${escapeHtml(rotulo)}</span><input name="lar_${campo}" type="number" inputmode="numeric" step="1" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(valor ?? '')}" /></label>`;
}

function larCheckbox(campo, rotulo, valor) {
  return `<label class="checkbox-field checkbox-field--boxed"><input name="lar_${campo}" type="checkbox" ${checked(valor)} /> ${escapeHtml(rotulo)}</label>`;
}

/** Campos do perfil do lar, usados no cadastro (variante 'cadastro') e em "Minha conta" (variante 'perfil'). */
function renderLarFields(valores, { variante = 'perfil' } = {}) {
  const lar = normalizeHomeProfile(valores);
  const grade = variante === 'cadastro' ? 'signup-grid' : 'filter-row';
  // Os blocos condicionais usam `hidden`, então não podem ter classe que defina `display` (por isso a grade fica num filho).
  return `
    <p class="text-sm text-muted">Opcional. Essas informações ajudam a ONG a indicar o bichinho mais compatível com a sua casa. Você pode alterar depois em "Minha conta".</p>

    <h4 class="block-label">Moradia</h4>
    <div class="${grade}">
      ${larSelect('tipoMoradia', 'Tipo de moradia', TIPOS_MORADIA, lar.tipoMoradia)}
      <div ${larQuando('tipoMoradia', TIPOS_COM_ANDAR, lar.tipoMoradia)}>${larNumero('andar', 'Em qual andar?', lar.andar, '0 = térreo')}</div>
      ${larSelect('regime', 'A moradia é', REGIMES_MORADIA, lar.regime)}
      ${larSelect('permiteAnimais', 'Contrato, condomínio ou proprietário permitem animais?', PERMITE_ANIMAIS, lar.permiteAnimais)}
    </div>

    <h4 class="block-label">Quintal e área externa</h4>
    <div class="${grade}">
      ${larSelect('quintal', 'Tem quintal ou área externa?', SIM_NAO, lar.quintal)}
      <div ${larQuando('quintal', ['SIM'], lar.quintal)}>${larSelect('quintalTamanho', 'Tamanho do quintal', QUINTAL_TAMANHOS, lar.quintalTamanho)}</div>
      <div ${larQuando('quintal', ['SIM'], lar.quintal)}>${larSelect('quintalFechamento', 'O quintal é fechado?', QUINTAL_FECHAMENTOS, lar.quintalFechamento)}</div>
      <div ${larQuando('quintal', ['SIM'], lar.quintal)}>${larCheckbox('quintalAreaCoberta', 'Tem área coberta/abrigo para o animal', lar.quintalAreaCoberta)}</div>
    </div>

    <h4 class="block-label">Janelas e sacadas</h4>
    <div class="${grade}">
      ${larSelect('protecaoJanelas', 'Telas ou grades de proteção', PROTECAO_JANELAS, lar.protecaoJanelas)}
    </div>

    <h4 class="block-label">Rotina e moradores</h4>
    <div class="${grade}">
      ${larNumero('moradores', 'Quantas pessoas moram na casa?', lar.moradores)}
      ${larSelect('presencaEmCasa', 'Presença em casa durante o dia', PRESENCA_EM_CASA, lar.presencaEmCasa)}
      ${larSelect('ondeVaiFicar', 'Onde o animal vai ficar?', ONDE_VAI_FICAR, lar.ondeVaiFicar)}
      ${larCheckbox('temCriancas', 'Há crianças em casa', lar.temCriancas)}
    </div>

    <h4 class="block-label">Outros animais</h4>
    <div class="${grade}">
      ${larSelect('outrosAnimais', 'Tem outros animais em casa?', SIM_NAO, lar.outrosAnimais)}
    </div>
    <div ${larQuando('outrosAnimais', ['SIM'], lar.outrosAnimais)}>
      <div class="form-grid">
        <div class="cluster cluster--tight">${TIPOS_PET.map(([v, r]) => larCheckbox(`pet_${v}`, r, lar.pets.includes(v))).join('')}</div>
        <div class="${grade}">
          ${larNumero('petsQuantidade', 'Quantos animais no total?', lar.petsQuantidade)}
          ${larCheckbox('petsVacinados', 'Todos vacinados', lar.petsVacinados)}
          ${larCheckbox('petsCastrados', 'Todos castrados', lar.petsCastrados)}
        </div>
        <label><span class="form-label">Detalhes (opcional)</span><input name="lar_petsDetalhes" maxlength="300" placeholder="Ex.: um cão adulto de porte médio e uma gata" value="${escapeHtml(lar.petsDetalhes)}" /></label>
      </div>
    </div>

    <label><span class="form-label">Algo mais que a ONG deva saber sobre o seu lar? (opcional)</span><textarea name="lar_observacoes" rows="2" maxlength="400" placeholder="Ex.: rua movimentada, portão com trava, vizinhos com animais...">${escapeHtml(lar.observacoes)}</textarea></label>`;
}

/** Mostra ou esconde os blocos dependentes (`data-lar-when="lar_campo=A,B"`) conforme as respostas atuais do formulário. */
function syncHomeFields(form) {
  form?.querySelectorAll('[data-lar-when]').forEach((bloco) => {
    const [campo, valores = ''] = bloco.dataset.larWhen.split('=');
    bloco.hidden = !valores.split(',').includes(form.elements[campo]?.value);
  });
}

function renderLarResumo(lar) {
  const itens = homeProfileSummary(lar);
  return itens.length
    ? `<div class="chip-row mt-3">${itens.map((item) => `<span class="chip">${escapeHtml(item)}</span>`).join('')}</div>`
    : '<p class="text-sm text-muted mt-3">Você ainda não contou como é o seu lar. Essas informações ajudam a ONG a indicar o animal mais compatível.</p>';
}

function larResumoAdmin(lar) {
  const itens = homeProfileSummary(lar);
  return itens.length ? `<span class="admin-row__meta">${escapeHtml(itens.join(' • '))}</span>` : '';
}

/* ------------------------------------------- compatibilidade animal x lar */

const ROTULO_NIVEL = {
  [NIVEL.COMPATIVEL]: ['badge--available', 'Combina com o seu lar', 'Combina com o seu lar'],
  [NIVEL.ATENCAO]: ['badge--pending', 'Combina, com pontos de atenção', 'Combina, mas com pontos de atenção'],
  [NIVEL.INCOMPATIVEL]: ['badge--neutral', 'Pouco compatível com o seu lar', 'Pode não ser a melhor combinação'],
};

function badgeCompatibilidadeLar(animal) {
  if (!state.profile || isHomeProfileEmpty(state.profile.lar)) return '';
  const item = ROTULO_NIVEL[evaluateAnimalMatch(animal, state.profile.lar).nivel];
  return item ? `<div class="chip-row"><span class="badge ${item[0]}">${item[1]}</span></div>` : '';
}

/** Bloco do detalhe do animal: o que ele precisa e, para quem está logado, como isso se compara ao lar. */
function renderCompatibilidadeComLar(animal) {
  const resumo = animalRequirementsSummary(animal.requisitos_lar);
  if (!resumo.length) return '';
  const chips = `<div><h4 class="block-label">Rotina e ambiente ideais</h4><div class="chip-row">${resumo.map((c) => `<span class="chip">${escapeHtml(c)}</span>`).join('')}</div></div>`;

  let comparacao;
  if (!state.profile) {
    comparacao = '<p class="text-sm text-muted">Entre na sua conta e conte como é o seu lar para ver se ele combina com este animal.</p>';
  } else {
    const r = evaluateAnimalMatch(animal, state.profile.lar);
    if (r.nivel === NIVEL.SEM_PERFIL) {
      comparacao = '<p class="text-sm text-muted">Conte como é o seu lar para ver se ele combina com este animal. <button type="button" data-tab="perfil" class="text-link">Detalhar meu lar</button></p>';
    } else if (r.nivel === NIVEL.INDEFINIDO) {
      comparacao = '<p class="text-sm text-muted">Ainda não há informações suficientes para comparar este animal com o seu lar.</p>';
    } else {
      const ordem = { bloqueio: 0, atencao: 1, ok: 2 };
      const icone = { ok: ic('check'), atencao: ic('warning'), bloqueio: ic('close') };
      const linhas = [...r.motivos].sort((a, b) => ordem[a.tipo] - ordem[b.tipo])
        .map((m) => `<div class="compat-item ${m.tipo === 'ok' ? 'compat-item--yes' : 'compat-item--no'}">${icone[m.tipo]} ${escapeHtml(m.texto)}</div>`).join('');
      comparacao = `<div><h4 class="block-label">${ROTULO_NIVEL[r.nivel][2]}</h4><div class="compat-grid">${linhas}</div><p class="text-sm text-muted mt-2">Comparação com base nas suas respostas em "Como é o seu lar" (${r.avaliados} ${r.avaliados === 1 ? 'critério' : 'critérios'}). A decisão final é sempre da ONG, na entrevista.</p></div>`;
    }
  }
  return `${chips}${comparacao}`;
}

/** Campos "Compatibilidade com o lar" do cadastro de animais (admin). Nomes com prefixo `req_`. */
function reqQuando(campo, valores, atual) {
  return `data-lar-when="req_${campo}=${valores.join(',')}" ${valores.includes(atual) ? '' : 'hidden'}`;
}

function reqSelect(campo, rotulo, opcoes, valor) {
  return `<label><span class="form-label">${escapeHtml(rotulo)}</span><select name="req_${campo}"><option value="">Não informado</option>${opcoes.map(([v, r]) => `<option value="${v}" ${selected(valor, v)}>${escapeHtml(r)}</option>`).join('')}</select></label>`;
}

function reqCheckbox(campo, rotulo, valor) {
  return `<label class="checkbox-field checkbox-field--boxed"><input name="req_${campo}" type="checkbox" ${checked(valor)} /> ${escapeHtml(rotulo)}</label>`;
}

function renderRequisitosAnimalFields(valores) {
  const req = normalizeAnimalRequirements(valores);
  return `
    <h4 class="block-label">Compatibilidade com o lar do adotante</h4>
    <p class="text-sm text-muted">Estas respostas são comparadas com "Como é o seu lar" de quem quer adotar e alimentam os filtros do catálogo. Deixe em "Não informado" o que ainda não foi observado: esse critério simplesmente não entra na comparação.</p>
    <div class="filter-row">
      ${reqSelect('apartamento', 'Pode viver em apartamento?', REQ_APARTAMENTO, req.apartamento)}
      ${reqSelect('quintal', 'Precisa de quintal?', REQ_QUINTAL, req.quintal)}
      <div ${reqQuando('quintal', ['DESEJAVEL', 'OBRIGATORIO'], req.quintal)}>${reqCheckbox('exigeQuintalFechado', 'O quintal precisa ser totalmente fechado', req.exigeQuintalFechado)}</div>
      ${reqSelect('criancas', 'Convive com crianças?', REQ_CRIANCAS, req.criancas)}
      ${reqSelect('outrosAnimais', 'Convive com outros animais?', REQ_OUTROS_ANIMAIS, req.outrosAnimais)}
    </div>
    <div ${reqQuando('outrosAnimais', ['SIM', 'SELETIVO'], req.outrosAnimais)}>
      <div class="form-grid">
        <span class="form-label">Já foi avaliado(a) com:</span>
        <div class="cluster cluster--tight">${TIPOS_PET.map(([v, r]) => reqCheckbox(`pet_${v}`, r, req.convivePets.includes(v))).join('')}</div>
      </div>
    </div>
    <div class="filter-row">
      ${reqSelect('companhia', 'Quanto tempo aguenta sozinho(a)?', REQ_COMPANHIA, req.companhia)}
      ${reqSelect('ondeVive', 'Onde deve viver?', REQ_ONDE_VIVE, req.ondeVive)}
      ${reqSelect('energia', 'Nível de energia', REQ_ENERGIA, req.energia)}
      ${reqCheckbox('exigeTelaJanelas', 'Exige tela ou grade em janelas e sacadas', req.exigeTelaJanelas)}
    </div>
    <label><span class="form-label">Observações para a triagem (opcional)</span><textarea name="req_observacoes" rows="2" maxlength="300" placeholder="Ex.: reativo com cães machos, ainda em adaptação...">${escapeHtml(req.observacoes)}</textarea></label>`;
}

function locationDraftFor(formId) {
  return state.locationFormDrafts[formId] || {};
}

function signupAddressDraft() {
  return locationDraftFor('cadastro-form');
}

/** Mantém o rascunho de endereço igual ao que está na tela, para que uma nova renderização (ou uma resposta tardia do CEP) não devolva valores antigos. */
function syncSignupAddressDraft(form) {
  if (!form?.id || !form.elements?.cep || !form.elements?.logradouro) return;
  state.locationFormDrafts[form.id] = enderecoFromForm(form);
}

/** O estado vem do CEP: com CEP completo ele fica bloqueado; apagar o CEP libera a escolha manual. */
function syncEstadoLock(form) {
  const estado = form?.elements?.estado;
  const cep = form?.elements?.cep;
  if (!estado || !cep) return;
  const travar = somenteDigitos(cep.value).length === 8 && Boolean(estado.value);
  estado.toggleAttribute('data-cep-locked', travar);
  estado.tabIndex = travar ? -1 : 0;
  if (travar) estado.setAttribute('aria-readonly', 'true');
  else estado.removeAttribute('aria-readonly');
}

async function applyAddressToForm(form, endereco, { isCurrent = () => true } = {}) {
  if (!form) return;
  const pendingCities = endereco.estado
    ? carregarCidades(endereco.estado, { silent: true })
    : Promise.resolve();
  if (!await isCurrentAfter(pendingCities, isCurrent)) return false;
  Object.entries(endereco).forEach(([key, value]) => {
    const field = form.elements[key];
    if (field) field.value = value ?? '';
  });
  const cidade = form.elements.cidade;
  if (cidade && endereco.estado) {
    cidade.disabled = false;
    cidade.innerHTML = cidadeOptions(endereco.estado, endereco.cidade);
    cidade.value = endereco.cidade || '';
  }
  syncEstadoLock(form);
  saveFormDraft(form);
  return true;
}

async function sugerirCepCadastro(form) {
  if (!form) return;
  const cep = form.elements.cep;
  if (!cep || cep.dataset.cepLookup !== 'address' || somenteDigitos(cep.value).length) return;
  const estado = form.elements.estado?.value || '';
  const cidade = form.elements.cidade?.value || '';
  const logradouro = form.elements.logradouro?.value || '';
  if (!estado || !cidade || logradouro.trim().length < 3) return;
  try {
    const endereco = await fetchCepPorEndereco({ estado, cidade, logradouro });
    if (!somenteDigitos(cep.value)) {
      cep.value = endereco.cep || '';
      const bairro = form.elements.bairro;
      if (bairro && !bairro.value) bairro.value = endereco.bairro || '';
      syncEstadoLock(form);
      saveFormDraft(form);
    }
  } catch {
    // CEP por endereco e apenas uma sugestao; o campo continua editavel.
  }
}

/** Garante que um recurso está carregado em state.cache[chave], buscando uma única vez por sessão de navegação. */
async function ensureLoaded(chave, buscador, { force = false } = {}) {
  if (!force && (state.cache[chave] !== undefined || state.loading[chave] || state.errors[chave])) return;
  state.loading[chave] = true;
  state.errors[chave] = null;
  render();
  try {
    state.cache[chave] = await buscador();
  } catch (erro) {
    console.error(`Falha ao carregar "${chave}"`, erro);
    state.errors[chave] = mensagemErro(erro);
  } finally {
    state.loading[chave] = false;
    render();
  }
}

function blocoCarregando(mensagem = 'Carregando…') {
  return `<div class="loading-block" role="status">${escapeHtml(mensagem)}</div>`;
}

function blocoErro(mensagem, acaoRetry) {
  return `<div class="empty-state" role="alert"><p>${escapeHtml(mensagem)}</p>${acaoRetry ? `<button type="button" data-action="${acaoRetry}" class="btn btn--secondary btn--small">Tentar novamente</button>` : ''}</div>`;
}

function renderResourceState({
  loading,
  error,
  empty,
  retryAction,
  content,
  loadingMessage = 'Carregando…',
  emptyMessage = 'Nenhum registro encontrado.',
}) {
  if (loading) return blocoCarregando(loadingMessage);
  if (error) return `<div class="empty-state" role="alert"><p>${escapeHtml(error)}</p>${retryAction ? `<button type="button" data-action="${retryAction}" class="btn btn--secondary btn--small">Tentar novamente</button>` : ''}</div>`;
  if (empty) return `<div class="empty-state"><p>${escapeHtml(emptyMessage)}</p></div>`;
  return content;
}

function filtrosAnimaisPadrao() {
  return {
    search: '', especie: 'ALL', porte: 'ALL', genero: 'ALL', cidade: 'ALL',
    somenteCastrados: false, somenteNecessidadesEspeciais: false,
    status: 'ALL',
    lar: 'ALL', // 'ALL' | 'COMPATIVEL' | 'ATENCAO': compara o animal com "Como é o seu lar"
    caracteristicas: {}, // { chave de FILTROS_REQUISITOS: valor escolhido }; vazio = indiferente
  };
}

function filtrarAnimais(lista, filtros, lar = null) {
  let resultado = lista;
  if (filtros.search) {
    const termo = filtros.search.toLowerCase();
    resultado = resultado.filter((a) => a.nome.toLowerCase().includes(termo)
      || a.raca.toLowerCase().includes(termo)
      || a.local_resgate.toLowerCase().includes(termo)
      || a.historia.toLowerCase().includes(termo));
  }
  if (filtros.especie !== 'ALL') resultado = resultado.filter((a) => a.especie === filtros.especie);
  if (filtros.porte !== 'ALL') resultado = resultado.filter((a) => a.porte === filtros.porte);
  if (filtros.genero !== 'ALL') resultado = resultado.filter((a) => a.genero === filtros.genero);
  if (filtros.cidade && filtros.cidade !== 'ALL') resultado = resultado.filter((a) => cidadeEstadoLabel(a) === filtros.cidade);
  if (filtros.somenteCastrados) resultado = resultado.filter((a) => a.castrado);
  if (filtros.somenteNecessidadesEspeciais) resultado = resultado.filter((a) => Boolean(a.necessidades_especiais));
  if (filtros.status && filtros.status !== 'ALL') resultado = resultado.filter((a) => a.status === filtros.status);
  if (countActiveFeatureFilters(filtros.caracteristicas)) resultado = resultado.filter((a) => animalHasFeatures(a, filtros.caracteristicas));
  // Sem perfil de lar preenchido não há com o que comparar: o filtro não se aplica (a tela avisa).
  if (filtros.lar && filtros.lar !== 'ALL' && !isHomeProfileEmpty(lar)) resultado = resultado.filter((a) => passesHomeFilter(a, lar, filtros.lar));
  return resultado;
}

/* -------------------------------------------------------------- navegação */

function exigirLogin(pendingAction, mensagem) {
  state.pendingAction = pendingAction;
  state.activeTab = 'login';
  state.modal = null;
  state.authError = mensagem || '';
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goToTab(tab) {
  if (tab === 'admin' && state.profile?.tipo !== 'ADMIN') return;
  if (tab === 'area-parceiro' && !['PARCEIRO', 'ADMIN'].includes(state.profile?.tipo)) return;
  state.activeTab = tab;
  state.modal = null;
  state.authError = '';
  document.body.style.overflow = '';
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ------------------------------------------------- histórico do navegador */

/* Cada tela (state.activeTab) é uma entrada do histórico: Voltar/Avançar percorrem as telas visitadas. */
let replaceNextHistoryEntry = false;

/** Troca de tela que não deve virar entrada nova (ex.: sair do login depois de autenticar). */
function replaceHistoryOnNextRender() {
  replaceNextHistoryEntry = true;
}

function syncHistory() {
  const tab = state.activeTab;
  const current = window.history.state?.tab;
  if (current === tab) return;
  const url = new URL(window.location.href);
  if (tab === 'home') url.searchParams.delete('view');
  else url.searchParams.set('view', tab);
  const replace = replaceNextHistoryEntry || current === undefined;
  replaceNextHistoryEntry = false;
  try {
    window.history[replace ? 'replaceState' : 'pushState']({ tab }, '', url);
  } catch (erro) {
    console.warn('Não foi possível atualizar o histórico de navegação.', erro);
  }
}

window.addEventListener('popstate', (event) => {
  const viewParam = getQueryParam('view');
  const tab = event.state?.tab || (VIEWS_VALIDAS.has(viewParam) ? viewParam : 'home');
  state.activeTab = VIEWS_VALIDAS.has(tab) ? tab : 'home';
  state.modal = null;
  state.dialog = null;
  state.locationModal = null;
  state.authError = '';
  render();
  window.scrollTo({ top: 0 });
});

/* ------------------------------------------------------------- cabeçalho */

function renderNavItems() {
  const itens = [
    ['home', 'Início'], ['animais', 'Adotar'], ['campanhas', 'Vaquinhas'],
    ['parceiros', 'Parceiros'], ['eventos', 'Eventos'], ['mapa', 'Mapa'], ['estatuto', 'Estatuto'],
  ];
  if (['PARCEIRO', 'ADMIN'].includes(state.profile?.tipo)) itens.push(['area-parceiro', 'Área do Parceiro']);
  return itens;
}

function renderHeader() {
  const itens = renderNavItems();
  const navLink = (id, label) => `<a href="#" data-tab="${id}" ${state.activeTab === id ? 'aria-current="page"' : ''}>${label}</a>`;

  const userArea = !state.authLoaded ? '' : state.session ? `
    <div class="user-menu">
      <button type="button" data-tab="perfil" class="user-menu__button">
        <span class="avatar-circle">${escapeHtml((state.profile?.nome || '?').charAt(0).toUpperCase())}</span>
        <span class="user-menu__name">${escapeHtml(state.profile?.nome || 'Minha conta')}</span>
      </button>
      <button type="button" data-action="logout" class="logout-link">Sair</button>
    </div>` : `
    <div class="button-group">
      <button type="button" data-tab="login" class="btn btn--secondary btn--small">Entrar</button>
      <button type="button" data-tab="cadastro" class="btn btn--primary btn--small">Cadastrar</button>
    </div>`;

  return `
    <header class="site-header">
      <div class="container">
        <div class="site-header__inner">
          <button type="button" data-tab="home" class="brand" aria-label="Ir para o início">
            <img class="brand__logo" src="./assets/img/favicon.svg" alt="ONG Exemplo" />
          </button>
          <nav class="main-nav" aria-label="Navegação principal">${itens.map(([id, label]) => navLink(id, label)).join('')}</nav>
          <div class="site-header__actions">
            ${userArea}
          </div>
        </div>
        <nav class="nav-mobile" aria-label="Navegação móvel">${itens.map(([id, label]) => navLink(id, label)).join('')}</nav>
      </div>
    </header>`;
}

function renderFooter() {
  const whatsapp = linkWhatsApp(WHATSAPP_ONG_PADRAO, 'Olá, gostaria de obter mais informações sobre o trabalho da ONG Exemplo!');
  return `
    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-brand">
          <h2><img class="brand__logo" src="./assets/img/favicon.svg" alt="ONG Exemplo" /></h2>
          <p>Organização não governamental sem fins lucrativos dedicada ao resgate, reabilitação, castração ética e adoção responsável de cães e gatos em situação de vulnerabilidade.</p>
          <div class="button-group">
            <a class="btn btn--primary btn--small" href="${whatsapp}" target="_blank" rel="noopener noreferrer">${ic('phone')} Falar no WhatsApp</a>
            <button type="button" data-action="open-pix" class="btn btn--secondary btn--small">${ic('heart')} Fazer doação PIX</button>
          </div>
        </div>
        <nav><h2>Navegação</h2>
          <a href="#" data-tab="animais">Animais para adoção</a>
          <a href="#" data-tab="campanhas">Vaquinhas e tratamentos</a>
          <a href="#" data-tab="parceiros">Lojas parceiras</a>
          <a href="#" data-tab="eventos">Agenda de eventos</a>
          <a href="#" data-tab="mapa">Mapa de apoio</a>
        </nav>
        <nav><h2>Proteção &amp; leis</h2>
          <a href="#" data-tab="estatuto">${ic('warning')} Estatuto de proteção animal</a>
          <a href="https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2020/lei/l14064.htm" target="_blank" rel="noopener noreferrer">Lei Sansão nº 14.064/2020</a>
          <a href="https://www.planalto.gov.br/ccivil_03/leis/l9605.htm" target="_blank" rel="noopener noreferrer">Lei de Crimes Ambientais nº 9.605/1998</a>
        </nav>
        <address><h2>Contato sede</h2>
          <span>${ic('pin')} Endereço a definir</span>
          <a href="mailto:contato@example.org">${ic('mail')} contato@example.org</a>
        </address>
      </div>
      <div class="container site-footer__bottom">
        <p>© <span data-current-year></span> ONG Exemplo. Projeto acadêmico.</p>
        <p>Sem fins lucrativos • CNPJ 00.000.000/0001-00</p>
      </div>
    </footer>`;
}

/* ----------------------------------------------------------------- home */

function cartaoAnimalHome(animal) {
  return `
    <article class="card animal-card">
      <div class="animal-card__media">
        <img src="${fotoAnimal(animal, 0, { size: 'card' })}" alt="${escapeHtml(animal.nome)}" loading="lazy" />
        <span class="animal-card__tag">${especieLabel(animal.especie)} • ${generoLabel(animal.genero)}</span>
      </div>
      <div class="animal-card__body">
        <div class="animal-card__title-row"><h3>${escapeHtml(animal.nome)}</h3><span class="animal-card__city">${ic('pin')} ${escapeHtml(cidadeEstadoLabel(animal) || cidadeCurta(animal.cidade))}</span></div>
        <p class="animal-card__excerpt">${escapeHtml(animal.historia)}</p>
        <div class="chip-row">${animal.comportamentos.slice(0, 3).map((c) => `<span class="chip">${escapeHtml(c)}</span>`).join('')}</div>
      </div>
      <div class="animal-card__actions"><button type="button" data-action="animal-detail" data-id="${animal.id}" class="btn btn--primary">${ic('heart')} Ver perfil completo</button></div>
    </article>`;
}

function cartaoCampanhaResumo(campanha) {
  const percentual = Math.min(100, Math.round((campanha.valor_arrecadado / campanha.valor_meta) * 100));
  return `
    <article class="card campaign-card campaign-card--compact">
      <div class="campaign-card__summary">
        <img src="${imagemPublica({ storagePath: campanha.foto_storage_path, externalUrl: campanha.foto_url_externa, size: 'thumb' })}" alt="${escapeHtml(campanha.titulo)}" class="campaign-card__media--sm" />
        <div class="stack stack--sm"><h3 class="campaign-card__title">${escapeHtml(campanha.titulo)}</h3><p class="text-xs text-muted">${escapeHtml(campanha.historia)}</p></div>
      </div>
      <div class="campaign-card__funding">
        <div class="campaign-card__funding-row"><span class="text-positive">${formatBRL(campanha.valor_arrecadado)}</span><span class="text-muted">Meta: ${formatBRL(campanha.valor_meta)}</span></div>
        <div class="progress"><div class="progress__bar" style="width:${percentual}%"></div></div>
      </div>
      <button type="button" data-action="open-pix" data-id="${campanha.id}" class="btn btn--primary">Doar via PIX para esta vaquinha</button>
    </article>`;
}

function renderHome() {
  ensureLoaded('animais', () => listarAnimais());
  ensureLoaded('campanhas', () => listarCampanhas());
  const animais = (state.cache.animais || []).filter((a) => a.status === 'DISPONIVEL').slice(0, 3);
  const campanhas = (state.cache.campanhas || []).filter((c) => c.status === 'ATIVA').slice(0, 2);
  const totalAnimais = (state.cache.animais || []).length;

  return `
    <div>
      <section class="hero">
        <div class="hero__content">
          <h1>Amor, proteção e um <mark>novo lar</mark> para quem só tem carinho a oferecer.</h1>
          <p class="hero__lead">Somos uma ONG sem fins lucrativos dedicada ao resgate, tratamento veterinário, castração e adoção responsável de animais em situação de abandono.</p>
          <div class="button-group">
            <button type="button" data-tab="animais" class="btn btn--primary btn--large">${ic('paw')} Quero adotar um amigo</button>
            <button type="button" data-action="open-pix" class="btn btn--ghost btn--large">${ic('heart')} Apoiar com vaquinha PIX</button>
          </div>
        </div>
        <div class="hero__mascot" aria-hidden="true">
          <span class="hero__disc"></span>
          <img class="hero__mascot-photo" src="./assets/img/Cachorro.png" alt="" />
          <span class="hero__badge">Adote!</span>
          <span class="hero__badge hero__badge--alt">Au au</span>
        </div>
      </section>
      <div class="home-strip" aria-hidden="true">
        <span>${ic('paw')} Adoção responsável</span><span>${ic('paw')} Vaquinha PIX</span><span>${ic('paw')} Feiras e mutirões</span><span>${ic('paw')} Lojas parceiras</span>
      </div>

      <section class="section">
        ${sectionHeader('Animais para adoção', `<button type="button" data-tab="animais" class="text-link">Ver todos (${totalAnimais}) ${ic('arrow')}</button>`)}
        ${state.loading.animais ? blocoCarregando('Carregando animais…')
          : state.errors.animais ? blocoErro(state.errors.animais)
          : animais.length ? `<div class="card-grid">${animais.map(cartaoAnimalHome).join('')}</div>`
          : `<div class="empty-state"><p>Nenhum animal disponível no momento.</p></div>`}
      </section>

      <section class="section highlight-panel">
        <div class="highlight-panel__head">
          <h2>Campanhas ativas</h2>
          <button type="button" data-tab="campanhas" class="text-link">Ver todas ${ic('arrow')}</button>
        </div>
        ${state.loading.campanhas ? blocoCarregando()
          : campanhas.length ? `<div class="card-grid">${campanhas.map(cartaoCampanhaResumo).join('')}</div>`
          : `<div class="empty-state"><p>Nenhuma campanha ativa no momento.</p></div>`}
      </section>

      <section class="section">
        <div class="section-heading section-heading--center"><h2>Como apoiar</h2></div>
        <div class="feature-grid">
          <button type="button" data-tab="animais" class="feature-card"><span class="feature-card__icon">${ic('paw')}</span><h3>Adoção responsável</h3><p>Conheça animais resgatados com histórico, vacinas e informações de compatibilidade.</p></button>
          <button type="button" data-action="open-pix" class="feature-card"><span class="feature-card__icon">${ic('heart')}</span><h3>Vaquinha PIX</h3><p>Doe qualquer valor direto pelo PIX, sem taxas. Prestação de contas transparente.</p></button>
          <button type="button" data-tab="parceiros" class="feature-card"><span class="feature-card__icon">${ic('shop')}</span><h3>Comprar em parceiros</h3><p>Compre ração ou produtos pet em lojas credenciadas que apoiam a ONG.</p></button>
          <button type="button" data-tab="eventos" class="feature-card"><span class="feature-card__icon">${ic('calendar')}</span><h3>Participar de feiras</h3><p>Compareça a feiras de adoção e mutirões de castração. Inscreva-se com um clique.</p></button>
        </div>
      </section>
    </div>`;
}

/* -------------------------------------------------------------- animais */

function badgeStatusAnimal(animal) {
  return `<span class="animal-card__status animal-card__status--${animal.status.toLowerCase()}">${statusAnimalLabel(animal.status)}</span>`;
}

function cartaoAnimalCatalogo(animal) {
  const podeAdotar = animal.status === 'DISPONIVEL';
  const rotuloAdocao = animal.status === 'EM_ANALISE'
    ? 'Aguardando'
    : animal.status === 'ADOTADO'
      ? 'Adotado'
      : animal.status === 'INATIVO'
        ? 'Indisponivel'
        : animal.status === 'EM_TRATAMENTO'
          ? 'Em tratamento'
          : 'Adotar';
  return `
    <article class="card animal-card">
      <div>
        <button type="button" data-action="animal-detail" data-id="${animal.id}" class="animal-card__media w-full">
          <img src="${fotoAnimal(animal, 0, { size: 'card' })}" alt="${escapeHtml(animal.nome)}" loading="lazy" />
          <span class="animal-card__tag">${especieLabel(animal.especie)} • ${generoLabel(animal.genero)}</span>
          ${animal.necessidades_especiais ? '<span class="animal-card__tag animal-card__tag--special">Especial</span>' : ''}
          ${badgeStatusAnimal(animal)}
        </button>
        <div class="animal-card__body">
          <div class="animal-card__title-row">
            <div><h3>${escapeHtml(animal.nome)}</h3><p class="animal-card__meta">${escapeHtml(animal.raca)} • ${escapeHtml(animal.idade_aproximada)}</p></div>
            <span class="animal-card__city">${ic('pin')} ${escapeHtml(cidadeEstadoLabel(animal) || cidadeCurta(animal.cidade))}</span>
          </div>
          <p class="animal-card__excerpt">${escapeHtml(animal.historia)}</p>
          <div class="chip-row">${animal.comportamentos.map((c) => `<span class="chip">${escapeHtml(c)}</span>`).join('')}</div>
          ${badgeCompatibilidadeLar(animal)}
        </div>
      </div>
      <div class="animal-card__actions animal-card__actions--split">
        <button type="button" data-action="animal-detail" data-id="${animal.id}" class="btn btn--secondary">Ver história</button>
        <button type="button" data-action="animal-adopt" data-id="${animal.id}" ${podeAdotar ? '' : 'disabled'} class="btn btn--primary">${ic('heart')} ${rotuloAdocao}</button>
      </div>
    </article>`;
}

function renderAnimais() {
  ensureLoaded('animais', () => listarAnimais());
  const f = state.animalFilters;
  const todos = state.cache.animais || [];
  const animais = filtrarAnimais(todos, f, state.profile?.lar);
  const cidades = [...new Set(todos.map((a) => cidadeEstadoLabel(a)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const temFiltros = f.search || f.especie !== 'ALL' || f.porte !== 'ALL' || f.genero !== 'ALL' || f.cidade !== 'ALL' || f.somenteCastrados || f.somenteNecessidadesEspeciais || f.status !== 'ALL' || f.lar !== 'ALL' || countActiveFeatureFilters(f.caracteristicas);
  const semPerfilLar = !state.profile || isHomeProfileEmpty(state.profile.lar);
  const filtrandoCompat = f.lar !== 'ALL' || countActiveFeatureFilters(f.caracteristicas) > 0;

  return `
    <div>
      ${pageHeader({
        title: 'Animais',
        description: 'Encontre animais disponíveis para adoção responsável.',
        actions: `<div class="badge badge--info">${animais.length} encontrados</div>`,
      })}

      <section class="card filter-panel section" aria-label="Filtros de animais">
        <div class="search-field"><span class="search-field__icon">${ic('search')}</span><input id="animal-search" type="search" placeholder="Buscar por nome, raça, história ou local de resgate..." value="${escapeHtml(f.search)}" /></div>
        <div class="filter-row">
          <label><span class="form-label">Espécie</span><select id="filter-especie"><option value="ALL" ${selected(f.especie, 'ALL')}>Todas as espécies</option><option value="CAO" ${selected(f.especie, 'CAO')}>Cães</option><option value="GATO" ${selected(f.especie, 'GATO')}>Gatos</option><option value="OUTRO" ${selected(f.especie, 'OUTRO')}>Outros</option></select></label>
          <label><span class="form-label">Porte</span><select id="filter-porte"><option value="ALL" ${selected(f.porte, 'ALL')}>Todos os portes</option><option value="PORTE_PEQUENO" ${selected(f.porte, 'PORTE_PEQUENO')}>Pequeno</option><option value="PORTE_MEDIO" ${selected(f.porte, 'PORTE_MEDIO')}>Médio</option><option value="PORTE_GRANDE" ${selected(f.porte, 'PORTE_GRANDE')}>Grande</option></select></label>
          <label><span class="form-label">Gênero</span><select id="filter-genero"><option value="ALL" ${selected(f.genero, 'ALL')}>Todos</option><option value="MACHO" ${selected(f.genero, 'MACHO')}>Macho</option><option value="FEMEA" ${selected(f.genero, 'FEMEA')}>Fêmea</option><option value="NAO_INFORMADO" ${selected(f.genero, 'NAO_INFORMADO')}>Não informado</option></select></label>
          ${cidades.length > 0 ? `<label><span class="form-label">Cidade</span><select id="filter-cidade"><option value="ALL" ${selected(f.cidade, 'ALL')}>Todas as cidades</option>${cidades.map((cidade) => `<option value="${escapeHtml(cidade)}" ${selected(f.cidade, cidade)}>${escapeHtml(cidade)}</option>`).join('')}</select></label>` : ''}
          <label><span class="form-label">Situação</span><select id="filter-status"><option value="ALL" ${selected(f.status, 'ALL')}>Todas</option><option value="DISPONIVEL" ${selected(f.status, 'DISPONIVEL')}>Disponíveis para adoção</option><option value="EM_TRATAMENTO" ${selected(f.status, 'EM_TRATAMENTO')}>Em tratamento</option><option value="EM_ANALISE" ${selected(f.status, 'EM_ANALISE')}>Em análise de adoção</option></select></label>
          <div class="filter-panel__inline">
            <label class="checkbox-field"><input id="filter-castrado" type="checkbox" ${checked(f.somenteCastrados)} /> Somente castrados</label>
            <label class="checkbox-field"><input id="filter-especial" type="checkbox" ${checked(f.somenteNecessidadesEspeciais)} /> Necessidades especiais</label>
          </div>
        </div>
        <h4 class="block-label">Compatibilidade com o lar</h4>
        <div class="filter-row">
          <label><span class="form-label">Combina com o meu lar</span><select id="filter-lar"><option value="ALL" ${selected(f.lar, 'ALL')}>Todos os animais</option><option value="COMPATIVEL" ${selected(f.lar, 'COMPATIVEL')}>Somente os que combinam</option><option value="ATENCAO" ${selected(f.lar, 'ATENCAO')}>Combinam, inclusive com pontos de atenção</option></select></label>
          ${FILTROS_REQUISITOS.map((filtro) => `<label><span class="form-label">${escapeHtml(filtro.rotulo)}</span><select data-filter-req="${filtro.chave}"><option value="">Indiferente</option>${filtro.opcoes.map(([valor, rotulo]) => `<option value="${valor}" ${selected(f.caracteristicas[filtro.chave] || '', valor)}>${escapeHtml(rotulo)}</option>`).join('')}</select></label>`).join('')}
        </div>
        ${!state.profile ? '<p class="text-sm text-muted">Para usar "Combina com o meu lar", entre na sua conta e preencha "Como é o seu lar". Os filtros de característica funcionam para todos.</p>'
          : semPerfilLar ? '<p class="text-sm text-muted">Para usar "Combina com o meu lar", preencha "Como é o seu lar" em <button type="button" data-tab="perfil" class="text-link">Minha conta</button>. Os filtros de característica funcionam normalmente.</p>' : ''}
        ${filtrandoCompat ? '<p class="text-sm text-muted">Animais cuja ficha ainda não tem essas características cadastradas não aparecem nestes filtros.</p>' : ''}
        ${temFiltros ? `<div class="filter-panel__clear"><button type="button" data-action="reset-filters" class="text-link">${ic('reset')} Limpar filtros</button></div>` : ''}
      </section>

      ${state.loading.animais ? blocoCarregando('Carregando catálogo…')
        : state.errors.animais ? blocoErro(state.errors.animais, 'recarregar-animais')
        : animais.length ? `<div class="card-grid section">${animais.map(cartaoAnimalCatalogo).join('')}</div>`
        : `<div class="empty-state section"><h3>Nenhum animal encontrado</h3><p>Não encontramos registros com os filtros selecionados.</p><button type="button" data-action="reset-filters" class="btn btn--primary btn--small">Limpar filtros</button></div>`}
    </div>`;
}

/* ------------------------------------------------------------ campanhas */

function cartaoCampanha(campanha) {
  const percentual = Math.min(100, Math.round((campanha.valor_arrecadado / campanha.valor_meta) * 100));
  const atualizacoes = campanha.campanha_atualizacoes || [];
  return `
    <article class="card campaign-card">
      <div>
        <div class="campaign-card__media"><img src="${imagemPublica({ storagePath: campanha.foto_storage_path, externalUrl: campanha.foto_url_externa, size: 'card' })}" alt="${escapeHtml(campanha.titulo)}" /><span class="campaign-card__diagnosis">Diagnóstico: ${escapeHtml(campanha.diagnostico)}</span></div>
        <div class="campaign-card__body">
          <h3>${escapeHtml(campanha.titulo)}</h3>
          <p class="campaign-card__story">${escapeHtml(campanha.historia)}</p>
          <div class="campaign-card__funding">
            <div class="campaign-card__funding-row"><span class="text-positive">Arrecadado: ${formatBRL(campanha.valor_arrecadado)}</span><span class="text-muted">Meta: ${formatBRL(campanha.valor_meta)}</span></div>
            <div class="progress"><div class="progress__bar" style="width:${percentual}%"></div></div>
            <div class="campaign-card__funding-row campaign-card__funding-row--sm"><span>Chave PIX: ${escapeHtml(campanha.chave_pix)}</span><span class="text-positive">${percentual}% concluído</span></div>
          </div>
          ${atualizacoes.length ? `<div><h4 class="block-label">${ic('info')} Atualizações da equipe (${atualizacoes.length})</h4><div class="campaign-updates">${atualizacoes.map((u) => `<div class="campaign-update"><div class="campaign-update__meta"><span>${escapeHtml(u.autor_nome)}</span><span>${formatDate(u.criado_em)}</span></div><p>${escapeHtml(u.texto)}</p></div>`).join('')}</div></div>` : ''}
        </div>
      </div>
      <div class="card-cta"><button type="button" data-action="open-pix" data-id="${campanha.id}" class="btn btn--primary btn--block">${ic('qr')} Contribuir com PIX para esta vaquinha</button></div>
    </article>`;
}

function renderCampanhas() {
  ensureLoaded('campanhas', () => listarCampanhas());
  ensureLoaded('feedDoacoes', () => listarFeedPublico(10));
  const todasCampanhas = state.cache.campanhas || [];
  const campanhas = todasCampanhas.filter((c) => c.status === 'ATIVA');
  const feed = state.cache.feedDoacoes || [];

  return `
    <div>
      ${pageHeader({
        title: 'Campanhas',
        description: 'Acompanhe arrecadações e contribua com tratamentos e ações da ONG.',
      })}

      <section class="section">
        ${sectionHeader('Campanhas ativas')}
        ${state.loading.campanhas ? blocoCarregando()
          : campanhas.length ? `<div class="card-grid">${campanhas.map(cartaoCampanha).join('')}</div>`
          : `<div class="empty-state"><p>Nenhuma campanha ativa no momento.</p></div>`}
      </section>

      <section class="card prose-card section">
        <div><h3>Transparência financeira</h3><p class="text-xs text-muted">As doações conferidas pela equipe aparecem no mural abaixo, sem identificar o doador.</p></div>
        <div class="mt-6">
          <h4 class="block-label">Últimas contribuições recebidas</h4>
          ${feed.length ? `<div class="donation-feed">${feed.map((d) => `<div class="donation-feed__item"><div><span class="donation-feed__donor">${escapeHtml(d.doador)}</span><span class="donation-feed__target">${escapeHtml(d.campanha_titulo || 'Apoio geral')}</span></div><span class="donation-feed__amount">${formatBRL(d.valor)}</span></div>`).join('')}</div>` : `<p class="text-sm text-muted">Nenhuma doação conferida publicamente ainda.</p>`}
        </div>
      </section>
    </div>`;
}

/* ------------------------------------------------------------ parceiros */

function renderParceiros() {
  ensureLoaded('parceiros', () => listarParceiros());
  const parceiros = state.cache.parceiros || [];
  return `
    <div>
      ${pageHeader({
        title: 'Parceiros',
        description: 'Conheça empresas e profissionais que apoiam a rede da ONG.',
      })}
      ${state.loading.parceiros ? blocoCarregando() : parceiros.length ? `<div class="card-grid section">${parceiros.map((parceiro) => {
        const contato = linkWhatsApp(parceiro.whatsapp || parceiro.telefone, `Olá! Encontrei a loja ${parceiro.nome} pelo aplicativo da ONG Exemplo.`);
        return `<article class="card partner-card">
          <div class="partner-card__body">
            <div class="partner-card__head"><img class="partner-card__logo" src="${imagemPublica({ storagePath: parceiro.logo_storage_path, externalUrl: parceiro.logo_url_externa, size: 'thumb' })}" alt="${escapeHtml(parceiro.nome)}" /><div><span class="badge badge--info">${tipoParceiroLabel(parceiro.tipo)}</span><h3 class="partner-card__name">${escapeHtml(parceiro.nome)}</h3></div></div>
            ${parceiro.parceiro_produtos?.length ? `<div class="product-list">${parceiro.parceiro_produtos.map((p) => `<div class="product-item"><div><strong class="product-item__name">${escapeHtml(p.nome)}</strong><span class="product-item__desc">${escapeHtml(p.descricao)}</span></div><span class="product-item__price">${formatBRL(p.preco)}</span></div>`).join('')}</div>` : ''}
            <span class="partner-card__address">${ic('pin')} ${escapeHtml(parceiro.endereco)}</span>
          </div>
          <div class="partner-card__actions">
            <a class="partner-icon-btn partner-icon-btn--whatsapp" href="${contato}" target="_blank" rel="noopener noreferrer" title="Falar no WhatsApp" aria-label="Falar no WhatsApp com ${escapeHtml(parceiro.nome)}">${icWhatsApp()}</a>
            ${parceiro.link_externo ? `<a class="partner-icon-btn" href="${sanitizeExternalUrl(parceiro.link_externo)}" target="_blank" rel="noopener noreferrer" title="Visitar site" aria-label="Visitar site de ${escapeHtml(parceiro.nome)}">${ic('globe')}</a>` : ''}
          </div>
        </article>`;
      }).join('')}</div>` : `<div class="empty-state section"><p>Nenhum parceiro cadastrado no momento.</p></div>`}
      <section class="partner-cta section">
        <div class="partner-cta__lead"><h3>Quer se tornar uma empresa parceira da ONG?</h3><p>Se você possui um pet shop, clínica veterinária ou loja de ração e deseja apoiar a causa animal, fale com nossa equipe.</p></div>
        <a class="btn btn--primary" href="${linkWhatsApp(WHATSAPP_ONG_PADRAO, 'Olá, represento uma empresa e tenho interesse em me tornar um parceiro oficial da ONG Exemplo!')}" target="_blank" rel="noopener noreferrer">Seja um parceiro credenciado</a>
      </section>
    </div>`;
}

function renderPartnerAdForm(anuncio = null) {
  const isEdit = Boolean(anuncio);
  const draft = isEdit ? getFormDraft(`partner-ad-edit:${anuncio.id}`) : { ...emptyPartnerAdForm(), ...getFormDraft('partner-ad'), ...state.partnerAdForm };
  return `
    <form id="partner-ad-form" data-draft-key="${isEdit ? `partner-ad-edit:${anuncio.id}` : 'partner-ad'}" autocomplete="off" class="card prose-card form-grid mb-6">
      <h3 class="heading-xs">${isEdit ? 'Editar anúncio' : 'Novo anúncio'}</h3>
      ${state.errors.partnerAdForm ? `<p class="alert alert--error">${escapeHtml(state.errors.partnerAdForm)}</p>` : ''}
      <label><span class="form-label">Título *</span><input name="titulo" required minlength="3" maxlength="90" value="${escapeHtml(draft.titulo ?? anuncio?.titulo ?? '')}" /></label>
      <label><span class="form-label">Descrição *</span><textarea name="descricao" required minlength="10" maxlength="600" rows="4">${escapeHtml(draft.descricao ?? anuncio?.descricao ?? '')}</textarea></label>
      <div class="filter-row">
        <label><span class="form-label">Categoria</span><input name="categoria" maxlength="60" value="${escapeHtml(draft.categoria ?? anuncio?.categoria ?? '')}" /></label>
        <label><span class="form-label">Telefone/WhatsApp *</span><input name="telefone" data-mask="phone" required maxlength="15" placeholder="(11) 98765-4321" value="${escapeHtml(draft.telefone ?? anuncio?.telefone ?? state.profile?.telefone ?? '')}" /></label>
      </div>
      <div class="filter-row">
        ${imageFileField({
          name: 'imagemArquivo',
          label: 'Imagem do anúncio',
          currentUrl: anuncio ? imagemPublica({ storagePath: anuncio.imagem_storage_path, externalUrl: anuncio.imagem_url_externa, size: 'preview' }) : '',
        })}
        <label><span class="form-label">Link externo</span><input name="linkExterno" type="url" maxlength="500" placeholder="https://..." value="${escapeHtml(draft.linkExterno ?? anuncio?.link_externo ?? '')}" /></label>
      </div>
      <label class="checkbox-field checkbox-field--boxed"><input name="ativo" type="checkbox" ${checked(draft.ativo ?? anuncio?.ativo ?? true)} /> Anúncio ativo</label>
      <div class="button-group"><button type="button" data-action="cancel-partner-ad-form" class="btn btn--secondary">Cancelar</button>${submitButton({ idleLabel: isEdit ? 'Salvar alterações' : 'Publicar anúncio', busy: state.authBusy })}</div>
    </form>`;
}

function renderAreaParceiro() {
  if (!state.session) {
    return `<div class="empty-state"><p>Entre para acessar a área do parceiro.</p><button type="button" data-tab="login" class="btn btn--primary btn--small">Entrar</button></div>`;
  }
  if (!['PARCEIRO', 'ADMIN'].includes(state.profile?.tipo)) {
    return `<div class="empty-state"><p>Esta área é exclusiva para usuários do tipo parceiro.</p></div>`;
  }

  ensureLoaded('meusAnuncios', () => listarMeusAnuncios());
  const anuncios = state.cache.meusAnuncios || [];
  const ativos = anuncios.filter((a) => a.ativo).length;
  const anuncioEditando = state.editingRecords.partnerAd;
  const atingiuLimite = ativos >= 5 && !state.editingPartnerAdId;

  return `<div>
    ${pageHeader({
      title: 'Área do Parceiro',
      description: 'Gerencie seus anúncios ativos. Cada parceiro pode manter até 5 anúncios publicados.',
      actions: `<button type="button" data-action="toggle-add-partner-ad" class="btn btn--primary" ${atingiuLimite ? 'disabled' : ''}>${ic('add')} Novo anúncio</button>`,
    })}
    <section class="section">
      <div class="row-between mb-6"><h2>Meus anúncios</h2><span class="badge ${atingiuLimite ? 'badge--pending' : 'badge--info'}">${ativos}/5 ativos</span></div>
      ${atingiuLimite ? `<p class="alert alert--error mb-6">Você atingiu o limite máximo de 5 anúncios.</p>` : ''}
      ${state.showAddPartnerAd ? renderPartnerAdForm(anuncioEditando) : ''}
      ${state.loading.meusAnuncios ? blocoCarregando()
        : anuncios.length ? `<div class="card-grid">${anuncios.map((a) => `
          <article class="card partner-ad-card">
            ${a.imagem_storage_path || a.imagem_url_externa ? `<img class="partner-ad-card__image" src="${imagemPublica({ storagePath: a.imagem_storage_path, externalUrl: a.imagem_url_externa, size: 'card' })}" alt="${escapeHtml(a.titulo)}" />` : ''}
            <div class="partner-ad-card__body">
              <div class="row-between row-between--tight"><h3>${escapeHtml(a.titulo)}</h3><span class="badge ${a.ativo ? 'badge--available' : 'badge--neutral'}">${a.ativo ? 'Ativo' : 'Inativo'}</span></div>
              <p>${escapeHtml(a.descricao)}</p>
              <div class="admin-row__meta">${escapeHtml(a.categoria || 'Sem categoria')} • ${formatDate(a.criado_em)}</div>
              <div class="button-group">
                <button type="button" data-action="edit-partner-ad" data-id="${a.id}" class="btn btn--secondary btn--small">Editar</button>
                <button type="button" data-action="toggle-partner-ad-status" data-id="${a.id}" data-value="${a.ativo ? 'false' : 'true'}" class="btn btn--secondary btn--small">${a.ativo ? 'Desativar' : 'Ativar'}</button>
                <button type="button" data-action="delete-partner-ad" data-id="${a.id}" class="btn btn--danger btn--small">Excluir</button>
              </div>
            </div>
          </article>`).join('')}</div>`
        : `<div class="empty-state"><p>Nenhum anúncio cadastrado ainda.</p></div>`}
    </section>
  </div>`;
}

/* -------------------------------------------------------------- eventos */

function renderEventos() {
  ensureLoaded('eventos', () => listarEventos());
  if (state.session) ensureLoaded('minhasInscricoes', () => listarMinhasInscricoes());
  const eventos = state.cache.eventos || [];
  const inscricoes = state.cache.minhasInscricoes || [];

  return `
    <div>
      ${pageHeader({
        title: 'Eventos',
        description: 'Veja feiras, mutirões e ações abertas à comunidade.',
      })}
      ${state.loading.eventos ? blocoCarregando() : eventos.length ? `<div class="card-grid section">${eventos.map((evento) => {
        const inscrito = inscricoes.includes(evento.id);
        return `<article class="card event-card">
          <div>
            <div class="event-card__media"><img src="${imagemPublica({ storagePath: evento.imagem_storage_path, externalUrl: evento.imagem_url_externa, size: 'card' })}" alt="${escapeHtml(evento.nome)}" loading="lazy" decoding="async" /><span class="event-card__type">${tipoEventoLabel(evento.tipo)}</span></div>
            <div class="event-card__body">
              <h3>${escapeHtml(evento.nome)}</h3>
              <p class="event-card__desc">${escapeHtml(evento.descricao)}</p>
              <div class="info-grid">
                <div class="info-box"><span class="info-box__label">Data</span><span class="info-box__value">${formatDate(evento.data)}</span></div>
                <div class="info-box"><span class="info-box__label">Horário</span><span class="info-box__value">${escapeHtml(String(evento.horario || "").slice(0, 5))}</span></div>
                <div class="info-box info-box--full"><span class="info-box__label">Local</span><span class="info-box__value">${escapeHtml(evento.local)} — ${escapeHtml(evento.endereco)}</span></div>
              </div>
              <div class="event-card__foot"><span>${ic('users')} ${evento.inscricoes_count} confirmados</span><button type="button" data-action="download-event" data-id="${evento.id}" class="text-link">${ic('download')} Baixar no calendário</button></div>
            </div>
          </div>
          <div class="card-cta"><button type="button" data-action="toggle-event" data-id="${evento.id}" class="btn ${inscrito ? 'btn--secondary' : 'btn--primary'} btn--block">${inscrito ? `${ic('check')} Presença confirmada!` : `${ic('check')} Garantir minha presença`}</button></div>
        </article>`;
      }).join('')}</div>` : `<div class="empty-state section"><p>Nenhum evento programado no momento.</p></div>`}
    </div>`;
}

/* ----------------------------------------------------------------- mapa */

function renderMapa() {
  ensureLoaded('pontosMapa', () => listarPontosMapa());
  const todos = state.cache.pontosMapa || [];
  const pontos = todos.filter((p) => state.mapType === 'ALL' || p.tipo === state.mapType);
  const selecionado = todos.find((p) => p.id === state.mapPointId) || null;
  const chips = [
    ['ALL', `Todos os pontos (${todos.length})`], ['ABRIGO', 'Abrigos'], ['CLINICA', 'Clínicas vet'],
    ['PONTO_ENTREGA', 'Pontos de coleta'], ['PETSHOP', 'Petshops'], ['PARCEIRO', 'Parceiros'], ['EVENTO', 'Eventos'],
  ];

  return `
    <div>
      ${pageHeader({
        title: 'Mapa',
        description: 'Localize abrigos, pontos de arrecadação e parceiros da rede.',
      })}
      <div class="map-chip-row section">${chips.map(([valor, rotulo]) => `<button type="button" data-action="map-filter" data-value="${valor}" class="map-chip ${state.mapType === valor ? 'map-chip--active' : ''}">${rotulo}</button>`).join('')}</div>
      ${state.loading.pontosMapa ? blocoCarregando() : `
      <div class="map-layout section">
        <div class="map-layout__primary">
          <section class="map-visual">
            <div class="map-visual__head"><span>Mapeamento da sua região</span></div>
            <div id="leaflet-map" class="leaflet-map" role="img" aria-label="Mapa com os pontos de apoio da rede"></div>
            <p class="map-visual__hint">Clique em um marcador ou card para ver os detalhes.</p>
          </section>
          <div class="map-list">${pontos.map((p) => `<button type="button" data-action="map-point" data-id="${p.id}" class="map-point-card ${selecionado?.id === p.id ? 'map-point-card--active' : ''}"><span class="badge badge--info">${tipoPontoLabel(p.tipo)}</span><h4 class="map-point-card__name">${escapeHtml(p.nome)}</h4><p class="map-point-card__addr">${escapeHtml(p.endereco)}</p></button>`).join('')}</div>
        </div>
        <aside>${selecionado ? `
          <div class="map-inspector">
            <span class="eyebrow">Detalhes do local</span>
            <h3>${escapeHtml(selecionado.nome)}</h3>
            <p class="detail-block">${escapeHtml(selecionado.descricao)}</p>
            <div class="map-inspector__details">
              <span>${ic('pin')} ${escapeHtml(selecionado.endereco)}</span>
              <span>${ic('clock')} ${escapeHtml(selecionado.horarios)}</span>
              <span>${ic('phone')} ${escapeHtml(selecionado.telefone)}</span>
            </div>
            <a class="btn btn--primary" href="${linkWhatsApp(selecionado.whatsapp || selecionado.telefone, `Olá! Gostaria de mais informações sobre o ponto ${selecionado.nome}.`)}" target="_blank" rel="noopener noreferrer">Falar no WhatsApp</a>
          </div>` : `<div class="empty-state"><p>Clique em um card ou marcador para ver os detalhes.</p></div>`}</aside>
      </div>`}
    </div>`;
}

/* --------------------------------------------------------- mapa (leaflet) */

let leafletMapaPublico = null;
let leafletMapaAdmin = null;
let leafletLocationModal = null;
// Ponto central padrão do mapa (São Paulo/SP). Ajuste para a sua cidade.
const MAPA_CENTRO_PADRAO = [-23.5505, -46.6333];
const MAPA_ZOOM_PADRAO = 12;

function marcadorPonto(tipo) {
  return window.L.divIcon({
    className: '',
    html: `<span class="map-marker-pin" style="background:${tipoPontoCor(tipo)}"><span>${tipoPontoIcone(tipo)}</span></span>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -30],
  });
}

/** Camada de satélite (Esri World Imagery, sem chave de API) usada como base padrão do mapa. */
function adicionarCamadaSatelite(mapa) {
  window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: '&copy; Esri',
    maxZoom: 19,
  }).addTo(mapa);
  window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
  }).addTo(mapa);
  mapa.attributionControl.setPrefix(false);
}

/** Desenha (ou redesenha, já que o DOM é recriado a cada render()) o mapa público da aba "Mapa". */
function desenharMapaPublico() {
  const container = document.querySelector('#leaflet-map');
  if (!container || !window.L) return;
  if (leafletMapaPublico) { leafletMapaPublico.remove(); leafletMapaPublico = null; }

  const todos = state.cache.pontosMapa || [];
  const pontos = todos.filter((p) => state.mapType === 'ALL' || p.tipo === state.mapType);
  const selecionado = todos.find((p) => p.id === state.mapPointId) || null;

  const mapa = window.L.map(container, { scrollWheelZoom: false }).setView(MAPA_CENTRO_PADRAO, MAPA_ZOOM_PADRAO);
  adicionarCamadaSatelite(mapa);

  let marcadorSelecionado = null;
  pontos.forEach((p) => {
    const marcador = window.L.marker([p.latitude, p.longitude], { icon: marcadorPonto(p.tipo) })
      .addTo(mapa)
      .bindPopup(`<strong>${escapeHtml(p.nome)}</strong><span class="map-picker-hint">${escapeHtml(tipoPontoLabel(p.tipo))}</span><br>${escapeHtml(p.endereco)}<br><span class="map-picker-hint">${escapeHtml(p.horarios)}</span>`);
    marcador.on('click', () => { state.mapPointId = p.id; render(); });
    if (selecionado?.id === p.id) marcadorSelecionado = marcador;
  });

  // Sem ponto selecionado, o mapa fica sempre centralizado em MAPA_CENTRO_PADRAO (não usa fitBounds
  // sobre os pontos cadastrados — alguns endereços de exemplo ainda têm coordenadas antigas
  // de outra cidade, e isso puxava a visão inicial pra longe da região da ONG).
  if (marcadorSelecionado) {
    mapa.setView(marcadorSelecionado.getLatLng(), Math.max(mapa.getZoom(), 15));
    marcadorSelecionado.openPopup();
  }

  leafletMapaPublico = mapa;
}

/** Mini-mapa clicável do formulário admin de cadastro de ponto: clique define latitude/longitude. */
function desenharMapaAdminPicker() {
  const container = document.querySelector('#leaflet-map-picker');
  if (!container || !window.L) return;
  if (leafletMapaAdmin) { leafletMapaAdmin.remove(); leafletMapaAdmin = null; }

  const { latitude, longitude } = state.mapPointForm;
  const centro = latitude != null && longitude != null ? [latitude, longitude] : MAPA_CENTRO_PADRAO;
  const mapa = window.L.map(container, { scrollWheelZoom: false }).setView(centro, latitude != null ? 16 : MAPA_ZOOM_PADRAO);
  adicionarCamadaSatelite(mapa);

  const tipoAtual = document.querySelector('#admin-map-point-form select[name="tipo"]')?.value || 'ABRIGO';
  let marcador = latitude != null && longitude != null
    ? window.L.marker(centro, { icon: marcadorPonto(tipoAtual) }).addTo(mapa)
    : null;

  mapa.on('click', (evento) => {
    const { lat, lng } = evento.latlng;
    state.mapPointForm.latitude = Number(lat.toFixed(6));
    state.mapPointForm.longitude = Number(lng.toFixed(6));
    if (marcador) marcador.setLatLng(evento.latlng); else marcador = window.L.marker(evento.latlng, { icon: marcadorPonto(tipoAtual) }).addTo(mapa);
    const latInput = document.querySelector('#map-picker-lat');
    const lngInput = document.querySelector('#map-picker-lng');
    if (latInput) latInput.value = state.mapPointForm.latitude;
    if (lngInput) lngInput.value = state.mapPointForm.longitude;
    const hint = document.querySelector('#map-picker-hint');
    if (hint) hint.textContent = 'Ponto marcado! Você pode clicar novamente para ajustar.';
  });

  leafletMapaAdmin = mapa;
}

/* -------------------------------------------------------------- estatuto */

function renderEstatuto() {
  return `
    <div class="content-narrow">
      ${pageHeader({
        title: 'Estatuto',
        description: 'Consulte orientações legais e canais de denúncia.',
      })}
      <section class="law-grid section">
        <article class="dark-panel law-card"><span class="highlight-panel__icon highlight-panel__icon--teal">${ic('law')}</span><h2><a href="https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2020/lei/l14064.htm" target="_blank" rel="noopener noreferrer">Lei Sansão (nº 14.064/2020)</a></h2><p>Altera a Lei de Crimes Ambientais para aumentar as penas de maus-tratos a cães e gatos.</p><ul class="law-card__list"><li>${ic('check')} Reclusão de 2 a 5 anos</li><li>${ic('check')} Multa e proibição de guarda</li><li>${ic('check')} Pena aumentada se houver morte do animal</li></ul></article>
        <article class="law-card--warning law-card"><span class="highlight-panel__icon">${ic('warning')}</span><h2>O que configura maus-tratos?</h2><p>Atos diretos e omissões que coloquem a integridade física ou psicológica do animal em risco.</p><ul><li>• Abandono em vias públicas ou imóveis vazios</li><li>• Manter acorrentado sem espaço de movimento</li><li>• Privação de água, ração e abrigo</li><li>• Agressão física sem socorro veterinário</li></ul></article>
      </section>
      <section class="card prose-card section">
        <div class="cluster"><span class="highlight-panel__icon highlight-panel__icon--rose">${ic('phone')}</span><div><h2>Canais oficiais de denúncia urgente</h2><p class="text-xs text-muted">Maus-tratos é crime flagrante. Acione as autoridades competentes:</p></div></div>
        <div class="emergency-grid">
          <div class="emergency-card"><span class="emergency-card__number">190</span><p>Polícia Militar — casos em flagrante.</p></div>
          <div class="emergency-card"><span class="emergency-card__number">181</span><p>Disque Denúncia — denúncias anônimas.</p></div>
          <div class="emergency-card"><span class="emergency-card__number">0800 61 8080</span><p>IBAMA — animais silvestres/exóticos.</p></div>
        </div>
      </section>
      ${ESTATUTO.map((item) => `<section class="card prose-card statute-section section"><span class="eyebrow">${escapeHtml(item.capitulo)}</span><h3>${escapeHtml(item.titulo)}</h3><p>${escapeHtml(item.conteudo)}</p><p>${escapeHtml(item.baseLegal)}</p></section>`).join('')}
    </div>`;
}

/* ----------------------------------------------------------------- perfil */

function linhaRegistro({ thumb, titulo, subtitulo, badge }) {
  return `<div class="record-item"><div class="record-item__main">${thumb ? `<img class="record-item__thumb" src="${thumb}" alt="" />` : ''}<div><h4>${titulo}</h4><span class="protocol-code">${subtitulo}</span></div></div>${badge}</div>`;
}

function linhaAdocaoPerfil(adocao) {
  const animal = adocao.animais || {};
  const nomeAnimal = animal.nome || 'Animal removido';
  const aprovada = ['APROVADO', 'FINALIZADO'].includes(adocao.status);
  const podeCancelar = ['RECEBIDO', 'EM_ANALISE', 'ENTREVISTA'].includes(adocao.status);
  const linkContato = linkWhatsApp(
    WHATSAPP_ONG_PADRAO,
    `Ola, equipe da ONG Exemplo! Minha adocao do(a) ${nomeAnimal} foi aprovada. Protocolo #${adocao.id.substring(0, 8)}. Gostaria de falar com o abrigo sobre os proximos passos.`,
  );

  if (!aprovada) {
    return `<article class="record-item">
      <div class="record-item__main">
        ${fotoAnimal(animal, 0, { size: 'thumb' }) ? `<img class="record-item__thumb" src="${fotoAnimal(animal, 0, { size: 'thumb' })}" alt="" />` : ''}
        <div>
          <h4>Adotando: ${escapeHtml(nomeAnimal)}</h4>
          <span class="protocol-code">Protocolo #${adocao.id.substring(0, 8)} - ${formatDate(adocao.criado_em)}</span>
        </div>
      </div>
      <div class="button-group">
        <span class="badge ${adocao.status === 'REJEITADO' ? 'badge--rejected' : 'badge--pending'}">${statusAdocaoLabel(adocao.status)}</span>
        ${podeCancelar ? `<button type="button" data-action="cancel-adoption" data-id="${adocao.id}" class="btn btn--secondary btn--small">Desistir de adotar</button>` : ''}
      </div>
    </article>`;
  }

  return `<article class="record-item adoption-win">
    <div class="record-item__main">
      ${fotoAnimal(animal, 0, { size: 'thumb' }) ? `<img class="record-item__thumb" src="${fotoAnimal(animal, 0, { size: 'thumb' })}" alt="" />` : ''}
      <div>
        <span class="badge badge--available">Adotado</span>
        <h4>Parabens, voce adotou ${escapeHtml(nomeAnimal)}!</h4>
      </div>
    </div>
    <a class="btn btn--primary btn--small" href="${linkContato}" target="_blank" rel="noopener noreferrer">${ic('info')} Falar com o abrigo</a>
  </article>`;
}

function renderPerfil() {
  const usuario = state.profile;
  ensureLoaded('minhasAdocoes', () => listarMinhasAdocoes(usuario.id));
  ensureLoaded('minhasDoacoes', () => listarMinhasDoacoes(usuario.id));
  ensureLoaded('eventos', () => listarEventos());
  ensureLoaded('minhasInscricoes', () => listarMinhasInscricoes());

  const adocoes = state.cache.minhasAdocoes || [];
  const doacoes = state.cache.minhasDoacoes || [];
  const eventos = (state.cache.eventos || []).filter((e) => (state.cache.minhasInscricoes || []).includes(e.id));
  const rascunhoPerfil = getFormDraft('profile-form');
  const larEmEdicao = hasHomeFields(rascunhoPerfil) ? homeProfileFromFlat(rascunhoPerfil) : usuario.lar;

  const badgeDoacao = (d) => `<span class="badge ${d.status === 'CONFIRMADO' ? 'badge--available' : d.status === 'REJEITADO' ? 'badge--rejected' : 'badge--pending'}">${d.status === 'CONFIRMADO' ? 'Confirmada' : d.status === 'REJEITADO' ? 'Rejeitada' : 'Aguardando'}</span>`;

  return `
    <div class="content-narrow">
      ${pageHeader({
        title: 'Minha conta',
        description: 'Acompanhe seus dados, candidaturas, doações e eventos.',
        actions: `${usuario.tipo === 'ADMIN' ? `<button type="button" data-tab="admin" class="btn btn--admin">Painel administrativo</button>` : ''}<button type="button" data-action="toggle-profile-edit" class="btn btn--secondary">${state.profileEditing ? 'Cancelar edição' : 'Editar dados'}</button>`,
      })}
      <section class="card profile-header section">
        <div class="profile-header__who">
          <span class="avatar-circle avatar-circle--lg">${escapeHtml((usuario.nome || '?').charAt(0).toUpperCase())}</span>
          <div><div class="cluster cluster--tight"><h2 class="profile-header__name">${escapeHtml(usuario.nome)}</h2><span class="badge badge--available">${usuario.tipo === 'ADMIN' ? 'Administrador' : 'Adotante'}</span></div><p class="profile-header__meta">${escapeHtml(usuario.email)} • ${escapeHtml(usuario.telefone || 'sem telefone')} • ${escapeHtml(cidadeEstadoLabel(usuario) || 'sem cidade')}</p></div>
        </div>
      </section>

      ${state.profileEditing ? '' : `
      <section class="card prose-card section">
        <div class="row-between row-between--tight">
          <h2 class="cluster cluster--tight">${ic('shop')} Como é o meu lar</h2>
          <button type="button" data-action="toggle-profile-edit" class="btn btn--secondary btn--small">${ic('edit')} ${homeProfileSummary(usuario.lar).length ? 'Editar' : 'Detalhar'}</button>
        </div>
        ${renderLarResumo(usuario.lar)}
      </section>`}

      ${state.profileEditing ? `
      <form id="profile-form" autocomplete="off" class="card prose-card section form-grid">
        <h3 class="heading-xs">Atualizar informações pessoais</h3>
        <div class="filter-row">
          <label><span class="form-label">Nome completo *</span><input name="nome" required maxlength="120" value="${escapeHtml(usuario.nome)}" /></label>
          <label><span class="form-label">Telefone/WhatsApp</span><input name="telefone" data-mask="phone" required maxlength="15" value="${escapeHtml(usuario.telefone || '')}" /></label>
          <label><span class="form-label">E-mail (somente leitura)</span><input value="${escapeHtml(usuario.email)}" disabled /></label>
        </div>
        ${renderEnderecoFields({ ...usuario, ...locationDraftFor('profile-form'), latitude: null, longitude: null }, { required: true, showMap: false })}
        <h3 class="heading-xs">Como é o seu lar</h3>
        ${renderLarFields(larEmEdicao, { variante: 'perfil' })}
        <div class="form-row-end">${state.authError ? `<p class="form-error form-error--push">${escapeHtml(state.authError)}</p>` : ''}<button type="submit" class="btn btn--primary" ${state.authBusy ? 'disabled' : ''}>${state.authBusy ? 'Salvando…' : 'Salvar alterações'}</button></div>
      </form>` : ''}

      <section class="card prose-card section">
        <h2 class="cluster cluster--tight">${ic('heart')} Minhas candidaturas de adoção (${adocoes.length})</h2>
        ${state.loading.minhasAdocoes ? blocoCarregando() : adocoes.length ? `<div class="record-list">${adocoes.map(linhaAdocaoPerfil).join('')}</div>` : `<p class="text-sm text-muted mt-3">Voce ainda nao enviou nenhuma ficha de adocao.</p>`}
      </section>

      <section class="card prose-card section">
        <h2 class="cluster cluster--tight">${ic('qr')} Minhas doações (${doacoes.length})</h2>
        ${state.loading.minhasDoacoes ? blocoCarregando() : doacoes.length ? `<div class="record-list">${doacoes.map((d) => linhaRegistro({
          titulo: `${formatBRL(d.valor)} — ${escapeHtml(d.campanhas?.titulo || 'Apoio geral')}`,
          subtitulo: formatDate(d.criada_em),
          badge: badgeDoacao(d),
        })).join('')}</div>` : `<p class="text-sm text-muted mt-3">Nenhum comprovante PIX enviado ainda.</p>`}
      </section>

      <section class="card prose-card section">
        <h2 class="cluster cluster--tight">${ic('calendar')} Eventos com presença confirmada (${eventos.length})</h2>
        ${eventos.length ? `<div class="record-list">${eventos.map((e) => linhaRegistro({
          titulo: escapeHtml(e.nome),
          subtitulo: `${formatDate(e.data)} às ${escapeHtml(String(e.horario || "").slice(0, 5))} • ${escapeHtml(e.local)}`,
          badge: '<span class="badge badge--available">Confirmado</span>',
        })).join('')}</div>` : `<p class="text-sm text-muted mt-3">Nenhuma inscrição em feira ou mutirão.</p>`}
      </section>
    </div>`;
}

/* ------------------------------------------------------- autenticação UI */

function renderLogin() {
  const loginInvalid = Boolean(state.authError);
  return `
    <div class="card form-card">
      <div class="form-heading"><h1>Entrar</h1><p>Acesse sua conta para continuar.</p></div>
      ${state.pendingAction ? `<p class="alert alert--success">Entre para continuar de onde parou.</p>` : ''}
      ${state.authNotice ? `<p class="alert alert--success">${escapeHtml(state.authNotice)}</p>` : ''}
      ${state.authError ? `<p class="alert alert--error">${escapeHtml(state.authError)}</p>` : ''}
      ${state.unconfirmedEmail ? `<p class="form-foot"><button type="button" data-action="resend-confirmation" class="text-link" ${state.authBusy ? 'disabled' : ''}>Reenviar e-mail de confirmação</button></p>` : ''}
      <form id="login-form" autocomplete="off" class="form-grid">
        <label><span class="form-label">E-mail *</span><input name="email" type="email" required autocomplete="off" value="${escapeHtml(state.loginDraft.email)}"${loginInvalid ? ' aria-invalid="true"' : ''} /></label>
        ${renderPasswordField({ autocomplete: 'off', value: state.loginDraft.password, invalid: loginInvalid })}
        <button type="submit" class="btn btn--primary btn--large" ${state.authBusy ? 'disabled' : ''}>${state.authBusy ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <p class="form-foot"><button type="button" data-tab="recuperar-senha" class="text-link">Esqueci minha senha</button></p>
      <p class="form-foot">Não tem conta? <button type="button" data-tab="cadastro" class="text-link">Cadastre-se</button></p>
    </div>`;
}

function renderCadastro() {
  const draft = getFormDraft('cadastro');
  return `
    <div class="card form-card form-card--signup">
      <div class="form-heading"><h1>Criar conta</h1><p>Informe seus dados para participar da rede.</p></div>
      ${state.authError ? `<p class="alert alert--error">${escapeHtml(state.authError)}</p>` : ''}
      <form id="cadastro-form" data-draft-key="cadastro" autocomplete="off" class="form-grid">
        <div class="signup-section">
          <h2>Dados pessoais</h2>
          <div class="signup-grid">
            <label><span class="form-label">Nome completo *</span><input name="nome" required maxlength="120" autocomplete="off" value="${escapeHtml(draft.nome ?? '')}" /></label>
            <label><span class="form-label">E-mail *</span><input name="email" type="email" required maxlength="160" autocomplete="off" value="${escapeHtml(draft.email ?? '')}" /></label>
            <label><span class="form-label">Telefone/WhatsApp *</span><input name="telefone" data-mask="phone" required maxlength="15" autocomplete="off" placeholder="(11) 99999-9999" value="${escapeHtml(draft.telefone ?? '')}" /></label>
          </div>
          ${renderEnderecoFields(signupAddressDraft(), { required: true, showMap: false, layout: 'signup' })}
        </div>
        <div class="signup-section">
          <h2>Como é o seu lar <span class="text-sm text-muted">(opcional)</span></h2>
          ${renderLarFields(hasHomeFields(draft) ? homeProfileFromFlat(draft) : emptyHomeProfile(), { variante: 'cadastro' })}
        </div>
        <div class="signup-section">
          <h2>Acesso</h2>
          <div class="signup-grid signup-grid--access">
            ${renderPasswordField({ label: 'Senha *', autocomplete: 'off', minlength: 8, value: draft.password ?? '' })}
            ${renderPasswordField({ label: 'Confirmar senha *', name: 'confirmPassword', autocomplete: 'off', minlength: 8, value: draft.confirmPassword ?? '' })}
            <label><span class="form-label">CPF (opcional)</span><input name="cpf" data-mask="cpf" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="000.000.000-00" value="${escapeHtml(draft.cpf ?? '')}" /></label>
          </div>
        </div>
        <div class="signup-actions">
          <button type="submit" class="btn btn--primary btn--large" ${state.authBusy ? 'disabled' : ''}>${state.authBusy ? 'Criando conta...' : 'Criar minha conta'}</button>
          <p class="form-foot">Ja tem conta? <button type="button" data-tab="login" class="text-link">Entrar</button></p>
        </div>
      </form>
    </div>`;
}
function renderRecuperarSenha() {
  const draft = getFormDraft('recuperar-form');
  return `
    <div class="card form-card">
      <div class="form-heading"><h1>Recuperar senha</h1><p>Enviaremos um link de redefinição para o seu e-mail.</p></div>
      ${state.authError ? `<p class="alert alert--error">${escapeHtml(state.authError)}</p>` : ''}
      ${state.authNotice ? `<p class="alert alert--success">${escapeHtml(state.authNotice)}</p>` : `
      <form id="recuperar-form" autocomplete="off" class="form-grid">
        <label><span class="form-label">E-mail cadastrado</span><input name="email" type="email" required autocomplete="off" value="${escapeHtml(draft.email ?? '')}" /></label>
        <button type="submit" class="btn btn--primary btn--large" ${state.authBusy ? 'disabled' : ''}>${state.authBusy ? 'Enviando…' : 'Enviar link de recuperação'}</button>
      </form>`}
      <p class="form-foot"><button type="button" data-tab="login" class="text-link">Voltar para o login</button></p>
    </div>`;
}

function renderRedefinirSenha() {
  const draft = getFormDraft('redefinir-form');
  return `
    <div class="card form-card">
      <div class="form-heading"><h1>Definir nova senha</h1><p>Crie uma senha nova para sua conta.</p></div>
      ${state.authError ? `<p class="alert alert--error">${escapeHtml(state.authError)}</p>` : ''}
      ${state.authNotice ? `<p class="alert alert--success">${escapeHtml(state.authNotice)}</p>` : `
      <form id="redefinir-form" autocomplete="off" class="form-grid">
        ${renderPasswordField({ label: 'Nova senha', autocomplete: 'off', minlength: 8, value: draft.password ?? '' })}
        <button type="submit" class="btn btn--primary btn--large" ${state.authBusy ? 'disabled' : ''}>${state.authBusy ? 'Salvando…' : 'Salvar nova senha'}</button>
      </form>`}
      <p class="form-foot"><button type="button" data-tab="login" class="text-link">Voltar para o login</button></p>
    </div>`;
}

/* ----------------------------------------------------------------- admin */

function abaAdmin(valor, rotulo) {
  return `<button type="button" data-action="admin-tab" data-value="${valor}" class="admin-tab ${state.adminTab === valor ? 'admin-tab--active' : ''}">${rotulo}</button>`;
}

function adminCell(label, content, className = '') {
  return `<div class="admin-table__cell ${className}" data-label="${escapeHtml(label)}">${content}</div>`;
}

function adminTable(columns, rows) {
  if (!rows.length) return '';
  const count = Math.min(Math.max(columns.length, 1), 5);
  return `
    <div class="admin-table admin-table--cols-${count}" role="table">
      <div class="admin-table__head" role="row">
        ${columns.map((column) => `<div role="columnheader">${escapeHtml(column)}</div>`).join('')}
      </div>
      <div class="admin-table__body">
        ${rows.map((row) => `<article class="admin-table__row" role="row">${row}</article>`).join('')}
      </div>
    </div>`;
}

function adminPrimaryCell({ title, meta = '', image = '', avatar = '' }) {
  return `<div class="admin-table__primary">
    ${image ? `<img class="admin-row__thumb" src="${image}" alt="" />` : avatar ? `<div class="admin-avatar">${escapeHtml(avatar)}</div>` : ''}
    <div>
      <strong class="admin-table__title">${title}</strong>
      ${meta ? `<span class="admin-row__meta">${meta}</span>` : ''}
    </div>
  </div>`;
}

function adminStatusBadge(label, type = 'neutral') {
  const classe = type === 'success' ? 'badge--available' : type === 'danger' ? 'badge--rejected' : type === 'warning' ? 'badge--pending' : 'badge--info';
  return `<span class="badge ${classe}">${escapeHtml(label)}</span>`;
}

function renderAdminAdocoes() {
  ensureLoaded('adminAdocoes', () => listarAdocoesAdmin());
  const adocoes = state.cache.adminAdocoes || [];
  const content = adminTable(['Candidato', 'Animal', 'Perfil', 'Status', 'Ações'], adocoes.map((a) => {
    const pendente = ['RECEBIDO', 'EM_ANALISE'].includes(a.status);
    const statusType = a.status === 'FINALIZADO' || a.status === 'APROVADO' ? 'success' : a.status === 'REJEITADO' ? 'danger' : 'warning';
    return [
      adminCell('Candidato', adminPrimaryCell({
        title: escapeHtml(a.usuarios?.nome || '—'),
        meta: `<span class="protocol-code">#${a.id.substring(0, 8)}</span> ${escapeHtml(a.usuarios?.telefone || '')}`,
      })),
      adminCell('Animal', adminPrimaryCell({
        title: escapeHtml(a.animais?.nome || '—'),
        meta: escapeHtml(a.motivo || '').slice(0, 120),
        image: fotoAnimal(a.animais || {}, 0, { size: 'thumb' }),
      })),
      adminCell('Perfil', `<span>${escapeHtml(a.residencia || '—')}</span><span class="admin-row__meta">${a.horas_sozinho ?? 0}h sozinho • ${escapeHtml(a.experiencia || '—')}</span><span class="admin-row__meta">${a.possui_outros_animais ? escapeHtml(a.detalhes_outros_animais || 'Tem outros pets') : 'Sem outros pets'}</span>${larResumoAdmin(a.usuarios?.lar)}`),
      adminCell('Status', adminStatusBadge(statusAdocaoLabel(a.status), statusType)),
      adminCell('Ações', pendente ? `<div class="admin-row__actions"><button type="button" data-action="approve-adoption" data-id="${a.id}" class="btn btn--primary btn--small">${ic('check')} Aprovar</button><button type="button" data-action="reject-adoption" data-id="${a.id}" class="btn btn--danger btn--small">${ic('close')} Recusar</button></div>` : '<span class="admin-row__meta">Sem ação pendente</span>', 'admin-table__cell--actions'),
    ].join('');
  }));
  return renderResourceState({
    loading: state.loading.adminAdocoes,
    error: state.errors.adminAdocoes,
    empty: !adocoes.length,
    retryAction: 'recarregar-admin-adocoes',
    emptyMessage: 'Nenhuma candidatura registrada até o momento.',
    content,
  });
}

function renderAdminDoacoes() {
  ensureLoaded('adminDoacoes', () => listarDoacoesAdmin());
  const doacoes = state.cache.adminDoacoes || [];
  const content = adminTable(['Doador', 'Destino', 'Valor', 'Status', 'Ações'], doacoes.map((d) => {
    const statusLabel = d.status === 'CONFIRMADO' ? 'Recebido' : d.status === 'REJEITADO' ? 'Rejeitado' : 'Aguardando conferência';
    const statusType = d.status === 'CONFIRMADO' ? 'success' : d.status === 'REJEITADO' ? 'danger' : 'warning';
    return [
      adminCell('Doador', adminPrimaryCell({ title: escapeHtml(d.nome_doador), meta: escapeHtml(d.email_doador || 'sem e-mail') })),
      adminCell('Destino', `<strong>${escapeHtml(d.campanhas?.titulo || 'Apoio geral')}</strong>`),
      adminCell('Valor', `<span class="admin-row__amount">${formatBRL(d.valor)}</span>`),
      adminCell('Status', adminStatusBadge(statusLabel, statusType)),
      adminCell('Ações', d.status === 'PENDENTE' ? `<div class="admin-row__actions"><button type="button" data-action="approve-donation" data-id="${d.id}" class="btn btn--primary btn--small">Marcar como recebido</button><button type="button" data-action="reject-donation" data-id="${d.id}" class="btn btn--danger btn--small">Rejeitar</button></div>` : '<span class="admin-row__meta">Sem ação pendente</span>', 'admin-table__cell--actions'),
    ].join('');
  }));
  return renderResourceState({
    loading: state.loading.adminDoacoes,
    error: state.errors.adminDoacoes,
    empty: !doacoes.length,
    retryAction: 'recarregar-admin-doacoes',
    emptyMessage: 'Nenhuma doação registrada até o momento.',
    content,
  });
}

function renderAnimalAdminForm(animal = null, { modal = false } = {}) {
  const isEdit = Boolean(animal);
  const draft = isEdit ? getFormDraft('admin-animal-form') : getFormDraft('admin-animal');
  const fotoAtual = animal ? fotoAnimal(animal, 0, { size: 'preview' }) : '';
  const requisitosAtuais = hasRequirementFields(draft) ? animalRequirementsFromFlat(draft) : animal?.requisitos_lar;
  return `
    <form id="admin-animal-form" data-draft-key="${isEdit ? 'admin-animal-form' : 'admin-animal'}" autocomplete="off" class="${modal ? 'form-grid' : 'card prose-card form-grid mb-6'}">
      ${modal ? '' : `<h3 class="heading-xs">${isEdit ? 'Editar animal' : 'Novo resgatado'}</h3>`}
      ${state.errors.adminAnimalForm ? `<div class="alert alert--error" role="alert"><p>${escapeHtml(state.errors.adminAnimalForm)}</p>${state.errors.adminAnimalConflict ? '<button type="button" data-action="reload-animal-edit" class="btn btn--secondary btn--small">Recarregar dados atuais</button>' : ''}</div>` : ''}
      <div class="filter-row">
        <label><span class="form-label">Nome do pet *</span><input name="nome" required maxlength="80" placeholder="Ex: Paçoca" value="${escapeHtml(draft.nome ?? animal?.nome ?? '')}" /></label>
        <label><span class="form-label">Espécie *</span><select name="especie"><option value="CAO" ${selected(draft.especie ?? animal?.especie, 'CAO')}>Cão</option><option value="GATO" ${selected(draft.especie ?? animal?.especie, 'GATO')}>Gato</option><option value="OUTRO" ${selected(draft.especie ?? animal?.especie, 'OUTRO')}>Outro</option></select></label>
        <label><span class="form-label">Gênero *</span><select name="genero"><option value="NAO_INFORMADO" ${selected(draft.genero ?? animal?.genero, 'NAO_INFORMADO')}>Não informado</option><option value="MACHO" ${selected(draft.genero ?? animal?.genero, 'MACHO')}>Macho</option><option value="FEMEA" ${selected(draft.genero ?? animal?.genero, 'FEMEA')}>Fêmea</option></select></label>
        <label><span class="form-label">É dócil?</span><select name="docil"><option value="" ${selected(draft.docil ?? (animal?.docil ?? ''), '')}>Não informado</option><option value="true" ${selected(String(draft.docil ?? animal?.docil), 'true')}>Sim</option><option value="false" ${selected(String(draft.docil ?? animal?.docil), 'false')}>Não</option></select></label>
      </div>
      <div class="filter-row">
        <label><span class="form-label">Raça</span><input name="raca" maxlength="80" placeholder="SRD (Sem Raça Definida)" value="${escapeHtml(draft.raca ?? animal?.raca ?? '')}" /></label>
        <label><span class="form-label">Idade aproximada</span><input name="idade" maxlength="40" placeholder="1 ano" value="${escapeHtml(draft.idade ?? animal?.idade_aproximada ?? '')}" /></label>
        <label><span class="form-label">Porte</span><select name="porte"><option value="PORTE_PEQUENO" ${selected(draft.porte ?? animal?.porte, 'PORTE_PEQUENO')}>Pequeno</option><option value="PORTE_MEDIO" ${selected(draft.porte ?? animal?.porte ?? 'PORTE_MEDIO', 'PORTE_MEDIO')}>Médio</option><option value="PORTE_GRANDE" ${selected(draft.porte ?? animal?.porte, 'PORTE_GRANDE')}>Grande</option></select></label>
      </div>
      <label><span class="form-label">Local de resgate</span><input name="localResgate" maxlength="120" value="${escapeHtml(draft.localResgate ?? animal?.local_resgate ?? '')}" /></label>
      ${renderEnderecoFields({ ...getEnderecoFromEntity(animal || {}), ...draft, ...locationDraftFor('admin-animal-form') }, { required: false, showMap: true, mapOptional: true })}
      ${renderRequisitosAnimalFields(requisitosAtuais)}
      ${imageFileField({ name: 'fotoArquivo', label: 'Foto principal', currentUrl: fotoAtual })}
      <label><span class="form-label">História do resgate *</span><textarea name="historia" required minlength="10" maxlength="900" rows="3">${escapeHtml(draft.historia ?? animal?.historia ?? '')}</textarea></label>
      <div class="button-group"><button type="button" data-action="${modal ? 'cancel-animal-edit' : 'cancel-animal-form'}" class="btn btn--secondary" ${state.authBusy ? 'disabled' : ''}>Cancelar</button>${submitButton({ idleLabel: isEdit ? 'Salvar alterações' : 'Salvar cadastro', busy: state.authBusy })}</div>
    </form>`;
}

function renderAnimalEditModal(animal) {
  if (!animal) return '';
  return `
    <div class="modal-backdrop">
      <section class="modal-panel modal-panel--wide modal-panel--form" role="dialog" aria-modal="true" aria-labelledby="animal-edit-title">
        <header class="modal-form__header">
          <div><span class="modal-panel__subtitle">Cadastro de animal</span><h2 id="animal-edit-title" tabindex="-1">Editar ${escapeHtml(animal.nome)}</h2></div>
          <button type="button" data-action="cancel-animal-edit" class="modal-close modal-close--inline" aria-label="Cancelar edição" ${state.authBusy ? 'disabled' : ''}>${ic('close')}</button>
        </header>
        <div class="modal-form__body">${renderAnimalAdminForm(animal, { modal: true })}</div>
      </section>
    </div>`;
}

function renderLocationModal() {
  const modal = state.locationModal;
  if (!modal) return '';
  const endereco = modal.draft || {};
  const resumo = composeAddress(endereco);
  return `
    <div class="modal-backdrop modal-backdrop--location">
      <div class="location-modal" role="dialog" aria-modal="true" aria-label="Selecionar localização">
        <div class="location-modal__bar">
          <div class="location-search">
            <input id="location-search-input" type="search" maxlength="180" placeholder="Pesquisar endereço..." value="${escapeHtml(modal.search || '')}" />
            <button type="button" data-action="location-search" class="btn btn--secondary btn--small">Buscar</button>
          </div>
          <button type="button" data-action="close-location-map" class="modal-close modal-close--inline" aria-label="Fechar">×</button>
        </div>
        ${modal.error ? `<p class="alert alert--error">${escapeHtml(modal.error)}</p>` : ''}
        ${modal.status ? `<p class="alert alert--success">${escapeHtml(modal.status)}</p>` : ''}
        <div id="leaflet-location-modal" class="leaflet-map leaflet-map--modal"></div>
        ${modal.results?.length ? `<div class="location-results">${modal.results.map((item, index) => `<button type="button" data-action="location-result" data-index="${index}">${escapeHtml(item.displayName || composeAddress(item))}</button>`).join('')}</div>` : ''}
        <div class="location-modal__footer">
          <div class="location-modal__summary"><strong>Localização selecionada</strong><span>${resumo ? escapeHtml(resumo) : 'Clique no mapa, pesquise um endereço ou use sua localização atual.'}</span></div>
          <div class="button-group">
            <button type="button" data-action="use-current-location" class="btn btn--secondary">Usar minha localização</button>
            <button type="button" data-action="close-location-map" class="btn btn--secondary">Cancelar</button>
            <button type="button" data-action="confirm-location-map" class="btn btn--primary" ${endereco.latitude === '' || endereco.latitude == null ? 'disabled' : ''}>Confirmar localização</button>
          </div>
        </div>
      </div>
    </div>`;
}

function locationIcon() {
  return window.L.divIcon({
    className: '',
    html: '<span class="map-marker-pin map-marker-pin--selected"><span>PT</span></span>',
    iconSize: [36, 36],
    iconAnchor: [18, 36],
  });
}

async function updateLocationDraftFromPoint(latlng, { reverse = true } = {}) {
  if (!state.locationModal) return;
  const base = {
    ...(state.locationModal.draft || {}),
    latitude: Number(latlng.lat.toFixed(6)),
    longitude: Number(latlng.lng.toFixed(6)),
  };
  state.locationModal.draft = base;
  state.locationModal.error = '';
  if (reverse) {
    state.locationModal.status = 'Buscando endereço...';
    render();
    try {
      const encontrado = await reverseGeocode(base.latitude, base.longitude);
      state.locationModal.draft = { ...base, ...encontrado, numero: encontrado.numero || base.numero || '' };
      if (encontrado.estado) await carregarCidades(encontrado.estado, { silent: true });
      state.locationModal.status = encontrado.numero
        ? 'Endereço encontrado. Confira os dados antes de confirmar.'
        : 'Endereço encontrado sem número. Preencha o número manualmente no formulário.';
    } catch (erro) {
      state.locationModal.status = '';
      state.locationModal.error = 'Não foi possível identificar automaticamente o endereço deste ponto. Confira ou preencha os campos manualmente.';
    }
    render();
  } else {
    render();
  }
}

function desenharMapaLocationModal() {
  const container = document.querySelector('#leaflet-location-modal');
  if (!container || !window.L || !state.locationModal) return;
  if (leafletLocationModal) { leafletLocationModal.remove(); leafletLocationModal = null; }

  const endereco = state.locationModal.draft || {};
  const hasPoint = endereco.latitude !== '' && endereco.latitude != null && endereco.longitude !== '' && endereco.longitude != null;
  const centro = hasPoint ? [Number(endereco.latitude), Number(endereco.longitude)] : MAPA_CENTRO_PADRAO;
  const mapa = window.L.map(container, { scrollWheelZoom: true }).setView(centro, hasPoint ? 17 : MAPA_ZOOM_PADRAO);
  adicionarCamadaSatelite(mapa);

  let marcador = hasPoint
    ? window.L.marker(centro, { icon: locationIcon(), draggable: true }).addTo(mapa)
    : null;

  const setPoint = (latlng, reverse = true) => {
    if (marcador) marcador.setLatLng(latlng);
    else {
      marcador = window.L.marker(latlng, { icon: locationIcon(), draggable: true }).addTo(mapa);
      marcador.on('dragend', (event) => updateLocationDraftFromPoint(event.target.getLatLng()));
    }
    updateLocationDraftFromPoint(latlng, { reverse });
  };

  if (marcador) marcador.on('dragend', (event) => updateLocationDraftFromPoint(event.target.getLatLng()));
  mapa.on('click', (event) => setPoint(event.latlng));
  setTimeout(() => mapa.invalidateSize(), 120);
  leafletLocationModal = mapa;
}

function renderAdminAnimais() {
  ensureLoaded('adminAnimais', () => listarAnimais({ incluirRestritos: true }));
  const animais = state.cache.adminAnimais || [];
  return `<div>
    <div class="admin-toolbar"><h2>Animais</h2><button type="button" data-action="toggle-add-animal" class="btn btn--primary">${ic('add')} Novo animal</button></div>
    ${state.showAddAnimal ? renderAnimalAdminForm() : ''}
    ${renderResourceState({ loading: state.loading.adminAnimais, error: state.errors.adminAnimais, empty: !animais.length, retryAction: 'recarregar-admin-animais', emptyMessage: 'Nenhum animal cadastrado.', content: adminTable(['Animal', 'Perfil', 'Local', 'Ações'], animais.map((a) => [
      adminCell('Animal', adminPrimaryCell({ title: escapeHtml(a.nome), meta: `${escapeHtml(a.raca || 'SRD')} • ${statusAnimalLabel(a.status)}`, image: fotoAnimal(a, 0, { size: 'thumb' }) })),
      adminCell('Perfil', `<span>${especieLabel(a.especie)} • ${generoLabel(a.genero)}</span><span class="admin-row__meta">${porteLabel(a.porte)}${a.docil == null ? '' : ` • ${a.docil ? 'Dócil' : 'Não dócil'}`}</span>`),
      adminCell('Local', `<span>${escapeHtml(cidadeEstadoLabel(a) || cidadeCurta(a.cidade) || '—')}</span><span class="admin-row__meta">${escapeHtml(a.local_resgate || '')}</span>`),
      adminCell('Ações', `<div class="admin-row__actions">
          <button type="button" data-action="edit-animal" data-id="${a.id}" class="icon-btn icon-btn--muted" title="Editar" aria-label="Editar ${escapeHtml(a.nome)}">${ic('edit')}</button>
          ${a.status === 'INATIVO'
            ? `<button type="button" data-action="reativar-animal" data-id="${a.id}" class="icon-btn icon-btn--muted" title="Reativar" aria-label="Reativar ${escapeHtml(a.nome)}">${ic('back')}</button>`
            : `<button type="button" data-action="inativar-animal" data-id="${a.id}" class="icon-btn icon-btn--muted" title="Inativar (ex.: falecimento)" aria-label="Inativar ${escapeHtml(a.nome)}">${ic('block')}</button>`}
          <button type="button" data-action="delete-animal" data-id="${a.id}" class="icon-btn" title="Excluir" aria-label="Excluir ${escapeHtml(a.nome)}">${ic('delete')}</button>
        </div>`, 'admin-table__cell--actions'),
    ].join(''))) })}
  </div>`;
}

function acoesStatusCampanha(c) {
  if (c.status === 'CONCLUIDA') {
    return `<button type="button" data-action="campanha-status" data-id="${c.id}" data-value="ATIVA" class="icon-btn icon-btn--muted" title="Reabrir campanha" aria-label="Reabrir campanha ${escapeHtml(c.titulo)}">${ic('back')}</button>`;
  }
  if (c.status === 'PAUSADA') {
    return `
      <button type="button" data-action="campanha-status" data-id="${c.id}" data-value="ATIVA" class="icon-btn icon-btn--muted" title="Reativar" aria-label="Reativar campanha ${escapeHtml(c.titulo)}">${ic('play')}</button>
      <button type="button" data-action="campanha-status" data-id="${c.id}" data-value="CONCLUIDA" class="icon-btn icon-btn--muted" title="Marcar como concluída" aria-label="Concluir campanha ${escapeHtml(c.titulo)}">${ic('check')}</button>`;
  }
  return `
    <button type="button" data-action="campanha-status" data-id="${c.id}" data-value="PAUSADA" class="icon-btn icon-btn--muted" title="Pausar" aria-label="Pausar campanha ${escapeHtml(c.titulo)}">${ic('pause')}</button>
    <button type="button" data-action="campanha-status" data-id="${c.id}" data-value="CONCLUIDA" class="icon-btn icon-btn--muted" title="Marcar como concluída" aria-label="Concluir campanha ${escapeHtml(c.titulo)}">${ic('check')}</button>`;
}

function campanhaFormValues(campanha = null) {
  const draft = campanha ? {} : { ...getFormDraft('admin-campanha'), ...state.adminCampaignForm };
  return {
    titulo: draft.titulo ?? campanha?.titulo ?? '',
    valorMeta: draft.valorMeta ?? campanha?.valor_meta ?? '',
    foto: draft.foto ?? campanha?.foto_url_externa ?? '',
    chavePix: draft.chavePix ?? campanha?.chave_pix ?? '',
    nomeFavorecidoPix: draft.nomeFavorecidoPix ?? campanha?.nome_favorecido_pix ?? '',
    historia: draft.historia ?? campanha?.historia ?? '',
    diagnostico: draft.diagnostico ?? campanha?.diagnostico ?? '',
  };
}

function renderCampanhaAdminForm(campanha = null) {
  const isEdit = Boolean(campanha);
  const draft = campanhaFormValues(campanha);
  const fotoAtual = campanha ? imagemPublica({ storagePath: campanha.foto_storage_path, externalUrl: campanha.foto_url_externa, size: 'preview' }) : '';
  return `
    <form id="admin-campanha-form" data-draft-key="${isEdit ? '' : 'admin-campanha'}" autocomplete="off" class="card prose-card form-grid mb-6">
      <h3 class="heading-xs">${isEdit ? 'Editar campanha' : 'Nova campanha'}</h3>
      ${state.errors.adminCampanhaForm ? `<p class="alert alert--error">${escapeHtml(state.errors.adminCampanhaForm)}</p>` : ''}
      <label><span class="form-label">Título *</span><input name="titulo" required minlength="3" maxlength="120" placeholder="Ex: Cirurgia urgente do Thor" value="${escapeHtml(draft.titulo)}" /></label>
      <div class="filter-row">
        <label><span class="form-label">Meta (R$) *</span><input name="valorMeta" type="number" min="1" max="999999" step="0.01" required placeholder="1500.00" value="${escapeHtml(draft.valorMeta)}" /></label>
        ${imageFileField({ name: 'fotoArquivo', label: 'Foto da campanha', currentUrl: fotoAtual })}
      </div>
      <div class="filter-row">
        <label><span class="form-label">Chave PIX *</span><input name="chavePix" required maxlength="120" placeholder="doacoes@example.org" value="${escapeHtml(draft.chavePix)}" /></label>
        <label><span class="form-label">Nome do favorecido PIX *</span><input name="nomeFavorecidoPix" required maxlength="120" placeholder="ONG Exemplo" value="${escapeHtml(draft.nomeFavorecidoPix)}" /></label>
      </div>
      <label><span class="form-label">História/motivo *</span><textarea name="historia" required minlength="10" maxlength="1200" rows="3">${escapeHtml(draft.historia)}</textarea></label>
      <label><span class="form-label">Diagnóstico/uso da verba *</span><textarea name="diagnostico" required minlength="5" maxlength="700" rows="2">${escapeHtml(draft.diagnostico)}</textarea></label>
      <div class="button-group"><button type="button" data-action="cancel-campanha-form" class="btn btn--secondary">Cancelar</button>${submitButton({ idleLabel: isEdit ? 'Salvar alterações' : 'Salvar campanha', busy: state.authBusy })}</div>
    </form>`;
}

function renderAdminCampanhas() {
  ensureLoaded('campanhas', () => listarCampanhas());
  const campanhas = state.cache.campanhas || [];
  const campanhaEditando = state.editingRecords.campanha;
  return `<div>
    <div class="admin-toolbar"><h2>Campanhas</h2><button type="button" data-action="toggle-add-campanha" class="btn btn--primary">${ic('add')} Nova campanha</button></div>
    ${state.showAddCampanha ? renderCampanhaAdminForm(campanhaEditando) : ''}
    ${renderResourceState({ loading: state.loading.campanhas, error: state.errors.campanhas, empty: !campanhas.length, retryAction: 'recarregar-admin-campanhas', emptyMessage: 'Nenhuma campanha cadastrada.', content: adminTable(['Campanha', 'Arrecadação', 'Status', 'Ações'], campanhas.map((c) => [
      adminCell('Campanha', adminPrimaryCell({ title: escapeHtml(c.titulo), meta: escapeHtml(c.diagnostico || '') })),
      adminCell('Arrecadação', `<span class="admin-row__amount">${formatBRL(c.valor_arrecadado)}</span><span class="admin-row__meta">Meta ${formatBRL(c.valor_meta)}</span>`),
      adminCell('Status', adminStatusBadge(statusCampanhaLabel(c.status), c.status === 'ATIVA' ? 'success' : c.status === 'CONCLUIDA' ? 'neutral' : 'warning')),
      adminCell('Ações', `<div class="admin-row__actions">
          <button type="button" data-action="edit-campanha" data-id="${c.id}" class="icon-btn icon-btn--muted" title="Editar" aria-label="Editar campanha ${escapeHtml(c.titulo)}">${ic('edit')}</button>
          ${acoesStatusCampanha(c)}
          <button type="button" data-action="delete-campanha" data-id="${c.id}" class="icon-btn" title="Excluir" aria-label="Excluir campanha ${escapeHtml(c.titulo)}">${ic('delete')}</button>
        </div>`, 'admin-table__cell--actions'),
    ].join(''))) })}
  </div>`;
}

const TIPOS_PONTO_MAPA = ['ABRIGO', 'CLINICA', 'PONTO_ENTREGA', 'PETSHOP', 'PARCEIRO', 'EVENTO'];

function renderMapPointAdminForm(ponto = null) {
  const isEdit = Boolean(ponto);
  const draft = getFormDraft(isEdit ? `admin-map-point-edit:${ponto.id}` : 'admin-map-point');
  const endereco = { ...getEnderecoFromEntity(ponto || {}), ...draft, ...state.mapPointForm, ...locationDraftFor('admin-map-point-form') };
  return `
    <form id="admin-map-point-form" data-draft-key="${isEdit ? `admin-map-point-edit:${ponto.id}` : 'admin-map-point'}" autocomplete="off" class="card prose-card form-grid mb-6">
      <h3 class="heading-xs">${isEdit ? 'Editar ponto no mapa' : 'Novo ponto no mapa'}</h3>
      ${state.errors.adminMapPointForm ? `<p class="alert alert--error">${escapeHtml(state.errors.adminMapPointForm)}</p>` : ''}
      <div class="filter-row">
        <label><span class="form-label">Tipo *</span><select name="tipo">${TIPOS_PONTO_MAPA.map((t) => `<option value="${t}" ${selected(draft.tipo ?? ponto?.tipo, t)}>${tipoPontoLabel(t)}</option>`).join('')}</select></label>
        <label><span class="form-label">Nome do local *</span><input name="nome" required minlength="3" maxlength="100" placeholder="Ex: Petshop Amigo Fiel" value="${escapeHtml(draft.nome ?? ponto?.nome ?? '')}" /></label>
      </div>
      ${renderEnderecoFields(endereco, { required: true, showMap: true })}
      <div class="filter-row">
        <label><span class="form-label">Contato (pessoa/setor) *</span><input name="contato" required maxlength="80" placeholder="Ex: Recepção" value="${escapeHtml(draft.contato ?? ponto?.contato ?? '')}" /></label>
        <label><span class="form-label">Telefone *</span><input name="telefone" data-mask="phone" required maxlength="15" placeholder="(11) 98765-4321" value="${escapeHtml(draft.telefone ?? ponto?.telefone ?? '')}" /></label>
      </div>
      <div class="filter-row">
        <label><span class="form-label">WhatsApp *</span><input name="whatsapp" data-mask="phone" required maxlength="15" placeholder="(11) 98765-4321" value="${escapeHtml(draft.whatsapp ?? ponto?.whatsapp ?? '')}" /></label>
        <label><span class="form-label">Horário de funcionamento *</span><input name="horarios" required maxlength="120" placeholder="Segunda a sábado, 8h às 18h" value="${escapeHtml(draft.horarios ?? ponto?.horarios ?? '')}" /></label>
      </div>
      <label><span class="form-label">Descrição *</span><textarea name="descricao" required minlength="10" maxlength="700" rows="3" placeholder="Como esse local apoia a rede de proteção animal">${escapeHtml(draft.descricao ?? ponto?.descricao ?? '')}</textarea></label>
      <div class="button-group"><button type="button" data-action="cancel-map-point-form" class="btn btn--secondary">Cancelar</button>${submitButton({ idleLabel: isEdit ? 'Salvar alterações' : 'Salvar ponto no mapa', busy: state.authBusy })}</div>
    </form>`;
}

function renderAdminMapa() {
  ensureLoaded('pontosMapa', () => listarPontosMapa());
  const pontos = state.cache.pontosMapa || [];
  const pontoEditando = state.editingRecords.mapPoint;
  return `<div>
    <div class="admin-toolbar"><h2>Mapa</h2><button type="button" data-action="toggle-add-map-point" class="btn btn--primary">${ic('add')} Novo ponto</button></div>
    ${state.showAddMapPoint ? renderMapPointAdminForm(pontoEditando) : ''}
    ${renderResourceState({ loading: state.loading.pontosMapa, error: state.errors.pontosMapa, empty: !pontos.length, retryAction: 'recarregar-admin-mapa', emptyMessage: 'Nenhum ponto cadastrado no mapa ainda.', content: adminTable(['Ponto', 'Endereço', 'Contato', 'Ações'], pontos.map((p) => [
      adminCell('Ponto', adminPrimaryCell({ title: escapeHtml(p.nome), meta: `${tipoPontoLabel(p.tipo)}${p.ativo ? '' : ' • Inativo'}` })),
      adminCell('Endereço', `<span>${escapeHtml(composeAddress(getEnderecoFromEntity(p)) || cidadeEstadoLabel(p) || cidadeCurta(p.cidade) || '—')}</span>`),
      adminCell('Contato', `<span>${escapeHtml(p.contato || '—')}</span><span class="admin-row__meta">${escapeHtml(p.telefone || '')}</span>`),
      adminCell('Ações', `<div class="admin-row__actions">
          <button type="button" data-action="edit-map-point" data-id="${p.id}" class="icon-btn icon-btn--muted" title="Editar" aria-label="Editar ${escapeHtml(p.nome)}">${ic('edit')}</button>
          ${p.ativo
            ? `<button type="button" data-action="inativar-map-point" data-id="${p.id}" class="icon-btn icon-btn--muted" title="Remover do mapa público" aria-label="Inativar ${escapeHtml(p.nome)}">${ic('block')}</button>`
            : `<button type="button" data-action="reativar-map-point" data-id="${p.id}" class="icon-btn icon-btn--muted" title="Voltar ao mapa público" aria-label="Reativar ${escapeHtml(p.nome)}">${ic('back')}</button>`}
          <button type="button" data-action="delete-map-point" data-id="${p.id}" class="icon-btn" title="Excluir" aria-label="Excluir ${escapeHtml(p.nome)}">${ic('delete')}</button>
        </div>`, 'admin-table__cell--actions'),
    ].join(''))) })}
  </div>`;
}

const TIPOS_EVENTO = ['FEIRA_ADOCAO', 'MUTIRAO_CASTRACAO', 'BAZAR', 'EVENTO_BENEFICENTE'];

function renderEventoAdminForm(evento = null) {
  const isEdit = Boolean(evento);
  const draft = getFormDraft(isEdit ? `admin-evento-edit:${evento.id}` : 'admin-evento');
  return `
    <form id="admin-evento-form" data-draft-key="${isEdit ? `admin-evento-edit:${evento.id}` : 'admin-evento'}" autocomplete="off" class="card prose-card form-grid mb-6">
      <h3 class="heading-xs">${isEdit ? 'Editar evento' : 'Novo evento'}</h3>
      ${state.errors.adminEventoForm ? `<p class="alert alert--error">${escapeHtml(state.errors.adminEventoForm)}</p>` : ''}
      <div class="filter-row">
        <label><span class="form-label">Nome *</span><input name="nome" required minlength="3" maxlength="120" value="${escapeHtml(draft.nome ?? evento?.nome ?? '')}" /></label>
        <label><span class="form-label">Tipo *</span><select name="tipo">${TIPOS_EVENTO.map((t) => `<option value="${t}" ${selected(draft.tipo ?? evento?.tipo, t)}>${tipoEventoLabel(t)}</option>`).join('')}</select></label>
      </div>
      <div class="filter-row">
        <label><span class="form-label">Data *</span><input name="data" type="date" required ${evento ? '' : `min="${todayIso()}"`} value="${escapeHtml(draft.data ?? evento?.data ?? '')}" /></label>
        <label><span class="form-label">Horário *</span><input name="horario" type="time" required value="${escapeHtml(draft.horario ?? evento?.horario ?? '')}" /></label>
      </div>
      <label><span class="form-label">Local *</span><input name="local" required maxlength="120" value="${escapeHtml(draft.local ?? evento?.local ?? '')}" /></label>
      ${renderEnderecoFields({ ...getEnderecoFromEntity(evento || {}), ...draft, ...locationDraftFor('admin-evento-form') }, { required: true, showMap: true })}
      ${imageFileField({
        name: 'imagemArquivo',
        label: 'Imagem do evento',
        currentUrl: evento ? imagemPublica({ storagePath: evento.imagem_storage_path, externalUrl: evento.imagem_url_externa, size: 'preview' }) : '',
      })}
      <label><span class="form-label">Descrição *</span><textarea name="descricao" required minlength="10" maxlength="900" rows="3">${escapeHtml(draft.descricao ?? evento?.descricao ?? '')}</textarea></label>
      <div class="button-group"><button type="button" data-action="cancel-evento-form" class="btn btn--secondary">Cancelar</button>${submitButton({ idleLabel: isEdit ? 'Salvar alterações' : 'Salvar evento', busy: state.authBusy })}</div>
    </form>`;
}

function renderAdminEventos() {
  ensureLoaded('eventos', () => listarEventos());
  const eventos = state.cache.eventos || [];
  const eventoEditando = state.editingRecords.evento;
  return `<div>
    <div class="admin-toolbar"><h2>Eventos</h2><button type="button" data-action="toggle-add-evento" class="btn btn--primary">${ic('add')} Novo evento</button></div>
    ${state.showAddEvento ? renderEventoAdminForm(eventoEditando) : ''}
    ${renderResourceState({ loading: state.loading.eventos, error: state.errors.eventos, empty: !eventos.length, retryAction: 'recarregar-admin-eventos', emptyMessage: 'Nenhum evento cadastrado.', content: adminTable(['Evento', 'Data', 'Local', 'Ações'], eventos.map((e) => [
      adminCell('Evento', adminPrimaryCell({ title: escapeHtml(e.nome), meta: tipoEventoLabel(e.tipo) })),
      adminCell('Data', `<span>${formatDate(e.data)}</span><span class="admin-row__meta">${escapeHtml(String(e.horario || "").slice(0, 5))}</span>`),
      adminCell('Local', `<span>${escapeHtml(e.local || '—')}</span><span class="admin-row__meta">${escapeHtml(cidadeEstadoLabel(e) || cidadeCurta(e.cidade) || '')}</span>`),
      adminCell('Ações', `<div class="admin-row__actions">
          <button type="button" data-action="edit-evento" data-id="${e.id}" class="icon-btn icon-btn--muted" title="Editar" aria-label="Editar ${escapeHtml(e.nome)}">${ic('edit')}</button>
          <button type="button" data-action="delete-evento" data-id="${e.id}" class="icon-btn" title="Excluir" aria-label="Excluir ${escapeHtml(e.nome)}">${ic('delete')}</button>
        </div>`, 'admin-table__cell--actions'),
    ].join(''))) })}
  </div>`;
}

const TIPOS_PARCEIRO = ['PETSHOP', 'CLINICA_VET', 'ALIMENTOS', 'SERVICOS', 'OUTROS'];

function renderParceiroAdminForm(parceiro = null) {
  const isEdit = Boolean(parceiro);
  const draft = getFormDraft(isEdit ? `admin-parceiro-edit:${parceiro.id}` : 'admin-parceiro');
  return `
    <form id="admin-parceiro-form" data-draft-key="${isEdit ? `admin-parceiro-edit:${parceiro.id}` : 'admin-parceiro'}" autocomplete="off" class="card prose-card form-grid mb-6">
      <h3 class="heading-xs">${isEdit ? 'Editar parceiro' : 'Novo parceiro'}</h3>
      ${state.errors.adminParceiroForm ? `<p class="alert alert--error">${escapeHtml(state.errors.adminParceiroForm)}</p>` : ''}
      <div class="filter-row">
        <label><span class="form-label">Nome *</span><input name="nome" required minlength="3" maxlength="120" value="${escapeHtml(draft.nome ?? parceiro?.nome ?? '')}" /></label>
        <label><span class="form-label">Tipo *</span><select name="tipo">${TIPOS_PARCEIRO.map((t) => `<option value="${t}" ${selected(draft.tipo ?? parceiro?.tipo, t)}>${tipoParceiroLabel(t)}</option>`).join('')}</select></label>
      </div>
      <div class="filter-row">
        <label><span class="form-label">Contato *</span><input name="contato" required maxlength="80" value="${escapeHtml(draft.contato ?? parceiro?.contato ?? '')}" /></label>
        <label><span class="form-label">Telefone *</span><input name="telefone" data-mask="phone" required maxlength="15" value="${escapeHtml(draft.telefone ?? parceiro?.telefone ?? '')}" /></label>
      </div>
      <div class="filter-row">
        <label><span class="form-label">WhatsApp *</span><input name="whatsapp" data-mask="phone" required maxlength="15" value="${escapeHtml(draft.whatsapp ?? parceiro?.whatsapp ?? '')}" /></label>
        <label><span class="form-label">Ativo?</span><select name="ativo"><option value="true" ${selected(String(draft.ativo ?? parceiro?.ativo ?? true), 'true')}>Sim</option><option value="false" ${selected(String(draft.ativo ?? parceiro?.ativo), 'false')}>Não</option></select></label>
      </div>
      ${renderEnderecoFields({ ...getEnderecoFromEntity(parceiro || {}), ...draft, ...locationDraftFor('admin-parceiro-form') }, { required: true, showMap: true })}
      <div class="filter-row">
        ${imageFileField({
          name: 'logoArquivo',
          label: 'Logo',
          currentUrl: parceiro ? imagemPublica({ storagePath: parceiro.logo_storage_path, externalUrl: parceiro.logo_url_externa, size: 'preview' }) : '',
        })}
        <label><span class="form-label">Link externo</span><input name="linkExterno" type="url" maxlength="500" value="${escapeHtml(draft.linkExterno ?? parceiro?.link_externo ?? '')}" /></label>
      </div>
      <div class="button-group"><button type="button" data-action="cancel-parceiro-form" class="btn btn--secondary">Cancelar</button>${submitButton({ idleLabel: isEdit ? 'Salvar alterações' : 'Salvar parceiro', busy: state.authBusy })}</div>
    </form>`;
}

function renderAdminParceiros() {
  ensureLoaded('adminParceiros', () => listarParceirosAdmin());
  const parceiros = state.cache.adminParceiros || [];
  const parceiroEditando = state.editingRecords.parceiro;
  return `<div>
    <div class="admin-toolbar"><h2>Parceiros</h2><button type="button" data-action="toggle-add-parceiro" class="btn btn--primary">${ic('add')} Novo parceiro</button></div>
    ${state.showAddParceiro ? renderParceiroAdminForm(parceiroEditando) : ''}
    ${renderResourceState({ loading: state.loading.adminParceiros, error: state.errors.adminParceiros, empty: !parceiros.length, retryAction: 'recarregar-admin-parceiros', emptyMessage: 'Nenhum parceiro cadastrado.', content: adminTable(['Parceiro', 'Contato', 'Local', 'Ações'], parceiros.map((p) => [
      adminCell('Parceiro', adminPrimaryCell({ title: escapeHtml(p.nome), meta: `${tipoParceiroLabel(p.tipo)} • ${p.ativo ? 'Ativo' : 'Inativo'}` })),
      adminCell('Contato', `<span>${escapeHtml(p.contato || '—')}</span><span class="admin-row__meta">${escapeHtml(p.telefone || '')}</span>`),
      adminCell('Local', `<span>${escapeHtml(cidadeEstadoLabel(p) || cidadeCurta(p.cidade) || '—')}</span>`),
      adminCell('Ações', `<div class="admin-row__actions">
          <button type="button" data-action="edit-parceiro" data-id="${p.id}" class="icon-btn icon-btn--muted" title="Editar" aria-label="Editar ${escapeHtml(p.nome)}">${ic('edit')}</button>
          <button type="button" data-action="toggle-parceiro-status" data-id="${p.id}" data-value="${p.ativo ? 'false' : 'true'}" class="icon-btn icon-btn--muted" title="${p.ativo ? 'Inativar' : 'Reativar'}" aria-label="${p.ativo ? 'Inativar' : 'Reativar'} ${escapeHtml(p.nome)}">${ic(p.ativo ? 'block' : 'back')}</button>
          <button type="button" data-action="delete-parceiro" data-id="${p.id}" class="icon-btn" title="Excluir" aria-label="Excluir ${escapeHtml(p.nome)}">${ic('delete')}</button>
        </div>`, 'admin-table__cell--actions'),
    ].join(''))) })}
  </div>`;
}

const TIPOS_USUARIO = ['ADOTANTE', 'DOADOR', 'VOLUNTARIO', 'PARCEIRO', 'ADMIN'];

function opcoesTipoUsuario(tipoAtual) {
  return TIPOS_USUARIO
    .map((tipo) => `<option value="${tipo}" ${selected(tipoAtual, tipo)}>${tipoUsuarioLabel(tipo)}</option>`)
    .join('');
}

function renderAdminUsuarios() {
  ensureLoaded('adminUsuarios', () => listarUsuariosAdmin());
  const usuarios = state.cache.adminUsuarios || [];
  const content = `<div>
    <div class="admin-toolbar"><h2>Usuários <span class="badge badge--info">${usuarios.length} ${usuarios.length === 1 ? 'conta' : 'contas'}</span></h2><button type="button" data-action="recarregar-usuarios-admin" class="btn btn--secondary btn--small">Atualizar lista</button></div>
    ${adminTable(['Usuário', 'Local', 'Acesso'], usuarios.map((usuario) => {
      const isAtual = usuario.id === state.session?.user?.id;
      return [
        adminCell('Usuário', adminPrimaryCell({
          title: escapeHtml(usuario.nome || 'Usuario sem nome'),
          meta: escapeHtml(usuario.email || 'sem e-mail'),
          avatar: (usuario.nome || usuario.email || '?').trim().charAt(0).toUpperCase() || '?',
        })),
        adminCell('Local', `<span>${escapeHtml(cidadeEstadoLabel(usuario) || '—')}</span><span class="admin-row__meta">${escapeHtml(usuario.telefone || '')}</span>`),
        adminCell('Acesso', `<form data-form="admin-user-access-form" autocomplete="off" class="admin-access-form">
          <input type="hidden" name="usuarioId" value="${usuario.id}" />
          <label>
            <span class="form-label">Tipo de acesso</span>
            <select name="tipo" ${isAtual ? 'data-current-admin="true"' : ''}>${opcoesTipoUsuario(usuario.tipo)}</select>
          </label>
          <button type="submit" class="btn btn--primary btn--small" ${state.authBusy ? 'disabled' : ''}>Salvar</button>
        </form>`, 'admin-table__cell--actions'),
      ].join('');
    }))}
  </div>`;
  return renderResourceState({
    loading: state.loading.adminUsuarios,
    error: state.errors.adminUsuarios,
    empty: !usuarios.length,
    retryAction: 'recarregar-usuarios-admin',
    emptyMessage: 'Nenhum usuário cadastrado até o momento.',
    content,
  });
}

function renderAdmin() {
  const pendentesAdocao = (state.cache.adminAdocoes || []).filter((a) => ['RECEBIDO', 'EM_ANALISE'].includes(a.status)).length;
  const pendentesDoacao = (state.cache.adminDoacoes || []).filter((d) => d.status === 'PENDENTE').length;
  return `
    <div>
      ${pageHeader({
        title: 'Administração',
        description: 'Gerencie cadastros, permissões e registros do sistema.',
      })}
      <section class="admin-nav-panel">
        <div class="admin-tabs">
          ${abaAdmin('ADOCOES', `Adoções (${pendentesAdocao})`)}
          ${abaAdmin('DOACOES', `Doações (${pendentesDoacao})`)}
          ${abaAdmin('ANIMAIS', 'Animais')}
          ${abaAdmin('CAMPANHAS', 'Campanhas')}
          ${abaAdmin('EVENTOS', 'Eventos')}
          ${abaAdmin('PARCEIROS', 'Parceiros')}
          ${abaAdmin('MAPA', 'Mapa')}
          ${abaAdmin('USUARIOS', 'Usuários')}
        </div>
      </section>
      <section class="section">${
        state.adminTab === 'ADOCOES' ? renderAdminAdocoes()
        : state.adminTab === 'DOACOES' ? renderAdminDoacoes()
        : state.adminTab === 'CAMPANHAS' ? renderAdminCampanhas()
        : state.adminTab === 'EVENTOS' ? renderAdminEventos()
        : state.adminTab === 'PARCEIROS' ? renderAdminParceiros()
        : state.adminTab === 'MAPA' ? renderAdminMapa()
        : state.adminTab === 'USUARIOS' ? renderAdminUsuarios()
        : renderAdminAnimais()
      }</section>
    </div>`;
}

/* ----------------------------------------------------------------- modais */

function modalBackdrop(conteudo) {
  return `<div class="modal-backdrop">${conteudo}</div>`;
}

function itemCompatibilidade(valor, rotulo) {
  return `<div class="compat-item ${valor ? 'compat-item--yes' : 'compat-item--no'}">${valor ? ic('check') : ''} ${rotulo}</div>`;
}

function renderModalAnimal(animal) {
  const fotos = animal.animal_fotos || [];
  const indice = Math.min(state.animalPhotoIndex, Math.max(fotos.length - 1, 0));
  const podeAdotar = animal.status === 'DISPONIVEL';
  const rotuloAdocao = animal.status === 'EM_ANALISE'
    ? 'Animal aguardando adocao'
    : animal.status === 'ADOTADO'
      ? 'Animal ja adotado'
      : animal.status === 'INATIVO'
        ? 'Animal indisponivel'
        : animal.status === 'EM_TRATAMENTO'
          ? 'Animal em tratamento'
          : `Quero adotar o(a) ${escapeHtml(animal.nome)}`;

  return modalBackdrop(`
    <div class="modal-panel modal-panel--wide modal-panel--split">
      <button type="button" data-action="close-modal" class="modal-close" aria-label="Fechar">${ic('close')}</button>
      <div class="modal-gallery">
        <img class="modal-gallery__img" src="${fotoAnimal(animal, indice, { size: 'hero' })}" alt="${escapeHtml(animal.nome)}" />
        <div class="modal-gallery__scrim"></div>
        ${fotos.length > 1 ? `<div class="modal-gallery__nav"><button type="button" data-action="photo-prev" aria-label="Foto anterior">${ic('prev')}</button><button type="button" data-action="photo-next" aria-label="Próxima foto">${ic('next')}</button></div>` : '<div></div>'}
        <div class="modal-gallery__foot">
          <div class="modal-gallery__thumbs">${fotos.map((f, i) => `<button type="button" data-action="photo-select" data-index="${i}" class="modal-gallery__thumb ${indice === i ? 'modal-gallery__thumb--active' : ''}"><img src="${imagemPublica({ storagePath: f.storage_path, externalUrl: f.url_externa, size: 'thumb' })}" alt="" /></button>`).join('')}</div>
          <button type="button" data-action="share-animal" class="modal-gallery__share">${ic('share')} ${state.copied ? 'Link copiado!' : 'Compartilhar'}</button>
        </div>
      </div>
      <div class="modal-panel__body">
        <div class="row-between row-between--tight">
          <span class="badge ${animal.status === 'DISPONIVEL' ? 'badge--available' : animal.status === 'ADOTADO' || animal.status === 'INATIVO' ? 'badge--neutral' : 'badge--pending'}">${statusAnimalLabel(animal.status)}</span>
          <span class="animal-card__city">${ic('pin')} ${escapeHtml(animal.cidade)}</span>
        </div>
        <div><h2>${escapeHtml(animal.nome)}</h2><p class="modal-panel__subtitle">${escapeHtml(animal.raca)} • ${escapeHtml(animal.idade_aproximada)} • ${generoLabel(animal.genero)}</p></div>
        <div class="info-grid">
          <div class="info-box"><span class="info-box__label">Porte</span><span class="info-box__value">${porteLabel(animal.porte)}</span></div>
          <div class="info-box"><span class="info-box__label">Castrado?</span><span class="info-box__value info-box__value--positive">${animal.castrado ? `${ic('check')} Sim` : 'Não'}</span></div>
          <div class="info-box"><span class="info-box__label">Dócil?</span><span class="info-box__value">${docilLabel(animal.docil)}</span></div>
        </div>
        <div><h4 class="block-label">História do resgate</h4><p class="detail-block">${escapeHtml(animal.historia)}</p></div>
        <div><h4 class="block-label">Temperamento</h4><div class="chip-row">${animal.comportamentos.map((c) => `<span class="chip">${escapeHtml(c)}</span>`).join('')}</div></div>
        <div><h4 class="block-label">Compatibilidade</h4><div class="compat-grid">
          ${itemCompatibilidade(animal.compativel_criancas, 'Convive com crianças')}
          ${itemCompatibilidade(animal.compativel_outros_animais, 'Convive com outros pets')}
          ${itemCompatibilidade(animal.compativel_apartamento, 'Apto para apartamento')}
          ${itemCompatibilidade(animal.compativel_quintal, 'Precisa de quintal/espaço')}
        </div></div>
        ${renderCompatibilidadeComLar(animal)}
        ${animal.necessidades_especiais ? `<div class="callout callout--amber"><strong>${ic('warning')} Cuidados especiais</strong><p class="mt-1">${escapeHtml(animal.necessidades_especiais)}</p></div>` : ''}
        <button type="button" data-action="animal-adopt" data-id="${animal.id}" ${podeAdotar ? '' : 'disabled'} class="btn btn--primary btn--large btn--block">${ic('heart')} ${rotuloAdocao}</button>
      </div>
    </div>`);
}

function renderModalAdocao(animal) {
  const usuario = state.profile;
  const draft = getFormDraft('adoption-form');
  const residenciaInicial = draft.residencia ?? (residenciaDoLar(usuario?.lar) || 'CASA');
  if (state.adoption.submittedId) {
    const link = linkWhatsAppAdocao(animal.nome, usuario?.nome || 'Candidato', state.adoption.submittedId);
    return modalBackdrop(`
      <div class="modal-panel">
        <button type="button" data-action="close-modal" class="modal-close" aria-label="Fechar">${ic('close')}</button>
        <div class="success-panel">
          <span class="success-panel__icon">${ic('paw')}</span>
          <div><h3>Candidatura enviada com sucesso!</h3><p>Sua ficha de intenção de adoção para o(a) <strong>${escapeHtml(animal.nome)}</strong> foi registrada sob o protocolo <span class="protocol-code">#${state.adoption.submittedId.substring(0, 8)}</span>.</p></div>
          <div class="steps-box"><strong>${ic('warning')} Próximas etapas:</strong><ol><li>A ONG fará a triagem das respostas.</li><li>Agendamento de entrevista online ou presencial.</li><li>Visita guiada ao abrigo para conhecer o bichinho!</li></ol></div>
          <div class="button-group button-group--center">
            <a class="btn btn--primary" href="${link}" target="_blank" rel="noopener noreferrer">${ic('info')} Avisar a ONG no WhatsApp</a>
            <button type="button" data-tab="perfil" class="btn btn--secondary">Ver minhas candidaturas</button>
          </div>
        </div>
      </div>`);
  }

  return modalBackdrop(`
    <div class="modal-panel">
      <button type="button" data-action="close-modal" class="modal-close" aria-label="Fechar">${ic('close')}</button>
      <div class="modal-panel__body">
        <div class="modal-panel__body-head">
          <img src="${fotoAnimal(animal, 0, { size: 'thumb' })}" alt="${escapeHtml(animal.nome)}" class="modal-panel__thumb" />
          <div><span class="eyebrow">Formulário oficial de adoção</span><h3>Adotando o(a) ${escapeHtml(animal.nome)}</h3></div>
        </div>
        <form id="adoption-form" autocomplete="off" class="form-grid">
          <div class="detail-block">Candidato(a): <strong>${escapeHtml(usuario.nome)}</strong> — ${escapeHtml(usuario.telefone || '')} • ${escapeHtml(usuario.cidade || '')}</div>
          <div class="filter-row filter-row--fixed">
            <label><span class="form-label">Tipo de residência *</span><select name="residencia"><option value="CASA" ${selected(residenciaInicial, 'CASA')}>Casa de bairro/fechada</option><option value="APARTAMENTO" ${selected(residenciaInicial, 'APARTAMENTO')}>Apartamento (com/sem telas)</option><option value="CHACARA" ${selected(residenciaInicial, 'CHACARA')}>Chácara/sítio</option></select></label>
            <label><span class="form-label">Experiência prévia com pets *</span><select name="experiencia"><option value="EXPERIENTE" ${selected(draft.experiencia, 'EXPERIENTE')}>Já tive/tenho outros animais</option><option value="BASICA" ${selected(draft.experiencia ?? 'BASICA', 'BASICA')}>Conhecimento básico</option><option value="NENHUMA" ${selected(draft.experiencia, 'NENHUMA')}>Será meu primeiro animal</option></select></label>
          </div>
          <div class="detail-block detail-block--stack">
            <div class="field-toggle-row"><span>Atualmente possui outros animais em casa?</span>
              <div class="toggle-group"><button type="button" data-action="other-pets" data-value="true" class="toggle-button ${state.adoption.possuiOutrosAnimais ? 'toggle-button--active' : ''}">Sim</button><button type="button" data-action="other-pets" data-value="false" class="toggle-button ${!state.adoption.possuiOutrosAnimais ? 'toggle-button--active' : ''}">Não</button></div>
            </div>
            ${state.adoption.possuiOutrosAnimais ? `<input name="detalhesOutrosAnimais" maxlength="400" placeholder="Espécie, porte, castrados e vacinados?" value="${escapeHtml(draft.detalhesOutrosAnimais ?? descricaoOutrosAnimais(usuario?.lar))}" />` : ''}
          </div>
          <div class="filter-row filter-row--fixed">
            <label><span class="form-label">Quantas horas por dia o animal ficará sozinho?</span><input name="horasSozinho" type="number" min="0" max="24" step="1" value="${escapeHtml(draft.horasSozinho ?? '4')}" /></label>
            <label class="checkbox-field checkbox-field--boxed"><input name="espacoAdequado" type="checkbox" ${checked(draft.espacoAdequado ?? true)} /> Espaço adequado e seguro (muros/telas)</label>
          </div>
          <label><span class="form-label">Por que deseja adotar o(a) ${escapeHtml(animal.nome)}? *</span><textarea name="motivo" rows="3" required minlength="10" maxlength="900" placeholder="Conte sobre sua rotina e o motivo do seu interesse...">${escapeHtml(draft.motivo ?? '')}</textarea></label>
          <div class="consent-box">
            <label><input name="adultoResponsavel" type="checkbox" required ${checked(draft.adultoResponsavel ?? true)} /> Sou maior de 21 anos e todos os residentes concordam com a adoção.</label>
            <label><input name="condicoesFinanceiras" type="checkbox" required ${checked(draft.condicoesFinanceiras ?? true)} /> Possuo condições financeiras para ração, vacinas e consultas veterinárias.</label>
          </div>
          ${state.errors.adoptionForm ? `<p class="alert alert--error">${escapeHtml(state.errors.adoptionForm)}</p>` : ''}
          <button type="submit" class="btn btn--primary btn--large" ${state.authBusy ? 'disabled' : ''}>${state.authBusy ? 'Enviando…' : 'Enviar ficha de candidatura à ONG'}</button>
        </form>
      </div>
    </div>`);
}

function detalhesPix() {
  const campanha = state.modal?.campanhaId ? (state.cache.campanhas || []).find((c) => c.id === state.modal.campanhaId) : null;
  const valor = state.pix.customAmount ? Number.parseFloat(state.pix.customAmount) || 0 : state.pix.selectedAmount;
  const chavePix = campanha?.chave_pix || 'doacoes@example.org';
  const nomeFavorecido = campanha?.nome_favorecido_pix || 'ONG Exemplo';
  const tituloCampanha = campanha?.titulo || 'Doação geral para a ONG Exemplo';
  const payload = gerarPayloadPix({
    chavePix, nomeFavorecido, cidadeFavorecido: 'SAO PAULO',
    valor: valor > 0 ? valor : undefined,
    idTransacao: campanha ? `CAMP${String(campanha.id).slice(-6)}` : 'ONGEXEMPLO',
  });
  return { campanha, valor, chavePix, nomeFavorecido, tituloCampanha, payload };
}

function renderPixQr(detalhes) {
  return `
    <div class="pix-qr-box">
      <img id="pix-qr-image" alt="QR Code PIX" />
      <p>Favorecido: <strong>${escapeHtml(detalhes.nomeFavorecido)}</strong></p>
      <p class="text-muted">Chave PIX: <strong class="text-accent text-mono">${escapeHtml(detalhes.chavePix)}</strong></p>
    </div>
    <label class="pix-code-label"><span class="form-label">Código PIX Copia e Cola</span>
      <div class="pix-code-row"><input type="text" readonly value="${escapeHtml(detalhes.payload)}" /><button type="button" data-action="copy-pix" class="btn ${state.copied ? 'btn--primary' : 'btn--secondary'} btn--small">${state.copied ? `${ic('check')} Copiado!` : `${ic('copy')} Copiar`}</button></div>
    </label>
    <button type="button" data-action="pix-tab" data-value="CONFIRM" class="btn btn--secondary btn--block mt-4">${ic('check')} Já fiz o PIX! Registrar comprovante →</button>`;
}

function renderPixComprovante(detalhes) {
  const usuario = state.profile;
  const draft = getFormDraft('pix-proof-form');
  return `<form id="pix-proof-form" autocomplete="off" class="form-grid">
    <label><span class="form-label">Seu nome completo *</span><input name="nomeDoador" required maxlength="120" value="${escapeHtml(draft.nomeDoador ?? usuario?.nome ?? '')}" /></label>
    <label><span class="form-label">E-mail para agradecimento</span><input name="emailDoador" type="email" maxlength="160" value="${escapeHtml(draft.emailDoador ?? usuario?.email ?? '')}" /></label>
    <label><span class="form-label">Código de transação (opcional)</span><input name="codigoComprovante" maxlength="120" placeholder="Ex: E90812345678..." value="${escapeHtml(draft.codigoComprovante ?? '')}" /><span class="form-help">O código aparece no comprovante gerado pelo app do seu banco.</span></label>
    <label class="checkbox-field"><input name="exibirPublicamente" type="checkbox" ${checked(draft.exibirPublicamente ?? false)} /> Exibir minha doação (anônima) no mural público de campanhas</label>
    ${state.errors.pixForm ? `<p class="alert alert--error">${escapeHtml(state.errors.pixForm)}</p>` : ''}
    <button type="submit" class="btn btn--primary btn--large" ${state.authBusy ? 'disabled' : ''}>${state.authBusy ? 'Enviando…' : `Confirmar envio do comprovante (${formatBRL(detalhes.valor)})`}</button>
  </form>`;
}

function renderModalPix() {
  const detalhes = detalhesPix();
  if (state.pix.submitted) {
    return modalBackdrop(`
      <div class="modal-panel">
        <button type="button" data-action="close-modal" class="modal-close" aria-label="Fechar">${ic('close')}</button>
        <div class="success-panel">
          <span class="success-panel__icon">${ic('heart')}</span>
          <div><h3>Muito obrigado!</h3><p>Sua doação no valor de <strong class="text-positive">${formatBRL(detalhes.valor)}</strong> foi registrada com sucesso! Nossa equipe irá confirmar no extrato bancário.</p></div>
          <div class="steps-box">${ic('check')} Assim que o admin confirmar o recebimento do PIX, o valor entra automaticamente no progresso da vaquinha.</div>
          <button type="button" data-action="close-modal" class="btn btn--primary btn--block">Concluir</button>
        </div>
      </div>`);
  }

  return modalBackdrop(`
    <div class="modal-panel">
      <button type="button" data-action="close-modal" class="modal-close" aria-label="Fechar">${ic('close')}</button>
      <div class="modal-panel__body">
        <div class="cluster">
          <span class="highlight-panel__icon highlight-panel__icon--teal highlight-panel__icon--sm">${ic('qr')}</span>
          <div><h3 class="heading-xs">Doar via PIX instantâneo</h3><p class="text-2xs text-muted">${escapeHtml(detalhes.tituloCampanha)}</p></div>
        </div>
        <div class="card pix-summary">
          <span class="form-label">Escolha o valor da contribuição</span>
          <div class="amount-grid">${[20, 50, 100, 200].map((v) => `<button type="button" data-action="pix-amount" data-value="${v}" class="amount-button ${state.pix.selectedAmount === v && !state.pix.customAmount ? 'amount-button--active' : ''}">R$ ${v}</button>`).join('')}</div>
          <input id="pix-custom-amount" type="number" min="1" placeholder="Ou digite outro valor livre" value="${escapeHtml(state.pix.customAmount)}" class="mt-2" />
        </div>
        <div class="pix-tabs">
          <button type="button" data-action="pix-tab" data-value="QR" class="pix-tab ${state.pix.tab === 'QR' ? 'pix-tab--active' : ''}">1. QR Code / Copia e cola</button>
          <button type="button" data-action="pix-tab" data-value="CONFIRM" class="pix-tab ${state.pix.tab === 'CONFIRM' ? 'pix-tab--active' : ''}">2. Informar comprovante</button>
        </div>
        ${state.pix.tab === 'QR' ? renderPixQr(detalhes) : renderPixComprovante(detalhes)}
      </div>
    </div>`);
}

async function desenharQrPix() {
  const imagem = document.querySelector('#pix-qr-image');
  if (!imagem || state.modal?.type !== 'pix') return;
  try {
    imagem.src = await QRCode.toDataURL(detalhesPix().payload, { width: 176, margin: 0, errorCorrectionLevel: 'M' });
  } catch (erro) {
    console.error('Não foi possível gerar o QR Code PIX.', erro);
  }
}

/* --------------------------------------------------------- render geral */

function renderView() {
  if (!state.authLoaded) return blocoCarregando('Carregando sessão…');
  if (state.activeTab === 'perfil' && !state.session) return renderLogin();
  if (state.activeTab === 'perfil' && !state.profile) return blocoErro('Não foi possível carregar seu perfil. Saia e entre novamente.');
  if (state.activeTab === 'admin' && !state.session) return renderLogin();
  if (state.activeTab === 'admin' && !state.profile) return blocoErro('Não foi possível confirmar suas permissões administrativas. Saia e entre novamente.');
  if (state.activeTab === 'admin' && state.profile?.tipo !== 'ADMIN') return renderHome();
  const views = {
    home: renderHome,
    animais: renderAnimais,
    campanhas: renderCampanhas,
    parceiros: renderParceiros,
    eventos: renderEventos,
    mapa: renderMapa,
    estatuto: renderEstatuto,
    perfil: renderPerfil,
    admin: renderAdmin,
    'area-parceiro': renderAreaParceiro,
    login: renderLogin,
    cadastro: renderCadastro,
    'recuperar-senha': renderRecuperarSenha,
    'redefinir-senha': renderRedefinirSenha,
  };
  return (views[state.activeTab] || renderHome)();
}

function animalDoCache(id) {
  return (state.cache.animais || []).find((a) => a.id === id) || null;
}

function animalDetalhadoDoCache(id) {
  return state.cache.animalDetalhes?.[id] || animalDoCache(id);
}

async function carregarAnimalDetalhe(id) {
  const detailKey = `animalDetalhe:${id}`;
  if (!id || state.cache.animalDetalhes?.[id] || state.loading[detailKey] || state.errors[detailKey]) return;
  state.loading[detailKey] = true;
  try {
    const animal = await obterAnimalPorId(id);
    if (animal) {
      state.cache.animalDetalhes = { ...(state.cache.animalDetalhes || {}), [id]: animal };
      if (Array.isArray(state.cache.animais)) {
        state.cache.animais = state.cache.animais.map((item) => (item.id === id ? animal : item));
      }
      if (Array.isArray(state.cache.adminAnimais)) {
        state.cache.adminAnimais = state.cache.adminAnimais.map((item) => (item.id === id ? animal : item));
      }
    }
  } catch (erro) {
    console.error(`Falha ao carregar detalhes do animal "${id}"`, erro);
    state.errors[detailKey] = mensagemErro(erro);
  } finally {
    state.loading[detailKey] = false;
    render();
  }
}

function patchAnimalCaches(animal) {
  if (!animal?.id) return;
  const patchList = (list) => Array.isArray(list)
    ? list.map((item) => (item.id === animal.id
      ? { ...item, ...animal, animal_fotos: animal.animal_fotos || item.animal_fotos || [] }
      : item))
    : list;
  state.cache.adminAnimais = patchList(state.cache.adminAnimais);
  state.cache.animais = patchList(state.cache.animais);
  state.cache.animalDetalhes = {
    ...(state.cache.animalDetalhes || {}),
    [animal.id]: {
      ...(state.cache.animalDetalhes?.[animal.id] || {}),
      ...animal,
      animal_fotos: animal.animal_fotos || state.cache.animalDetalhes?.[animal.id]?.animal_fotos || [],
    },
  };
}

function renderModal() {
  if (!state.modal) return '';
  if (state.modal.type === 'pix') return renderModalPix();
  if (state.modal.type === 'ANIMAL_EDIT') return renderAnimalEditModal(state.editingRecords.animal);
  carregarAnimalDetalhe(state.modal.animalId);
  const animal = animalDetalhadoDoCache(state.modal.animalId);
  if (!animal) return '';
  if (state.modal.type === 'animal') return renderModalAnimal(animal);
  if (state.modal.type === 'adoption') return renderModalAdocao(animal);
  return '';
}

function renderDialog() {
  if (!state.dialog) return '';
  const { title, message, confirmLabel, cancelLabel, tone, busy } = state.dialog;
  const icone = tone === 'danger' ? 'warning' : 'info';
  return `
    <div class="dialog-backdrop">
      <div class="dialog-panel" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title">
        <span class="dialog-panel__icon dialog-panel__icon--${tone}">${ic(icone)}</span>
        <h2 id="dialog-title">${escapeHtml(title)}</h2>
        <p>${escapeHtml(message)}</p>
        <div class="dialog-panel__actions">
          ${cancelLabel ? `<button type="button" data-action="dialog-cancel" class="btn btn--secondary" ${busy ? 'disabled' : ''}>${escapeHtml(cancelLabel)}</button>` : ''}
          <button type="button" data-action="dialog-confirm" class="btn ${tone === 'danger' ? 'btn--danger' : 'btn--primary'}" ${busy ? 'disabled' : ''}>${busy ? 'Aguarde…' : escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    </div>`;
}

function pruneEditDrafts() {
  const active = new Set([state.editingEventoId, state.editingParceiroId, state.editingMapPointId, state.editingPartnerAdId].filter(Boolean));
  Object.keys(state.formDrafts).forEach((key) => {
    const match = /-edit:(.+)$/.exec(key);
    if (match && !active.has(match[1])) clearFormDraft(key);
  });
}

function render() {
  pruneEditDrafts();
  const previousModalKey = lastRenderedModalKey;
  const modalKey = state.modal ? `${state.modal.type}:${state.modal.animalId || state.modal.campanhaId || ''}` : '';
  const previousDialog = lastRenderedDialog;
  const previousDialogElement = lastRenderedDialogElement;
  app.innerHTML = `
    <div class="app-shell">
      ${renderHeader()}
      <main id="conteudo" class="page-shell">${renderView()}</main>
      ${renderFooter()}
      ${renderModal()}
      ${renderLocationModal()}
      ${renderDialog()}
    </div>`;
  lastRenderedDialogElement = preserveDialogElement({
    dialog: state.dialog,
    previousDialog,
    previousElement: previousDialogElement,
    root: app,
  });
  lastRenderedDialog = state.dialog;
  document.body.style.overflow = state.modal || state.dialog || state.locationModal ? 'hidden' : '';
  document.querySelectorAll('[data-current-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
  if (state.modal?.type === 'pix' && state.pix.tab === 'QR' && !state.pix.submitted) desenharQrPix();
  if (state.activeTab === 'mapa' && !state.loading.pontosMapa) desenharMapaPublico();
  if (state.locationModal) desenharMapaLocationModal();
  restorePendingImages();
  applyFieldError();
  syncHistory();
  if (modalKey) {
    requestAnimationFrame(() => document.querySelector('#animal-edit-title, [role="dialog"] [autofocus], [role="dialog"] .modal-close')?.focus());
  } else if (!modalKey && previousModalKey && modalReturnFocus) {
    const { action, id } = modalReturnFocus;
    requestAnimationFrame(() => document.querySelector(`[data-action="${action}"][data-id="${id}"]`)?.focus());
    modalReturnFocus = null;
  }
  lastRenderedModalKey = modalKey;
}

/* -------------------------------------------------------------- ações UI */

function openPix(campanhaId) {
  if (!PIX_ATIVO) {
    showNotice({
      title: 'Doações via PIX em breve',
      message: 'Estamos finalizando a configuração da chave PIX da ONG. Volte em breve para doar por aqui, ou fale com a gente pelo WhatsApp.',
    });
    return;
  }
  state.modal = { type: 'pix', campanhaId: campanhaId || null };
  state.pix = { selectedAmount: 50, customAmount: '', tab: 'QR', submitted: false };
  state.copied = false;
  state.errors.pixForm = null;
  render();
}

function openAnimal(animalId) {
  state.modal = { type: 'animal', animalId };
  state.animalPhotoIndex = 0;
  state.copied = false;
  render();
}

function openAdoption(animalId) {
  if (!state.session) { exigirLogin({ activeTab: 'animais', modal: { type: 'adoption', animalId } }, 'Entre para se candidatar à adoção.'); return; }
  state.modal = { type: 'adoption', animalId };
  state.adoption = { possuiOutrosAnimais: normalizeHomeProfile(state.profile?.lar).outrosAnimais === 'SIM', submittedId: null };
  state.errors.adoptionForm = null;
  render();
}

function closeModal() {
  if (state.modal?.type === 'ANIMAL_EDIT') {
    state.editingAnimalId = null;
    state.editingRecords.animal = null;
    state.errors.adminAnimalForm = null;
    state.errors.adminAnimalConflict = false;
    clearFormDraft('admin-animal-form');
    clearLocationFormDraft('admin-animal-form');
  }
  state.modal = null;
  state.copied = false;
  state.pix.submitted = false;
  state.pix.tab = 'QR';
  state.adoption.submittedId = null;
  render();
}

function closeAnimalEditModal() {
  if (state.authBusy) return;
  closeModal();
}

async function reloadAnimalEdit() {
  const animalId = state.modal?.type === 'ANIMAL_EDIT' ? state.modal.animalId : null;
  if (!animalId || state.authBusy) return;
  state.authBusy = true;
  state.errors.adminAnimalForm = null;
  state.errors.adminAnimalConflict = false;
  clearFormDraft('admin-animal-form');
  clearLocationFormDraft('admin-animal-form');
  render();
  try {
    const animal = await obterAnimalPorId(animalId);
    if (!animal) throw Object.assign(new Error('NOT_FOUND'), { code: 'P0002' });
    state.editingRecords.animal = animal;
    patchAnimalCaches(animal);
  } catch (erro) {
    const appError = toAppError(erro);
    state.errors.adminAnimalForm = appError.message;
    state.errors.adminAnimalConflict = appError.code === 'CONFLICT';
  } finally {
    state.authBusy = false;
    render();
  }
}

/** Substitui window.confirm: pede confirmação numa caixa de diálogo própria do site. */
function askConfirm({ title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', tone = 'default', onConfirm }) {
  state.dialog = { title, message, confirmLabel, cancelLabel, tone, onConfirm, busy: false };
  render();
}

/** Substitui window.alert: mostra um aviso numa caixa de diálogo própria do site. */
function showNotice({ title = 'Aviso', message, tone = 'default' }) {
  state.dialog = { title, message, confirmLabel: 'Entendi', cancelLabel: null, tone, onConfirm: null, busy: false };
  render();
}

function closeDialog() {
  state.dialog = null;
  render();
}

async function shareCurrentAnimal() {
  const animal = animalDoCache(state.modal?.animalId);
  if (!animal) return;
  const texto = `Conheça o(a) ${animal.nome}! Disponível para adoção responsável na ONG Exemplo.`;
  try {
    if (navigator.share) {
      await navigator.share({ title: `Adote o(a) ${animal.nome}`, text: texto, url: window.location.href });
      return;
    }
    await navigator.clipboard.writeText(window.location.href);
    state.copied = true;
    render();
    setTimeout(() => { state.copied = false; if (state.modal?.type === 'animal') render(); }, 2000);
  } catch {
    // O usuário pode cancelar a janela nativa de compartilhamento.
  }
}

async function copyPixPayload() {
  try {
    await navigator.clipboard.writeText(detalhesPix().payload);
    state.copied = true;
    render();
    setTimeout(() => { state.copied = false; if (state.modal?.type === 'pix') render(); }, 3000);
  } catch {
    showNotice({ title: 'Não foi possível copiar', message: 'Selecione o código PIX e copie manualmente.' });
  }
}

async function alternarInscricaoEvento(eventoId) {
  if (!state.session) { exigirLogin({ activeTab: 'eventos', modal: null }, 'Entre para confirmar presença no evento.'); return; }
  const inscrito = (state.cache.minhasInscricoes || []).includes(eventoId);
  try {
    if (inscrito) await cancelarInscricaoEvento(eventoId);
    else await inscreverEmEvento(eventoId);
    await Promise.all([
      ensureLoaded('eventos', () => listarEventos(), { force: true }),
      ensureLoaded('minhasInscricoes', () => listarMinhasInscricoes(), { force: true }),
    ]);
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function mudarStatusAdocaoAdmin(adocaoId, status) {
  try {
    await atualizarStatusAdocao(adocaoId, status);
    await Promise.all([
      ensureLoaded('adminAdocoes', () => listarAdocoesAdmin(), { force: true }),
      ensureLoaded('adminAnimais', () => listarAnimais({ incluirRestritos: true }), { force: true }),
      ensureLoaded('animais', () => listarAnimais(), { force: true }),
    ]);
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function cancelarAdocaoPerfil(adocaoId) {
  try {
    await cancelarMinhaAdocao(adocaoId);
    const recarregamentos = [
      ensureLoaded('minhasAdocoes', () => listarMinhasAdocoes(state.session.user.id), { force: true }),
      ensureLoaded('animais', () => listarAnimais(), { force: true }),
    ];
    if (state.profile?.tipo === 'ADMIN') {
      recarregamentos.push(
        ensureLoaded('adminAdocoes', () => listarAdocoesAdmin(), { force: true }),
        ensureLoaded('adminAnimais', () => listarAnimais({ incluirRestritos: true }), { force: true }),
      );
    }
    await Promise.all(recarregamentos);
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function confirmarDoacaoAdmin(doacaoId) {
  try {
    await confirmarDoacao(doacaoId);
    await Promise.all([
      ensureLoaded('adminDoacoes', () => listarDoacoesAdmin(), { force: true }),
      ensureLoaded('campanhas', () => listarCampanhas(), { force: true }),
    ]);
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function rejeitarDoacaoAdmin(doacaoId) {
  try {
    await rejeitarDoacao(doacaoId);
    await ensureLoaded('adminDoacoes', () => listarDoacoesAdmin(), { force: true });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function executarMutacaoUnica(chave, acao) {
  if (state.mutationBusy[chave]) return undefined;
  state.mutationBusy[chave] = true;
  try {
    return await acao();
  } finally {
    delete state.mutationBusy[chave];
  }
}

async function obterRegistroAtualParaMutacao(id, cacheKey, loader) {
  const registroCache = (state.cache[cacheKey] || []).find((registro) => registro.id === id);
  if (registroCache?.atualizado_em) return registroCache;
  const registroAtual = await loader(id);
  if (registroAtual?.atualizado_em) return registroAtual;
  const erro = new Error('NOT_FOUND');
  erro.code = 'P0002';
  throw erro;
}

async function excluirAnimalAdmin(animalId) {
  try {
    const resultado = await executarMutacaoUnica(`animal:delete:${animalId}`, async () => {
      const animal = await obterRegistroAtualParaMutacao(animalId, 'adminAnimais', obterAnimalPorId);
      return excluirAnimal(animalId, animal.atualizado_em);
    });
    if (resultado === undefined) return;
    await Promise.all([
      ensureLoaded('adminAnimais', () => listarAnimais({ incluirRestritos: true }), { force: true }),
      ensureLoaded('animais', () => listarAnimais(), { force: true }),
    ]);
    showNotice({ title: 'Animal excluído', message: 'O cadastro foi excluído com sucesso.' });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function mudarStatusAnimalAdmin(animalId, status) {
  try {
    const resultado = await executarMutacaoUnica(`animal:status:${animalId}`, async () => {
      const animal = await obterRegistroAtualParaMutacao(animalId, 'adminAnimais', obterAnimalPorId);
      return atualizarStatusAnimal(animalId, animal.atualizado_em, status);
    });
    if (resultado === undefined) return;
    await Promise.all([
      ensureLoaded('adminAnimais', () => listarAnimais({ incluirRestritos: true }), { force: true }),
      ensureLoaded('animais', () => listarAnimais(), { force: true }),
    ]);
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function excluirCampanhaAdmin(campanhaId) {
  try {
    const resultado = await executarMutacaoUnica(`campanha:delete:${campanhaId}`, async () => {
      const campanha = await obterRegistroAtualParaMutacao(campanhaId, 'campanhas', obterCampanhaPorId);
      return excluirCampanha(campanhaId, campanha.atualizado_em);
    });
    if (resultado === undefined) return;
    await ensureLoaded('campanhas', () => listarCampanhas(), { force: true });
    showNotice({ title: 'Campanha excluída', message: 'A campanha foi excluída com sucesso.' });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function mudarStatusCampanhaAdmin(campanhaId, status) {
  try {
    const resultado = await executarMutacaoUnica(`campanha:status:${campanhaId}`, async () => {
      const campanha = await obterRegistroAtualParaMutacao(campanhaId, 'campanhas', obterCampanhaPorId);
      return atualizarStatusCampanha(campanhaId, campanha.atualizado_em, status);
    });
    if (resultado === undefined) return;
    await ensureLoaded('campanhas', () => listarCampanhas(), { force: true });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function excluirPontoMapaAdmin(pontoId) {
  try {
    const resultado = await executarMutacaoUnica(`mapPoint:delete:${pontoId}`, async () => {
      const ponto = await obterRegistroAtualParaMutacao(pontoId, 'pontosMapa', obterPontoMapaPorId);
      return excluirPontoMapa(pontoId, ponto.atualizado_em);
    });
    if (resultado === undefined) return;
    await ensureLoaded('pontosMapa', () => listarPontosMapa(), { force: true });
    showNotice({ title: 'Ponto excluído', message: 'O ponto foi excluído com sucesso.' });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function excluirEventoAdmin(eventoId) {
  try {
    const resultado = await executarMutacaoUnica(`evento:delete:${eventoId}`, async () => {
      const evento = await obterRegistroAtualParaMutacao(eventoId, 'eventos', obterEventoPorId);
      return excluirEvento(eventoId, evento.atualizado_em);
    });
    if (resultado === undefined) return;
    await ensureLoaded('eventos', () => listarEventos(), { force: true });
    showNotice({ title: 'Evento excluído', message: 'O evento foi excluído com sucesso.' });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function excluirParceiroAdmin(parceiroId) {
  try {
    const resultado = await executarMutacaoUnica(`parceiro:delete:${parceiroId}`, async () => {
      const parceiro = await obterRegistroAtualParaMutacao(parceiroId, 'adminParceiros', obterParceiroPorId);
      return excluirParceiro(parceiroId, parceiro.atualizado_em);
    });
    if (resultado === undefined) return;
    await Promise.all([
      ensureLoaded('adminParceiros', () => listarParceirosAdmin(), { force: true }),
      ensureLoaded('parceiros', () => listarParceiros(), { force: true }),
    ]);
    showNotice({ title: 'Parceiro excluído', message: 'O parceiro foi excluído com sucesso.' });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function alternarAtivoParceiroAdmin(parceiroId, ativo) {
  try {
    await executarMutacaoUnica(`parceiro:status:${parceiroId}`, async () => {
      const parceiro = await obterRegistroAtualParaMutacao(parceiroId, 'adminParceiros', obterParceiroPorId);
      await atualizarStatusParceiro(parceiroId, parceiro.atualizado_em, ativo);
    });
    await Promise.all([
      ensureLoaded('adminParceiros', () => listarParceirosAdmin(), { force: true }),
      ensureLoaded('parceiros', () => listarParceiros(), { force: true }),
    ]);
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function alternarAtivoPontoMapaAdmin(pontoId, ativo) {
  try {
    await executarMutacaoUnica(`mapPoint:status:${pontoId}`, async () => {
      const ponto = await obterRegistroAtualParaMutacao(pontoId, 'pontosMapa', obterPontoMapaPorId);
      await atualizarStatusPontoMapa(pontoId, ponto.atualizado_em, ativo);
    });
    await ensureLoaded('pontosMapa', () => listarPontosMapa(), { force: true });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function alterarStatusAnuncioParceiro(anuncioId, ativo) {
  try {
    await executarMutacaoUnica(`partnerAd:status:${anuncioId}`, async () => {
      const anuncio = await obterRegistroAtualParaMutacao(anuncioId, 'meusAnuncios', obterAnuncioParceiroPorId);
      await alternarStatusAnuncioParceiro(anuncioId, anuncio.atualizado_em, ativo);
    });
    await ensureLoaded('meusAnuncios', () => listarMeusAnuncios(), { force: true });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function excluirAnuncioParceiroAtual(anuncioId) {
  try {
    await executarMutacaoUnica(`partnerAd:delete:${anuncioId}`, async () => {
      const anuncio = await obterRegistroAtualParaMutacao(anuncioId, 'meusAnuncios', obterAnuncioParceiroPorId);
      await excluirAnuncioParceiro(anuncioId, anuncio.atualizado_em);
    });
    await ensureLoaded('meusAnuncios', () => listarMeusAnuncios(), { force: true });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function alterarTipoUsuarioAdmin(usuarioId, tipo) {
  try {
    await atualizarTipoUsuarioAdmin(usuarioId, tipo);
    await ensureLoaded('adminUsuarios', () => listarUsuariosAdmin(), { force: true });
    if (usuarioId === state.session?.user?.id) state.profile = await getCurrentProfile();
    showNotice({ title: 'Acesso atualizado', message: 'O tipo de acesso do usuario foi alterado.' });
  } catch (erro) {
    showNotice({ title: 'Ops, algo deu errado', message: mensagemErro(erro), tone: 'danger' });
  }
}

async function fazerLogout() {
  await signOut();
}

/* ------------------------------------------------------ envio de forms */

function traduzErroAuth(erro) {
  if (erro?.code === 'invalid_credentials') return 'E-mail ou senha incorretos.';
  if (erro?.code === 'email_not_confirmed') return 'Confirme seu e-mail antes de entrar. Confira sua caixa de entrada e a pasta de spam.';
  if (erro?.code === 'user_already_exists' || erro?.code === 'email_exists') return 'Já existe uma conta com este e-mail.';
  if (erro?.code === 'weak_password') return 'A senha precisa ter pelo menos 8 caracteres, com letras e números.';
  if (erro?.code === 'over_email_send_rate_limit' || erro?.status === 429) return 'Muitos e-mails enviados em pouco tempo. Aguarde alguns minutos e tente novamente.';
  if (erro?.code === 'email_address_invalid') return 'Este e-mail não é válido. Confira o endereço digitado.';
  if (erro?.code === 'unexpected_failure' || erro?.status === 500) return 'Não foi possível concluir agora. Confira os dados (CPF e localização) e tente novamente.';
  return userMessage(erro, { operation: 'auth' });
}

async function submitLogin(form) {
  const dados = new FormData(form);
  state.loginDraft = loginDraftFromForm(form);
  state.authBusy = true; state.authError = ''; render();
  const { error } = await signIn(dados.get('email'), dados.get('password'));
  if (error) {
    state.authBusy = false;
    state.authError = traduzErroAuth(error);
    state.unconfirmedEmail = error.code === 'email_not_confirmed' ? String(dados.get('email') ?? '').trim() : '';
    render();
    return;
  }
  state.unconfirmedEmail = '';
  state.session = await getSession();
  state.profile = await getCurrentProfile();
  state.authBusy = false;
  state.loginDraft = { email: '', password: '' };
  replaceHistoryOnNextRender();
  if (state.pendingAction) {
    state.activeTab = state.pendingAction.activeTab;
    state.modal = state.pendingAction.modal;
    state.pendingAction = null;
  } else {
    state.activeTab = 'home';
  }
  render();
}

async function submitCadastro(form) {
  const dados = new FormData(form);
  state.authBusy = true; state.authError = ''; render();
  try {
  const endereco = enderecoFromForm(form);
  const cadastro = validateSignupInput({
    nome: limparTexto(dados.get('nome'), 120),
    email: limparTexto(dados.get('email'), 160),
    telefone: maskPhone(dados.get('telefone')),
    password: dados.get('password'),
    confirmPassword: dados.get('confirmPassword'),
    cpf: limparTexto(dados.get('cpf'), 14),
    ...endereco,
  });
  await validarEndereco(endereco);
  const lar = readHomeProfile(form);
  const { data, error } = await signUp({
    email: cadastro.email,
    password: cadastro.password,
    nome: cadastro.nome,
    telefone: cadastro.telefone,
    whatsapp: cadastro.telefone,
    ...endereco,
    cpf: cadastro.cpf || undefined,
    ...(lar ? { lar } : {}),
  });
  state.authBusy = false;
  if (error) {
    state.authError = traduzErroAuth(error);
    state.fieldError = error.code === 'weak_password' ? { formId: 'cadastro-form', field: 'password', message: state.authError, focused: false } : null;
    render();
    return;
  }
  // Com confirmação de e-mail ativa, o Supabase não devolve erro para e-mail já cadastrado: devolve um usuário sem identidades.
  if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
    state.authError = 'Já existe uma conta com este e-mail. Entre na sua conta ou use "Esqueci minha senha".';
    state.fieldError = { formId: 'cadastro-form', field: 'email', message: state.authError, focused: false };
    render();
    return;
  }
  state.session = await getSession();
  replaceHistoryOnNextRender();
  if (state.session) {
    state.profile = await getCurrentProfile();
    state.activeTab = 'home';
    clearFormDraft('cadastro');
    clearLocationFormDraft('cadastro-form');
  } else {
    state.activeTab = 'login';
    state.unconfirmedEmail = cadastro.email;
    state.authNotice = 'Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme antes de entrar e confira também a pasta de spam.';
  }
  } catch (erro) {
    state.authBusy = false;
    state.authError = formErrorMessage('cadastro-form', erro);
    render();
    return;
  }
  render();
}

async function reenviarConfirmacao() {
  const email = state.unconfirmedEmail;
  if (!email || state.authBusy) return;
  state.authBusy = true; state.authError = ''; state.authNotice = ''; render();
  const { error } = await resendConfirmation(email);
  state.authBusy = false;
  if (error) { state.authError = traduzErroAuth(error); render(); return; }
  state.authNotice = 'Reenviamos o e-mail de confirmação. Confira sua caixa de entrada e a pasta de spam.';
  render();
}

async function submitRecuperar(form) {
  const dados = new FormData(form);
  state.authBusy = true; state.authError = ''; render();
  const { error } = await requestPasswordReset(dados.get('email'));
  state.authBusy = false;
  if (error) { state.authError = traduzErroAuth(error); render(); return; }
  state.authNotice = 'Se o e-mail existir, o link foi enviado. Confira sua caixa de entrada.';
  clearFormDraft('recuperar-form');
  render();
}

async function submitRedefinir(form) {
  const dados = new FormData(form);
  try {
    validatePassword(dados.get('password'));
  } catch (erro) {
    state.authError = erro.message; render(); return;
  }
  state.authBusy = true; state.authError = ''; render();
  const { error } = await updatePassword(dados.get('password'));
  state.authBusy = false;
  if (error) { state.authError = traduzErroAuth(error); render(); return; }
  state.authNotice = 'Senha atualizada! Você já pode entrar com a nova senha.';
  clearFormDraft('redefinir-form');
  render();
}

async function submitPerfil(form) {
  const dados = new FormData(form);
  state.authBusy = true; render();
  try {
    const endereco = enderecoFromForm(form);
    await validarEndereco(endereco);
    const lar = readHomeProfile(form);
    const dadosPerfil = validateProfileInput({
      nome: limparTexto(dados.get('nome'), 120),
      telefone: maskPhone(dados.get('telefone')),
      whatsapp: maskPhone(dados.get('telefone')),
      ...endereco,
    });
    state.profile = await atualizarPerfil(state.editingRecords.profile?.atualizado_em, dadosPerfil);
    // Se o lar falhar, o perfil já foi salvo: guarda a versão nova para a nova tentativa não dar conflito.
    state.editingRecords.profile = state.profile;
    await atualizarLar(lar);
    state.profile = (await obterPerfilAtual()) ?? { ...state.profile, lar };
    state.editingRecords.profile = null;
    state.profileEditing = false;
    clearLocationFormDraft('profile-form');
    clearFormDraft('profile-form');
  } catch (erro) {
    state.authError = formErrorMessage('profile-form', erro);
  } finally {
    state.authBusy = false;
    render();
  }
}

async function submitAdocao(form) {
  const animal = animalDoCache(state.modal?.animalId);
  if (!animal || !state.session) return;
  const dados = new FormData(form);
  state.authBusy = true; state.errors.adoptionForm = null; render();
  try {
    const motivo = limparTexto(dados.get('motivo'), 900);
    if (motivo.length < 10) throw new Error('Conte um pouco mais sobre o motivo da adoção.');
    const candidatura = await candidatarAdocao({
      animalId: animal.id,
      residencia: dados.get('residencia'),
      possuiOutrosAnimais: state.adoption.possuiOutrosAnimais,
      detalhesOutrosAnimais: limparTexto(dados.get('detalhesOutrosAnimais'), 400) || undefined,
      espacoAdequado: dados.has('espacoAdequado'),
      horasSozinho: Number(dados.get('horasSozinho')) || 0,
      experiencia: dados.get('experiencia'),
      motivo,
      adultoResponsavel: dados.has('adultoResponsavel'),
      condicoesFinanceiras: dados.has('condicoesFinanceiras'),
    });
    state.adoption.submittedId = candidatura.id;
    clearFormDraft('adoption-form');
    await Promise.all([
      ensureLoaded('animais', () => listarAnimais(), { force: true }),
      ensureLoaded('minhasAdocoes', () => listarMinhasAdocoes(state.session.user.id), { force: true }),
    ]);
  } catch (erro) {
    state.errors.adoptionForm = formErrorMessage('adoption-form', erro);
  } finally {
    state.authBusy = false;
    render();
  }
}

async function submitComprovantePix(form) {
  if (!state.session) { exigirLogin({ activeTab: state.activeTab, modal: state.modal }, 'Entre para registrar seu comprovante de doação.'); return; }
  const dados = new FormData(form);
  const detalhes = detalhesPix();
  state.authBusy = true; state.errors.pixForm = null; render();
  try {
    const payload = validateDonationInput({
      campanhaId: detalhes.campanha?.id,
      nomeDoador: limparTexto(dados.get('nomeDoador'), 120),
      emailDoador: limparTexto(dados.get('emailDoador'), 160) || undefined,
      valor: detalhes.valor,
      exibirPublicamente: dados.has('exibirPublicamente'),
      codigoComprovante: limparTexto(dados.get('codigoComprovante'), 120) || undefined,
    });
    await registrarComprovantePix(payload);
    state.pix.submitted = true;
    clearFormDraft('pix-proof-form');
  } catch (erro) {
    state.errors.pixForm = formErrorMessage('pix-proof-form', erro);
  } finally {
    state.authBusy = false;
    render();
  }
}

/**
 * Cria o registro e anexa a imagem. Se a imagem falhar, o cadastro é desfeito para que reenviar o
 * formulário não gere registros duplicados nem deixe um cadastro sem foto sem que a pessoa saiba.
 */
async function criarComImagem({ supabase, arquivo, criar, enviar, anexar, obter, excluir }) {
  const registro = await criar();
  if (!arquivo) return registro;
  let storagePath = '';
  try {
    storagePath = await enviar(registro);
    await anexar(registro, storagePath);
    return registro;
  } catch (erro) {
    if (storagePath) await removeImageFile({ supabase, storagePath }).catch(() => {});
    try {
      const atual = await obter(registro.id).catch(() => null);
      await excluir(registro.id, atual?.atualizado_em ?? registro.atualizado_em);
    } catch {
      setTimeout(() => showNotice({
        title: 'Cadastro salvo sem foto',
        message: 'O cadastro foi salvo, mas a foto não pôde ser enviada. Edite o registro e envie a foto novamente.',
        tone: 'danger',
      }), 0);
      return registro;
    }
    throw erro instanceof AppError ? erro : new AppError('IMAGE_UPLOAD', 'A foto não pôde ser salva. Tente novamente.', { field: 'fotoArquivo', cause: erro });
  }
}

async function submitAnimalAdmin(form) {
  if (state.authBusy) return;
  const dados = new FormData(form);
  const editingId = state.editingAnimalId;
  let successNotice = null;
  let avisoRequisitos = false;
  state.authBusy = true; state.errors.adminAnimalForm = null; render();
  try {
    const arquivoImagem = selectedImageFile(form, 'fotoArquivo');
    const supabase = getSupabase();
    const endereco = enderecoFromForm(form);
    await validarEnderecoOpcional(endereco);
    const requisitos = readAnimalRequirements(form);
    const payload = validateAnimalInput({
      nome: limparTexto(dados.get('nome'), 80),
      especie: dados.get('especie'),
      genero: dados.get('genero'),
      docil: dados.get('docil'),
      raca: limparTexto(dados.get('raca'), 80),
      idadeAproximada: limparTexto(dados.get('idade'), 40),
      porte: dados.get('porte'),
      localResgate: limparTexto(dados.get('localResgate'), 120),
      ...endereco,
      historia: limparTexto(dados.get('historia'), 900),
    }, { operation: editingId ? 'update' : 'create' });
    if (editingId) {
      let storagePath;
      if (arquivoImagem) {
        storagePath = await uploadImageFile({
          supabase,
          file: arquivoImagem,
          folder: 'animais',
          ownerId: editingId,
        });
      }
      const updatedAnimal = await atualizarAnimal(
        editingId,
        state.editingRecords.animal?.atualizado_em,
        payload,
        storagePath ? {
          storagePath,
          textoAlternativo: payload.nome,
          removerFotoAnterior: (storagePathAnterior) => removeImageFile({ supabase, storagePath: storagePathAnterior }),
        } : undefined,
      );
      if (!sameAnimalRequirements(state.editingRecords.animal?.requisitos_lar, requisitos)) {
        // O animal já foi salvo: guarda a versão nova para a nova tentativa não dar conflito se esta etapa falhar.
        if (updatedAnimal) state.editingRecords.animal = updatedAnimal;
        await atualizarRequisitosAnimal(editingId, requisitos);
      }
      let currentAnimal = updatedAnimal;
      try {
        currentAnimal = await obterAnimalPorId(editingId) || updatedAnimal;
      } catch {
        // A gravação já foi confirmada; o retorno da RPC ainda permite atualizar a linha conhecida.
      }
      patchAnimalCaches(currentAnimal);
      state.modal = null;
      state.editingAnimalId = null;
      state.editingRecords.animal = null;
      state.errors.adminAnimalConflict = false;
      clearFormDraft('admin-animal-form');
      clearLocationFormDraft('admin-animal-form');
      successNotice = { title: 'Animal atualizado', message: 'As alterações foram salvas com sucesso.' };
    } else {
      await criarComImagem({
        supabase,
        arquivo: arquivoImagem,
        criar: async () => {
          const animalCriado = await cadastrarAnimalRapido(payload);
          if (requisitos) {
            try { await atualizarRequisitosAnimal(animalCriado.id, requisitos); } catch { avisoRequisitos = true; }
          }
          return animalCriado;
        },
        enviar: (animal) => uploadImageFile({ supabase, file: arquivoImagem, folder: 'animais', ownerId: animal.id }),
        anexar: (animal, storagePath) => salvarFotoAnimal(animal.id, animal.atualizado_em, { storagePath, textoAlternativo: payload.nome }),
        obter: obterAnimalPorId,
        excluir: excluirAnimal,
      });
      state.showAddAnimal = false;
      clearFormDraft('admin-animal');
      clearLocationFormDraft('admin-animal-form');
      await Promise.all([
        ensureLoaded('adminAnimais', () => listarAnimais({ incluirRestritos: true }), { force: true }),
        ensureLoaded('animais', () => listarAnimais(), { force: true }),
      ]);
      successNotice = { title: 'Animal criado', message: avisoRequisitos ? 'O cadastro foi salvo, mas as características de compatibilidade não puderam ser gravadas. Abra o animal em Editar e salve novamente.' : 'O cadastro foi salvo com sucesso.' };
    }
  } catch (erro) {
    const appError = toAppError(erro);
    state.errors.adminAnimalForm = formErrorMessage('admin-animal-form', appError);
    state.errors.adminAnimalConflict = Boolean(editingId && appError.code === 'CONFLICT');
  } finally {
    state.authBusy = false;
    render();
  }
  if (successNotice) showNotice(successNotice);
}

async function submitCampanhaAdmin(form) {
  const dados = new FormData(form);
  state.authBusy = true; state.errors.adminCampanhaForm = null; render();
  try {
    const arquivoImagem = selectedImageFile(form, 'fotoArquivo');
    const supabase = getSupabase();
    const payload = validateCampaignInput({
      titulo: limparTexto(dados.get('titulo'), 120),
      historia: limparTexto(dados.get('historia'), 1200),
      diagnostico: limparTexto(dados.get('diagnostico'), 700),
      valorMeta: parseLocaleNumber(dados.get('valorMeta')),
      chavePix: limparTexto(dados.get('chavePix'), 120),
      nomeFavorecidoPix: limparTexto(dados.get('nomeFavorecidoPix'), 120),
      animalId: state.editingRecords.campanha?.animal_id || null,
    });
    if (state.editingCampanhaId) {
      let fotoStoragePath;
      if (arquivoImagem) {
        fotoStoragePath = await uploadImageFile({
          supabase,
          file: arquivoImagem,
          folder: 'campanhas',
          ownerId: state.editingCampanhaId,
        });
      }
      await atualizarCampanha(
        state.editingCampanhaId,
        state.editingRecords.campanha?.atualizado_em,
        { ...payload, ...(fotoStoragePath ? { fotoStoragePath } : {}) },
      );
    } else {
      await criarComImagem({
        supabase,
        arquivo: arquivoImagem,
        criar: () => cadastrarCampanha(payload),
        enviar: (campanha) => uploadImageFile({ supabase, file: arquivoImagem, folder: 'campanhas', ownerId: campanha.id }),
        anexar: (campanha, fotoStoragePath) => atualizarCampanha(campanha.id, campanha.atualizado_em, { ...payload, fotoStoragePath }),
        obter: obterCampanhaPorId,
        excluir: excluirCampanha,
      });
    }
    state.showAddCampanha = false;
    state.editingCampanhaId = null;
    state.editingRecords.campanha = null;
    state.adminCampaignForm = emptyAdminCampaignForm();
    clearFormDraft('admin-campanha');
    await ensureLoaded('campanhas', () => listarCampanhas(), { force: true });
  } catch (erro) {
    state.errors.adminCampanhaForm = formErrorMessage('admin-campanha-form', erro);
  } finally {
    state.authBusy = false;
    render();
  }
}

async function submitMapPointAdmin(form) {
  const dados = new FormData(form);
  const enderecoForm = enderecoFromForm(form);
  state.authBusy = true; state.errors.adminMapPointForm = null; render();
  try {
    await validarEndereco(enderecoForm);
    const payload = validateMapPointInput({
      tipo: dados.get('tipo'),
      nome: limparTexto(dados.get('nome'), 100),
      ...enderecoPayload(enderecoForm),
      contato: limparTexto(dados.get('contato'), 80),
      telefone: maskPhone(dados.get('telefone')),
      whatsapp: maskPhone(dados.get('whatsapp')),
      horarios: limparTexto(dados.get('horarios'), 120),
      descricao: limparTexto(dados.get('descricao'), 700),
    });
    if (state.editingMapPointId) {
      await atualizarPontoMapa(state.editingMapPointId, state.editingRecords.mapPoint?.atualizado_em, payload);
    }
    else await cadastrarPontoMapa(payload);
    state.showAddMapPoint = false;
    state.editingMapPointId = null;
    state.editingRecords.mapPoint = null;
    state.mapPointForm = { latitude: null, longitude: null };
    clearFormDraft('admin-map-point');
    clearLocationFormDraft('admin-map-point-form');
    await ensureLoaded('pontosMapa', () => listarPontosMapa(), { force: true });
  } catch (erro) {
    state.errors.adminMapPointForm = formErrorMessage('admin-map-point-form', erro);
  } finally {
    state.authBusy = false;
    render();
  }
}

async function submitEventoAdmin(form) {
  const dados = new FormData(form);
  state.authBusy = true; state.errors.adminEventoForm = null; render();
  try {
    const arquivoImagem = selectedImageFile(form, 'imagemArquivo');
    const supabase = getSupabase();
    const endereco = enderecoFromForm(form);
    await validarEndereco(endereco);
    const payload = validateEventInput({
      nome: limparTexto(dados.get('nome'), 120),
      data: dados.get('data'),
      horario: dados.get('horario'),
      local: limparTexto(dados.get('local'), 120),
      ...enderecoPayload(endereco),
      descricao: limparTexto(dados.get('descricao'), 900),
      tipo: dados.get('tipo'),
    }, {
      operation: state.editingEventoId ? 'update' : 'create',
      originalDate: state.editingRecords.evento?.data,
    });
    if (state.editingEventoId) {
      let imagemStoragePath;
      if (arquivoImagem) {
        imagemStoragePath = await uploadImageFile({
          supabase,
          file: arquivoImagem,
          folder: 'eventos',
          ownerId: state.editingEventoId,
        });
      }
      await atualizarEvento(
        state.editingEventoId,
        state.editingRecords.evento?.atualizado_em,
        { ...payload, ...(imagemStoragePath ? { imagemStoragePath } : {}) },
      );
    } else {
      await criarComImagem({
        supabase,
        arquivo: arquivoImagem,
        criar: () => cadastrarEvento(payload),
        enviar: (evento) => uploadImageFile({ supabase, file: arquivoImagem, folder: 'eventos', ownerId: evento.id }),
        anexar: (evento, imagemStoragePath) => atualizarEvento(evento.id, evento.atualizado_em, { ...payload, imagemStoragePath }),
        obter: obterEventoPorId,
        excluir: excluirEvento,
      });
    }
    state.showAddEvento = false;
    state.editingEventoId = null;
    state.editingRecords.evento = null;
    clearFormDraft('admin-evento');
    clearLocationFormDraft('admin-evento-form');
    await ensureLoaded('eventos', () => listarEventos(), { force: true });
  } catch (erro) {
    state.errors.adminEventoForm = formErrorMessage('admin-evento-form', erro);
  } finally {
    state.authBusy = false;
    render();
  }
}

async function submitParceiroAdmin(form) {
  const dados = new FormData(form);
  state.authBusy = true; state.errors.adminParceiroForm = null; render();
  try {
    const arquivoImagem = selectedImageFile(form, 'logoArquivo');
    const supabase = getSupabase();
    const endereco = enderecoFromForm(form);
    await validarEndereco(endereco);
    const payload = validatePartnerInput({
      nome: limparTexto(dados.get('nome'), 120),
      tipo: dados.get('tipo'),
      contato: limparTexto(dados.get('contato'), 80),
      telefone: maskPhone(dados.get('telefone')),
      whatsapp: maskPhone(dados.get('whatsapp')),
      ...enderecoPayload(endereco),
      linkExterno: limparTexto(dados.get('linkExterno'), 500) || undefined,
      ativo: dados.get('ativo') === 'true',
    });
    if (state.editingParceiroId) {
      let logoStoragePath;
      if (arquivoImagem) {
        logoStoragePath = await uploadImageFile({
          supabase,
          file: arquivoImagem,
          folder: 'parceiros',
          ownerId: state.editingParceiroId,
        });
      }
      await atualizarParceiro(
        state.editingParceiroId,
        state.editingRecords.parceiro?.atualizado_em,
        { ...payload, ...(logoStoragePath ? { logoStoragePath } : {}) },
      );
    } else {
      await criarComImagem({
        supabase,
        arquivo: arquivoImagem,
        criar: () => cadastrarParceiro(payload),
        enviar: (parceiro) => uploadImageFile({ supabase, file: arquivoImagem, folder: 'parceiros', ownerId: parceiro.id }),
        anexar: (parceiro, logoStoragePath) => atualizarParceiro(parceiro.id, parceiro.atualizado_em, { ...payload, logoStoragePath }),
        obter: obterParceiroPorId,
        excluir: excluirParceiro,
      });
    }
    state.showAddParceiro = false;
    state.editingParceiroId = null;
    state.editingRecords.parceiro = null;
    clearFormDraft('admin-parceiro');
    clearLocationFormDraft('admin-parceiro-form');
    await Promise.all([
      ensureLoaded('adminParceiros', () => listarParceirosAdmin(), { force: true }),
      ensureLoaded('parceiros', () => listarParceiros(), { force: true }),
    ]);
  } catch (erro) {
    state.errors.adminParceiroForm = formErrorMessage('admin-parceiro-form', erro);
  } finally {
    state.authBusy = false;
    render();
  }
}

/* -------------------------------------------------------- delegação DOM */

async function submitUsuarioAdmin(form) {
  const dados = new FormData(form);
  const usuarioId = dados.get('usuarioId');
  const tipo = dados.get('tipo');
  if (!usuarioId || !TIPOS_USUARIO.includes(tipo)) return;

  if (usuarioId === state.session?.user?.id && tipo !== 'ADMIN') {
    showNotice({
      title: 'Acao bloqueada',
      message: 'Para evitar perda de acesso ao painel, seu proprio usuario precisa continuar como administrador.',
      tone: 'danger',
    });
    return;
  }

  state.authBusy = true; render();
  await alterarTipoUsuarioAdmin(usuarioId, tipo);
  state.authBusy = false; render();
}

async function submitPartnerAd(form) {
  const dados = new FormData(form);
  state.authBusy = true; state.errors.partnerAdForm = null; render();
  try {
    const arquivoImagem = selectedImageFile(form, 'imagemArquivo');
    const supabase = getSupabase();
    const payload = validatePartnerAdInput({
      titulo: limparTexto(dados.get('titulo'), 90),
      descricao: limparTexto(dados.get('descricao'), 600),
      categoria: limparTexto(dados.get('categoria'), 60) || undefined,
      telefone: maskPhone(dados.get('telefone')),
      linkExterno: limparTexto(dados.get('linkExterno'), 500) || undefined,
      ativo: dados.has('ativo'),
    });
    if (state.editingPartnerAdId) {
      let imagemStoragePath;
      if (arquivoImagem) {
        imagemStoragePath = await uploadImageFile({
          supabase,
          file: arquivoImagem,
          folder: 'anuncios-parceiros',
          ownerId: state.session.user.id,
        });
      }
      await atualizarAnuncioParceiro(
        state.editingPartnerAdId,
        state.editingRecords.partnerAd?.atualizado_em,
        { ...payload, ...(imagemStoragePath ? { imagemStoragePath } : {}) },
      );
    } else {
      await criarComImagem({
        supabase,
        arquivo: arquivoImagem,
        criar: () => cadastrarAnuncioParceiro(payload),
        enviar: () => uploadImageFile({ supabase, file: arquivoImagem, folder: 'anuncios-parceiros', ownerId: state.session.user.id }),
        anexar: (anuncio, imagemStoragePath) => atualizarAnuncioParceiro(anuncio.id, anuncio.atualizado_em, { ...payload, imagemStoragePath }),
        obter: obterAnuncioParceiroPorId,
        excluir: excluirAnuncioParceiro,
      });
    }
    state.showAddPartnerAd = false;
    state.editingPartnerAdId = null;
    state.editingRecords.partnerAd = null;
    state.partnerAdForm = emptyPartnerAdForm();
    clearFormDraft('partner-ad');
    await ensureLoaded('meusAnuncios', () => listarMeusAnuncios(), { force: true });
  } catch (erro) {
    state.errors.partnerAdForm = formErrorMessage('partner-ad-form', erro);
  } finally {
    state.authBusy = false;
    render();
  }
}

app.addEventListener('click', async (event) => {
  const tabTarget = event.target.closest('[data-tab]');
  if (tabTarget) {
    event.preventDefault();
    goToTab(tabTarget.dataset.tab);
    return;
  }

  const target = event.target.closest('[data-action]');
  if (!target) return;
  const { action, id, value } = target.dataset;
  if (/^(edit-|cancel-|toggle-add-)/.test(action)) clearAllPendingImages();

  switch (action) {
    case 'toggle-password': {
      const field = target.closest('.password-field');
      const input = field?.querySelector('input');
      if (!input) break;
      const visible = input.type === 'text';
      input.type = visible ? 'password' : 'text';
      target.setAttribute('aria-label', visible ? 'Mostrar senha' : 'Ocultar senha');
      target.setAttribute('title', visible ? 'Mostrar senha' : 'Ocultar senha');
      target.innerHTML = ic(visible ? 'eye' : 'eyeOff');
      break;
    }
    case 'close-modal': closeModal(); break;
    case 'open-location-map': {
      const form = target.closest('form');
      if (!form) break;
      state.locationModal = {
        formId: form.id,
        draft: enderecoFromForm(form),
        original: enderecoFromForm(form),
        search: '',
        results: [],
        status: '',
        error: '',
      };
      render();
      break;
    }
    case 'close-location-map':
      state.locationModal = null;
      render();
      break;
    case 'confirm-location-map': {
      const modal = state.locationModal;
      const form = modal?.formId ? document.getElementById(modal.formId) : null;
      await applyAddressToForm(form, modal?.draft || {});
      if (modal?.formId) state.locationFormDrafts[modal.formId] = { ...(modal.draft || {}) };
      if (modal?.formId === 'admin-map-point-form') state.mapPointForm = { ...(modal.draft || {}) };
      state.locationModal = null;
      render();
      break;
    }
    case 'location-search': {
      const input = document.querySelector('#location-search-input');
      if (!state.locationModal || !input) break;
      state.locationModal.search = input.value;
      state.locationModal.status = 'Pesquisando endereço...';
      state.locationModal.error = '';
      state.locationModal.results = [];
      render();
      try {
        const results = await searchAddress(input.value);
        state.locationModal.results = results;
        state.locationModal.status = results.length ? 'Selecione um resultado ou ajuste no mapa.' : '';
        state.locationModal.error = results.length ? '' : 'Nenhum endereço encontrado. Tente uma busca mais específica.';
      } catch (erro) {
        state.locationModal.status = '';
        state.locationModal.error = mensagemErro(erro);
      }
      render();
      break;
    }
    case 'location-result': {
      const item = state.locationModal?.results?.[Number(target.dataset.index)];
      if (!item) break;
      state.locationModal.draft = { ...state.locationModal.draft, ...item };
      if (item.estado) await carregarCidades(item.estado, { silent: true });
      state.locationModal.status = 'Ponto localizado. Ajuste no mapa se necessário.';
      state.locationModal.error = '';
      render();
      break;
    }
    case 'use-current-location':
      if (!navigator.geolocation || !state.locationModal) {
        showNotice({ title: 'Localização indisponível', message: 'Seu navegador não liberou o recurso de localização.', tone: 'danger' });
        break;
      }
      state.locationModal.status = 'Solicitando localização atual...';
      state.locationModal.error = '';
      render();
      navigator.geolocation.getCurrentPosition(
        (pos) => updateLocationDraftFromPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => { state.locationModal.status = ''; state.locationModal.error = 'Permissão de localização negada. Você ainda pode pesquisar ou clicar no mapa.'; render(); },
        { enableHighAccuracy: true, timeout: 10000 },
      );
      break;
    case 'open-pix': openPix(id || null); break;
    case 'animal-detail': openAnimal(id); break;
    case 'animal-adopt': openAdoption(id); break;
    case 'reset-filters':
      state.animalFilters = filtrosAnimaisPadrao();
      render();
      break;
    case 'recarregar-animais': ensureLoaded('animais', () => listarAnimais(), { force: true }); break;
    case 'photo-prev': {
      const animal = animalDoCache(state.modal.animalId);
      const total = (animal?.animal_fotos || []).length || 1;
      state.animalPhotoIndex = (state.animalPhotoIndex - 1 + total) % total;
      render();
      break;
    }
    case 'photo-next': {
      const animal = animalDoCache(state.modal.animalId);
      const total = (animal?.animal_fotos || []).length || 1;
      state.animalPhotoIndex = (state.animalPhotoIndex + 1) % total;
      render();
      break;
    }
    case 'photo-select': state.animalPhotoIndex = Number.parseInt(target.dataset.index, 10) || 0; render(); break;
    case 'share-animal': await shareCurrentAnimal(); break;
    case 'pix-amount': state.pix.selectedAmount = Number(value); state.pix.customAmount = ''; render(); break;
    case 'pix-tab':
      if (value === 'CONFIRM' && !state.session) {
        exigirLogin({ activeTab: state.activeTab, modal: state.modal }, 'Entre para registrar seu comprovante de doação.');
        break;
      }
      state.pix.tab = value;
      render();
      break;
    case 'copy-pix': await copyPixPayload(); break;
    case 'other-pets': state.adoption.possuiOutrosAnimais = value === 'true'; render(); break;
    case 'toggle-event': await alternarInscricaoEvento(id); break;
    case 'download-event': {
      const evento = (state.cache.eventos || []).find((e) => e.id === id);
      if (evento) baixarConviteCalendario(evento.nome, evento.descricao, evento.endereco, evento.data, evento.horario);
      break;
    }
    case 'map-filter': state.mapType = value; render(); break;
    case 'map-point': state.mapPointId = id; render(); break;
    case 'toggle-profile-edit':
      if (state.profileEditing) {
        state.profileEditing = false;
        state.editingRecords.profile = null;
        clearLocationFormDraft('profile-form');
        clearFormDraft('profile-form');
      } else {
        try {
          const perfil = await executarMutacaoUnica('profile:edit', () => obterPerfilAtual());
          if (perfil) {
            state.profile = perfil;
            state.editingRecords.profile = perfil;
            state.profileEditing = true;
          }
        } catch (erro) {
          state.authError = mensagemErro(erro);
        }
      }
      render();
      break;
    case 'admin-tab': state.adminTab = value; render(); break;
    case 'recarregar-admin-adocoes': await ensureLoaded('adminAdocoes', () => listarAdocoesAdmin(), { force: true }); break;
    case 'recarregar-admin-doacoes': await ensureLoaded('adminDoacoes', () => listarDoacoesAdmin(), { force: true }); break;
    case 'recarregar-admin-animais': await ensureLoaded('adminAnimais', () => listarAnimais({ incluirRestritos: true }), { force: true }); break;
    case 'recarregar-admin-campanhas': await ensureLoaded('campanhas', () => listarCampanhas(), { force: true }); break;
    case 'recarregar-admin-mapa': await ensureLoaded('pontosMapa', () => listarPontosMapa(), { force: true }); break;
    case 'recarregar-admin-eventos': await ensureLoaded('eventos', () => listarEventos(), { force: true }); break;
    case 'recarregar-admin-parceiros': await ensureLoaded('adminParceiros', () => listarParceirosAdmin(), { force: true }); break;
    case 'recarregar-usuarios-admin': await ensureLoaded('adminUsuarios', () => listarUsuariosAdmin(), { force: true }); break;
    case 'approve-adoption': await mudarStatusAdocaoAdmin(id, 'APROVADO'); break;
    case 'reject-adoption': await mudarStatusAdocaoAdmin(id, 'REJEITADO'); break;
    case 'cancel-adoption':
      askConfirm({
        title: 'Desistir da adocao',
        message: 'Tem certeza que deseja desistir desta candidatura? O animal voltara a ficar disponivel se nao houver outra ficha em analise.',
        confirmLabel: 'Desistir',
        onConfirm: () => cancelarAdocaoPerfil(id),
      });
      break;
    case 'approve-donation': await confirmarDoacaoAdmin(id); break;
    case 'reject-donation': await rejeitarDoacaoAdmin(id); break;
    case 'toggle-add-animal':
      state.showAddAnimal = !state.showAddAnimal;
      state.editingAnimalId = null;
      state.editingRecords.animal = null;
      state.errors.adminAnimalForm = null;
      render();
      break;
    case 'edit-animal': {
      try {
        const animal = await obterAnimalPorId(id);
        if (!animal) throw Object.assign(new Error('NOT_FOUND'), { code: 'P0002' });
        clearFormDraft('admin-animal-form');
        clearLocationFormDraft('admin-animal-form');
        state.editingRecords.animal = animal;
        state.showAddAnimal = false;
        state.editingAnimalId = id;
        state.errors.adminAnimalForm = null;
        state.errors.adminAnimalConflict = false;
        modalReturnFocus = { action: 'edit-animal', id };
        state.modal = { type: 'ANIMAL_EDIT', animalId: id };
      } catch (erro) {
        showNotice({ title: 'Não foi possível editar', message: mensagemErro(erro), tone: 'danger' });
      }
      render();
      break;
    }
    case 'cancel-animal-form':
      state.showAddAnimal = false;
      state.editingAnimalId = null;
      state.editingRecords.animal = null;
      state.errors.adminAnimalForm = null;
      clearLocationFormDraft('admin-animal-form');
      render();
      break;
    case 'cancel-animal-edit': closeAnimalEditModal(); break;
    case 'reload-animal-edit': await reloadAnimalEdit(); break;
    case 'delete-animal':
      askConfirm({
        title: 'Excluir animal',
        message: 'Tem certeza que deseja excluir o cadastro deste animal? Essa ação não pode ser desfeita.',
        confirmLabel: 'Excluir',
        tone: 'danger',
        onConfirm: () => excluirAnimalAdmin(id),
      });
      break;
    case 'inativar-animal':
      askConfirm({
        title: 'Inativar animal',
        message: 'O cadastro sai do catálogo público, mas continua salvo (histórico, fotos e candidaturas preservados). Você pode reativar quando quiser.',
        confirmLabel: 'Inativar',
        onConfirm: () => mudarStatusAnimalAdmin(id, 'INATIVO'),
      });
      break;
    case 'reativar-animal': await mudarStatusAnimalAdmin(id, 'DISPONIVEL'); break;
    case 'toggle-add-campanha': {
      const fechando = state.showAddCampanha;
      state.showAddCampanha = !state.showAddCampanha;
      state.editingCampanhaId = null;
      state.editingRecords.campanha = null;
      if (fechando) state.adminCampaignForm = emptyAdminCampaignForm();
      state.errors.adminCampanhaForm = null;
      render();
      break;
    }
    case 'edit-campanha':
      try {
        const campanha = await obterCampanhaPorId(id);
        state.editingRecords.campanha = campanha;
        state.showAddCampanha = true;
        state.editingCampanhaId = id;
        state.errors.adminCampanhaForm = null;
      } catch (erro) {
        state.errors.adminCampanhaForm = mensagemErro(erro);
      }
      render();
      break;
    case 'cancel-campanha-form':
      state.showAddCampanha = false;
      state.editingCampanhaId = null;
      state.editingRecords.campanha = null;
      state.adminCampaignForm = emptyAdminCampaignForm();
      state.errors.adminCampanhaForm = null;
      render();
      break;
    case 'campanha-status': await mudarStatusCampanhaAdmin(id, value); break;
    case 'delete-campanha':
      askConfirm({
        title: 'Excluir campanha',
        message: 'Tem certeza que deseja excluir esta campanha? Se ela já recebeu doações, elas perdem o vínculo com a campanha. Essa ação não pode ser desfeita.',
        confirmLabel: 'Excluir',
        tone: 'danger',
        onConfirm: () => excluirCampanhaAdmin(id),
      });
      break;
    case 'toggle-add-map-point':
      state.showAddMapPoint = !state.showAddMapPoint;
      state.editingMapPointId = null;
      state.editingRecords.mapPoint = null;
      state.mapPointForm = { latitude: null, longitude: null };
      state.errors.adminMapPointForm = null;
      clearLocationFormDraft('admin-map-point-form');
      render();
      break;
    case 'edit-map-point': {
      try {
        const ponto = await obterPontoMapaPorId(id);
        state.editingRecords.mapPoint = ponto;
        state.showAddMapPoint = true;
        state.editingMapPointId = id;
        state.mapPointForm = { latitude: ponto.latitude ?? null, longitude: ponto.longitude ?? null };
        state.errors.adminMapPointForm = null;
      } catch (erro) {
        state.errors.adminMapPointForm = mensagemErro(erro);
      }
      render();
      break;
    }
    case 'cancel-map-point-form':
      state.showAddMapPoint = false;
      state.editingMapPointId = null;
      state.editingRecords.mapPoint = null;
      state.mapPointForm = { latitude: null, longitude: null };
      state.errors.adminMapPointForm = null;
      render();
      break;
    case 'inativar-map-point':
      askConfirm({
        title: 'Remover ponto do mapa público',
        message: 'O ponto sai do mapa visível para os visitantes, mas continua salvo. Você pode reativá-lo quando quiser.',
        confirmLabel: 'Remover',
        onConfirm: () => alternarAtivoPontoMapaAdmin(id, false),
      });
      break;
    case 'reativar-map-point': await alternarAtivoPontoMapaAdmin(id, true); break;
    case 'delete-map-point':
      askConfirm({
        title: 'Excluir ponto do mapa',
        message: 'Tem certeza que deseja excluir este ponto do mapa? Essa ação não pode ser desfeita.',
        confirmLabel: 'Excluir',
        tone: 'danger',
        onConfirm: () => excluirPontoMapaAdmin(id),
      });
      break;
    case 'toggle-add-evento':
      state.showAddEvento = !state.showAddEvento;
      state.editingEventoId = null;
      state.editingRecords.evento = null;
      state.errors.adminEventoForm = null;
      clearLocationFormDraft('admin-evento-form');
      render();
      break;
    case 'edit-evento':
      try {
        const evento = await obterEventoPorId(id);
        state.editingRecords.evento = evento;
        state.showAddEvento = true;
        state.editingEventoId = id;
        state.errors.adminEventoForm = null;
      } catch (erro) {
        state.errors.adminEventoForm = mensagemErro(erro);
      }
      render();
      break;
    case 'cancel-evento-form':
      state.showAddEvento = false;
      state.editingEventoId = null;
      state.editingRecords.evento = null;
      state.errors.adminEventoForm = null;
      render();
      break;
    case 'delete-evento':
      askConfirm({
        title: 'Excluir evento',
        message: 'Tem certeza que deseja excluir este evento? Inscrições vinculadas também serão removidas.',
        confirmLabel: 'Excluir',
        tone: 'danger',
        onConfirm: () => excluirEventoAdmin(id),
      });
      break;
    case 'toggle-add-parceiro':
      state.showAddParceiro = !state.showAddParceiro;
      state.editingParceiroId = null;
      state.editingRecords.parceiro = null;
      state.errors.adminParceiroForm = null;
      clearLocationFormDraft('admin-parceiro-form');
      render();
      break;
    case 'edit-parceiro':
      try {
        const parceiro = await obterParceiroPorId(id);
        state.editingRecords.parceiro = parceiro;
        state.showAddParceiro = true;
        state.editingParceiroId = id;
        state.errors.adminParceiroForm = null;
      } catch (erro) {
        state.errors.adminParceiroForm = mensagemErro(erro);
      }
      render();
      break;
    case 'cancel-parceiro-form':
      state.showAddParceiro = false;
      state.editingParceiroId = null;
      state.editingRecords.parceiro = null;
      state.errors.adminParceiroForm = null;
      render();
      break;
    case 'toggle-parceiro-status': await alternarAtivoParceiroAdmin(id, value === 'true'); break;
    case 'delete-parceiro':
      askConfirm({
        title: 'Excluir parceiro',
        message: 'Tem certeza que deseja excluir este parceiro? Produtos vinculados também serão removidos.',
        confirmLabel: 'Excluir',
        tone: 'danger',
        onConfirm: () => excluirParceiroAdmin(id),
      });
      break;
    case 'toggle-add-partner-ad':
      state.showAddPartnerAd = !state.showAddPartnerAd;
      state.editingPartnerAdId = null;
      state.editingRecords.partnerAd = null;
      state.errors.partnerAdForm = null;
      render();
      break;
    case 'edit-partner-ad':
      try {
        const anuncio = await obterAnuncioParceiroPorId(id);
        state.editingRecords.partnerAd = anuncio;
        state.showAddPartnerAd = true;
        state.editingPartnerAdId = id;
        state.errors.partnerAdForm = null;
      } catch (erro) {
        state.errors.partnerAdForm = mensagemErro(erro);
      }
      render();
      break;
    case 'cancel-partner-ad-form':
      state.showAddPartnerAd = false;
      state.editingPartnerAdId = null;
      state.editingRecords.partnerAd = null;
      state.partnerAdForm = emptyPartnerAdForm();
      state.errors.partnerAdForm = null;
      render();
      break;
    case 'toggle-partner-ad-status': await alterarStatusAnuncioParceiro(id, value === 'true'); break;
    case 'delete-partner-ad':
      askConfirm({
        title: 'Excluir anúncio',
        message: 'Tem certeza que deseja excluir este anúncio? Essa ação não pode ser desfeita.',
        confirmLabel: 'Excluir',
        tone: 'danger',
        onConfirm: () => excluirAnuncioParceiroAtual(id),
      });
      break;
    case 'dialog-cancel': closeDialog(); break;
    case 'dialog-confirm': {
      const dialogoAtual = state.dialog;
      const acao = dialogoAtual?.onConfirm;
      if (!acao) { closeDialog(); break; }
      setDialogBusy(dialogoAtual, app);
      await acao();
      // Só fecha se a ação não trocou o diálogo por um aviso de erro (showNotice).
      if (state.dialog === dialogoAtual) closeDialog();
      break;
    }
    case 'logout': await fazerLogout(); break;
    case 'resend-confirmation': await reenviarConfirmacao(); break;
  }
});

app.addEventListener('input', (event) => {
  clearFieldError(event.target);
  if (event.target.matches?.('[data-mask="phone"]')) {
    event.target.value = maskPhone(event.target.value);
  }
  if (event.target.matches?.('[data-mask="cpf"]')) {
    event.target.value = maskCpf(event.target.value);
  }
  if (event.target.matches?.('[data-mask="cep"]')) {
    event.target.value = maskCep(event.target.value);
    syncEstadoLock(event.target.closest?.('form'));
  }
  const form = event.target.closest?.('form');
  saveFormDraft(form);
  syncSignupAddressDraft(form);
  if (form?.id === 'login-form') state.loginDraft = loginDraftFromForm(form);
  const campanhaForm = event.target.closest?.('#admin-campanha-form');
  if (campanhaForm && event.target.name && event.target.name in state.adminCampaignForm) {
    state.adminCampaignForm[event.target.name] = event.target.value;
  }
  const partnerAdForm = event.target.closest?.('#partner-ad-form');
  if (partnerAdForm && event.target.name && event.target.name in state.partnerAdForm) {
    state.partnerAdForm[event.target.name] = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
  }
  if (event.target.id === 'animal-search') {
    const cursor = event.target.selectionStart;
    state.animalFilters.search = event.target.value;
    render();
    requestAnimationFrame(() => {
      const input = document.querySelector('#animal-search');
      input?.focus();
      input?.setSelectionRange(cursor, cursor);
    });
  }
  if (event.target.id === 'pix-custom-amount') {
    state.pix.customAmount = event.target.value;
  }
});

app.addEventListener('change', (event) => {
  const el = event.target;
  const form = el.closest?.('form');
  saveFormDraft(form);
  syncSignupAddressDraft(form);
  if (el.name?.startsWith('lar_') || el.name?.startsWith('req_')) syncHomeFields(form);
  if (el.matches?.('[data-location-state]')) {
    const cidade = form?.elements.cidade;
    if (cidade) {
      cidade.disabled = true;
      cidade.innerHTML = '<option value="">Carregando cidades...</option>';
    }
    syncSignupAddressDraft(form);
    carregarCidades(el.value).then(() => {
      const currentCity = form?.elements.cidade;
      if (currentCity) {
        currentCity.disabled = !el.value;
        currentCity.innerHTML = cidadeOptions(el.value, '');
      }
      saveFormDraft(form);
      syncSignupAddressDraft(form);
      sugerirCepCadastro(form);
    });
    return;
  }
  if (el.matches?.('[data-cep-lookup]') && somenteDigitos(el.value).length === 8) {
    const form = el.closest('form');
    const requestedCep = somenteDigitos(el.value);
    const snapshot = enderecoFromForm(form);
    const guard = cepRequestGuardFor(form);
    const requestToken = guard.begin();
    el.setAttribute('aria-busy', 'true');
    fetchCep(el.value)
      .then(async (endereco) => {
        if (!guard.isLatest(requestToken) || somenteDigitos(form?.elements.cep?.value) !== requestedCep) return null;
        const merged = mergeCepSuggestion(enderecoFromForm(form), endereco, snapshot);
        const applied = await applyAddressToForm(form, merged, {
          isCurrent: () => guard.isLatest(requestToken)
            && somenteDigitos(form?.elements.cep?.value) === requestedCep,
        });
        if (applied && form?.id) state.locationFormDrafts[form.id] = merged;
        return applied;
      })
      .catch((erro) => {
        if (guard.isLatest(requestToken) && somenteDigitos(form?.elements.cep?.value) === requestedCep) {
          showNotice({ title: 'CEP não encontrado', message: mensagemErro(erro), tone: 'danger' });
        }
      })
      .finally(() => {
        if (guard.isLatest(requestToken)) el.removeAttribute('aria-busy');
      });
    return;
  }
  if (el.matches?.('[data-location-city]')) {
    sugerirCepCadastro(el.closest('form'));
    return;
  }
  if (el.name === 'logradouro') {
    sugerirCepCadastro(el.closest('form'));
    return;
  }
  const mapaFiltro = { 'filter-especie': 'especie', 'filter-porte': 'porte', 'filter-genero': 'genero', 'filter-cidade': 'cidade', 'filter-status': 'status' };
  if (mapaFiltro[el.id]) { state.animalFilters[mapaFiltro[el.id]] = el.value; render(); }
  if (el.id === 'filter-castrado') { state.animalFilters.somenteCastrados = el.checked; render(); }
  if (el.id === 'filter-especial') { state.animalFilters.somenteNecessidadesEspeciais = el.checked; render(); }
  if (el.id === 'filter-lar') { state.animalFilters.lar = el.value; render(); }
  if (el.dataset?.filterReq) {
    state.animalFilters.caracteristicas = { ...state.animalFilters.caracteristicas, [el.dataset.filterReq]: el.value };
    render();
  }
  if (el.id === 'pix-custom-amount') render();
});

app.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  state.fieldError = null;
  saveFormDraft(form);
  syncSignupAddressDraft(form);
  if (form.id === 'login-form') await submitLogin(form);
  else if (form.id === 'cadastro-form') await submitCadastro(form);
  else if (form.id === 'recuperar-form') await submitRecuperar(form);
  else if (form.id === 'redefinir-form') await submitRedefinir(form);
  else if (form.id === 'profile-form') await submitPerfil(form);
  else if (form.id === 'adoption-form') await submitAdocao(form);
  else if (form.id === 'pix-proof-form') await submitComprovantePix(form);
  else if (form.id === 'admin-animal-form') await submitAnimalAdmin(form);
  else if (form.id === 'admin-campanha-form') await submitCampanhaAdmin(form);
  else if (form.id === 'admin-map-point-form') await submitMapPointAdmin(form);
  else if (form.id === 'admin-evento-form') await submitEventoAdmin(form);
  else if (form.id === 'admin-parceiro-form') await submitParceiroAdmin(form);
  else if (form.id === 'partner-ad-form') await submitPartnerAd(form);
  else if (form.dataset.form === 'admin-user-access-form') await submitUsuarioAdmin(form);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && state.dialog) { closeDialog(); return; }
  if (event.key === 'Escape' && state.modal?.type === 'ANIMAL_EDIT') { closeAnimalEditModal(); return; }
  if (event.key === 'Escape' && state.modal) closeModal();
});

/* --------------------------------------------------------------- boot */

async function boot() {
  clearPersistedFormDrafts();
  const viewParam = getQueryParam('view');
  if (viewParam && VIEWS_VALIDAS.has(viewParam)) state.activeTab = viewParam;
  carregarEstados({ silent: true }).then(render);

  try {
    state.session = await getSession();
    if (state.session) state.profile = await getCurrentProfile();
  } catch (erro) {
    console.error('Falha ao carregar sessão', erro);
  }
  state.authLoaded = true;
  if (!state.session && ['perfil', 'admin', 'area-parceiro'].includes(state.activeTab)) {
    state.pendingAction = { activeTab: state.activeTab, modal: null };
    state.activeTab = 'login';
    replaceHistoryOnNextRender();
  }
  render();

  onAuthStateChange(async (_evento, sessao) => {
    // Renovação de token e retorno à aba repetem a sessão do mesmo usuário: não re-renderizar evita perder formulários em edição.
    const mesmoUsuario = (sessao?.user?.id ?? null) === (state.session?.user?.id ?? null);
    state.session = sessao;
    if (mesmoUsuario) return;
    state.profile = sessao ? await getCurrentProfile().catch(() => null) : null;
    render();
  });
}

boot();