import { ValidationError } from '../domain/validation.js';

const MESSAGES = Object.freeze({
  NOT_FOUND: 'O registro não existe mais ou foi removido.',
  CONFLICT: 'Este registro foi alterado por outra pessoa. Recarregue os dados antes de tentar novamente.',
  FORBIDDEN: 'Você não tem permissão para realizar esta operação.',
  INVALID_DATA: 'Revise os dados informados e tente novamente.',
  DUPLICATE: 'Já existe um cadastro com esses dados.',
  LINKED_RECORD: 'Não é possível excluir este registro porque existem dados vinculados a ele.',
  NETWORK: 'Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente.',
  UNKNOWN: 'Não foi possível concluir a operação. Tente novamente.',
});

const BACKEND_CODES = Object.freeze({
  P0002: 'NOT_FOUND',
  PGRST116: 'NOT_FOUND',
  '40001': 'CONFLICT',
  '42501': 'FORBIDDEN',
  '22023': 'INVALID_DATA',
  '23514': 'INVALID_DATA',
  '23505': 'DUPLICATE',
  '23503': 'LINKED_RECORD',
});

/** Mensagens do banco (RAISE EXCEPTION ... message) traduzidas para orientar o usuário. */
const BACKEND_MESSAGES = Object.freeze({
  INVALID_TEXT: 'Algum campo de texto está vazio, curto demais ou longo demais. Revise o formulário.',
  INVALID_ADDRESS: 'Confira o endereço: CEP, estado, cidade, bairro, rua e número são obrigatórios.',
  INVALID_DATE: 'Informe uma data válida para o evento.',
  INVALID_DATE_TIME: 'Informe uma data e um horário válidos.',
  EVENT_DATE_PAST: 'A data do evento não pode ser anterior à data atual.',
  INVALID_TIME: 'Informe um horário válido.',
  INVALID_PHONE: 'Informe um telefone válido com DDD.',
  INVALID_EMAIL: 'O e-mail informado não é válido.',
  INVALID_AMOUNT: 'Informe um valor maior que zero.',
  INVALID_LINK: 'O link informado é longo demais ou inválido.',
  INVALID_ENUM: 'Uma das opções selecionadas não é válida. Escolha novamente.',
  INVALID_IMAGE_REFERENCE: 'A imagem não pôde ser vinculada ao cadastro. Envie a foto novamente.',
  INVALID_PHOTO_PATH: 'A imagem não pôde ser vinculada ao cadastro. Envie a foto novamente.',
  PHOTO_WRITE_NOT_CONFIRMED: 'A foto não foi salva. Envie a imagem novamente.',
  INVALID_RECEIPT_CODE: 'O código do comprovante informado não é válido.',
  STALE_VERSION: MESSAGES.CONFLICT,
});

export class AppError extends Error {
  constructor(code, message, { field, cause } = {}) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    if (field) this.field = field;
    if (cause) Object.defineProperty(this, 'cause', { value: cause, enumerable: false });
  }
}

function isNetworkError(error) {
  if (!error) return false;
  if (error.name === 'AbortError') return false;
  if (error.name === 'TypeError' && /fetch|network|connection|econn/i.test(String(error.message || ''))) return true;
  return ['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT'].includes(error.code);
}

function duplicateMessage(context) {
  if (context?.field === 'cpf') return 'Já existe um cadastro utilizando este CPF.';
  if (context?.field === 'email') return 'Já existe uma conta utilizando este e-mail.';
  return MESSAGES.DUPLICATE;
}

function appMessage(code, context) {
  return code === 'DUPLICATE' ? duplicateMessage(context) : (MESSAGES[code] || MESSAGES.UNKNOWN);
}

function shouldLogDevelopmentDiagnostics() {
  if (typeof window === 'undefined') return false;
  return ['localhost', '127.0.0.1'].includes(window.location?.hostname);
}

export function toAppError(error, context = {}) {
  if (error instanceof AppError) {
    if (error.code === 'DUPLICATE' && context?.field) {
      return new AppError(error.code, duplicateMessage(context), { field: context.field, cause: error.cause || error });
    }
    return error;
  }
  if (error instanceof ValidationError) {
    return new AppError(error.code, error.message, { field: error.field, cause: error });
  }

  let code = BACKEND_CODES[String(error?.code || '')] || 'UNKNOWN';
  if (isNetworkError(error)) code = 'NETWORK';
  const backendMessage = BACKEND_MESSAGES[String(error?.message || '').trim()];
  if (backendMessage && !isNetworkError(error)) {
    if (error.message.trim() === 'STALE_VERSION') code = 'CONFLICT';
    const specific = new AppError(code, backendMessage, { field: context?.field, cause: error });
    if (shouldLogDevelopmentDiagnostics()) console.error('[diagnostic]', context, error);
    return specific;
  }
  const normalized = new AppError(code, appMessage(code, context), { field: context?.field, cause: error });
  if (shouldLogDevelopmentDiagnostics()) console.error('[diagnostic]', context, error);
  return normalized;
}

export function userMessage(error, context = {}) {
  return toAppError(error, context).message;
}
