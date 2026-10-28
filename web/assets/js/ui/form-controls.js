function digits(value, limit) {
  return String(value ?? '').replace(/\D/g, '').slice(0, limit);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function maskCpf(value) {
  return digits(value, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export function maskCnpj(value) {
  return digits(value, 14)
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

export function maskPhone(value) {
  const normalized = digits(value, 11);
  if (normalized.length <= 10) {
    return normalized.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  }
  return normalized.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
}

export function parseLocaleNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN;
  const text = String(value ?? '').trim();
  if (!text) return Number.NaN;
  const normalized = text.includes(',') ? text.replaceAll('.', '').replace(',', '.') : text;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : Number.NaN;
}

export function submitButton({ idleLabel, busyLabel = 'Salvando…', busy = false }) {
  const label = escapeHtml(busy ? busyLabel : idleLabel);
  return `<button type="submit" class="btn btn--primary"${busy ? ' disabled' : ''} aria-busy="${busy ? 'true' : 'false'}">${label}</button>`;
}
