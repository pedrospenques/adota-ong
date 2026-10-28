/**
 * Calcula o CRC16 (CCITT-FALSE) exigido no final do payload EMV do PIX.
 */
function calcularCRC16(texto) {
  let crc = 0xffff;
  for (let indice = 0; indice < texto.length; indice += 1) {
    crc ^= texto.charCodeAt(indice) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function campoEMV(id, valor) {
  const tamanho = valor.length.toString().padStart(2, '0');
  return `${id}${tamanho}${valor}`;
}

function normalizarTexto(valor, limite) {
  const semAcentos = valor.normalize('NFD').replace(/\p{Diacritic}/gu, '');
  return semAcentos.substring(0, limite).toUpperCase();
}

/**
 * Gera o payload "Copia e Cola" do PIX (padrão EMV do Banco Central).
 */
export function gerarPayloadPix({ chavePix, nomeFavorecido, cidadeFavorecido, valor, idTransacao = 'ONGEXEMPLO' }) {
  const chave = chavePix.trim();
  const nome = normalizarTexto(nomeFavorecido, 25);
  const cidade = normalizarTexto(cidadeFavorecido, 15);

  const gui = campoEMV('00', 'br.gov.bcb.pix');
  const campoChave = campoEMV('01', chave);
  const infoConta = campoEMV('26', `${gui}${campoChave}`);

  const valorTexto = valor ? valor.toFixed(2) : '';
  const campoValor = valorTexto ? campoEMV('54', valorTexto) : '';

  const dadosAdicionais = campoEMV('62', campoEMV('05', idTransacao || '***'));

  const payloadSemCRC = campoEMV('00', '01')
    + infoConta
    + campoEMV('52', '0000')
    + campoEMV('53', '986')
    + campoValor
    + campoEMV('58', 'BR')
    + campoEMV('59', nome)
    + campoEMV('60', cidade)
    + dadosAdicionais
    + '6304';

  return `${payloadSemCRC}${calcularCRC16(payloadSemCRC)}`;
}

/**
 * Gera e baixa um arquivo .ics para adicionar um evento ao calendário.
 */
export function baixarConviteCalendario(nome, descricao, endereco, data, horario) {
  const [ano, mes, dia] = data.split('-').map(Number);
  const [hora, minuto] = horario.split(':').map(Number);
  const inicio = new Date(ano, mes - 1, dia, hora, minuto);
  const fim = new Date(ano, mes - 1, dia, hora + 3, minuto);
  const paraICS = (d) => d.toISOString().replace(/-|:|\.\d+/g, '');

  const conteudo = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ONG Exemplo//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `SUMMARY:${nome}`,
    `DESCRIPTION:${descricao.replace(/\n/g, '\\n')}`,
    `LOCATION:${endereco}`,
    `DTSTART:${paraICS(inicio)}`,
    `DTEND:${paraICS(fim)}`,
    `DTSTAMP:${paraICS(new Date())}`,
    `UID:${Date.now()}@example.org`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([conteudo], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = window.URL.createObjectURL(blob);
  link.setAttribute('download', `${nome.toLowerCase().replace(/\s+/g, '-')}.ics`);
  document.body.append(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(link.href);
}
