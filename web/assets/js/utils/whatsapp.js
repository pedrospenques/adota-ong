
// Troque pelo WhatsApp da sua ONG (DDD + número, só dígitos). Veja docs/PERSONALIZACAO.md.
export const WHATSAPP_ONG_PADRAO = '00000000000';
/** Normaliza um telefone brasileiro para o formato internacional (ex.: 5511999998888). */
export function normalizarTelefone(telefone) {
  const digitos = String(telefone || '').replace(/\D/g, '');
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  return digitos;
}

export function linkWhatsApp(telefone, texto) {
  return `https://api.whatsapp.com/send?phone=${normalizarTelefone(telefone)}&text=${encodeURIComponent(texto)}`;
}

export function linkWhatsAppAdocao(nomeAnimal, nomeUsuario, idCandidatura, telefoneOng = WHATSAPP_ONG_PADRAO) {
  const texto = `Olá, equipe da ONG Exemplo!\nAcabei de enviar meu formulário de candidatura para adotar o(a) *${nomeAnimal}*.\n\nNome: ${nomeUsuario}\nCód. Candidatura: #${idCandidatura.substring(0, 8)}\n\nGostaria de confirmar se receberam e saber sobre os próximos passos. Obrigado(a)!`;
  return linkWhatsApp(telefoneOng, texto);
}
