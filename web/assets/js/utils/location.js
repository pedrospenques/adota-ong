const IBGE_UF_URL = 'https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome';
const IBGE_CIDADES_URL = (uf) => `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${encodeURIComponent(uf)}/municipios?orderBy=nome`;
const VIA_CEP_URL = (cep) => `https://viacep.com.br/ws/${cep}/json/`;
const VIA_CEP_ADDRESS_URL = (uf, cidade, logradouro) => `https://viacep.com.br/ws/${encodeURIComponent(uf)}/${encodeURIComponent(cidade)}/${encodeURIComponent(logradouro)}/json/`;
const NOMINATIM_REVERSE_URL = (lat, lng) => `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=pt-BR&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
const NOMINATIM_SEARCH_URL = (query) => `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(query)}`;

function assertOk(response) {
  if (!response.ok) throw new Error('Servico de localizacao indisponivel.');
  return response;
}

export function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

export function maskCep(value) {
  return onlyDigits(value).slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');
}

export function composeAddress({ logradouro, numero, bairro, cidade, estado }) {
  return [
    [logradouro, numero].filter(Boolean).join(', '),
    bairro,
    [cidade, estado].filter(Boolean).join(' - '),
  ].filter(Boolean).join(' | ');
}

export function splitCityState(value = '') {
  const text = String(value || '').trim();
  const match = text.match(/^(.*?)\s*[-/]\s*([A-Z]{2})$/i);
  if (!match) return { cidade: text, estado: '' };
  return { cidade: match[1].trim(), estado: match[2].toUpperCase() };
}

export function normalizeAddress(input = {}) {
  const fallback = splitCityState(input.cidade || '');
  const endereco = String(input.endereco || input.local_resgate || '').trim();
  return {
    cep: input.cep || '',
    estado: input.estado || fallback.estado || '',
    cidade: fallback.cidade || '',
    bairro: input.bairro || '',
    logradouro: input.logradouro || endereco.split(',')[0] || '',
    numero: input.numero || '',
    complemento: input.complemento || '',
    latitude: input.latitude ?? '',
    longitude: input.longitude ?? '',
  };
}

export async function fetchEstados() {
  const data = await fetch(IBGE_UF_URL).then(assertOk).then((r) => r.json());
  return data.map((uf) => ({ id: uf.id, sigla: uf.sigla, nome: uf.nome }));
}

export async function fetchCidades(uf) {
  if (!uf) return [];
  const data = await fetch(IBGE_CIDADES_URL(uf)).then(assertOk).then((r) => r.json());
  return data.map((cidade) => cidade.nome);
}

export async function fetchCep(cep) {
  const clean = onlyDigits(cep);
  if (clean.length !== 8) throw new Error('Informe um CEP valido.');
  const data = await fetch(VIA_CEP_URL(clean)).then(assertOk).then((r) => r.json());
  if (data.erro) throw new Error('CEP nao encontrado.');
  return {
    cep: maskCep(data.cep),
    estado: data.uf || '',
    cidade: data.localidade || '',
    bairro: data.bairro || '',
    logradouro: data.logradouro || '',
    numero: '',
    complemento: data.complemento || '',
  };
}

export async function fetchCepPorEndereco({ estado, cidade, logradouro }) {
  const uf = String(estado || '').trim().toUpperCase();
  const city = String(cidade || '').trim();
  const street = String(logradouro || '').trim();
  if (!uf || !city || street.length < 3) throw new Error('Informe estado, cidade e rua.');
  const data = await fetch(VIA_CEP_ADDRESS_URL(uf, city, street)).then(assertOk).then((r) => r.json());
  if (!Array.isArray(data) || !data.length) throw new Error('CEP nao encontrado para este endereco.');
  const item = data[0];
  return {
    cep: maskCep(item.cep),
    estado: item.uf || uf,
    cidade: item.localidade || city,
    bairro: item.bairro || '',
    logradouro: item.logradouro || street,
    numero: '',
    complemento: item.complemento || '',
  };
}

function fromNominatim(item) {
  const a = item?.address || {};
  return {
    cep: maskCep(a.postcode || ''),
    estado: (a.state_code || '').toUpperCase(),
    cidade: a.city || a.town || a.village || a.municipality || '',
    bairro: a.suburb || a.neighbourhood || a.city_district || '',
    logradouro: a.road || a.pedestrian || a.footway || '',
    numero: a.house_number || '',
    complemento: '',
    latitude: item?.lat ? Number(Number(item.lat).toFixed(6)) : '',
    longitude: item?.lon ? Number(Number(item.lon).toFixed(6)) : '',
    displayName: item?.display_name || '',
  };
}

export async function reverseGeocode(lat, lng) {
  const data = await fetch(NOMINATIM_REVERSE_URL(lat, lng)).then(assertOk).then((r) => r.json());
  if (!data || data.error) throw new Error('Endereco nao encontrado para este ponto.');
  return fromNominatim(data);
}

export async function searchAddress(query) {
  const text = String(query || '').trim();
  if (text.length < 3) throw new Error('Digite pelo menos 3 caracteres para pesquisar.');
  const data = await fetch(NOMINATIM_SEARCH_URL(text)).then(assertOk).then((r) => r.json());
  return data.map(fromNominatim).filter((item) => item.latitude !== '' && item.longitude !== '');
}
