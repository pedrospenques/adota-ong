// Gera web/assets/js/config.js a partir de variáveis de ambiente.
// Uso: SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/generate-config.mjs
// Se existir um arquivo .env na raiz, ele é lido (variáveis reais têm prioridade).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'web', 'assets', 'js', 'config.js');

function readDotEnv() {
  const file = join(root, '.env');
  if (!existsSync(file)) return {};
  const values = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !line.trim().startsWith('#')) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}

const env = { ...readDotEnv(), ...process.env };
const url = (env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const key = (env.SUPABASE_ANON_KEY || '').trim();

function fail(message) {
  console.error(`\n[config] ${message}\n`);
  process.exit(1);
}

if (!url || !key) fail('Defina SUPABASE_URL e SUPABASE_ANON_KEY (veja .env.example).');
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) fail(`SUPABASE_URL inválida: "${url}". Use https://<project-ref>.supabase.co`);
function isSecretKey(value) {
  if (/service_role|sb_secret_/i.test(value)) return true;
  try {
    const payload = JSON.parse(Buffer.from(value.split('.')[1] ?? '', 'base64url').toString());
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

if (isSecretKey(key)) fail('Essa é uma chave SECRETA. Use somente a chave pública (publishable/anon).');
if (/SEU-PROJETO|SUA_CHAVE/.test(url + key)) fail('Os valores ainda são os marcadores de exemplo.');

const source = `// Arquivo gerado por scripts/generate-config.mjs. Não faça commit dele.
export const SUPABASE_URL = ${JSON.stringify(url)};
export const SUPABASE_ANON_KEY = ${JSON.stringify(key)};

export function hasSupabaseConfig() {
  return !SUPABASE_URL.includes('SEU-PROJETO')
    && !SUPABASE_ANON_KEY.includes('SUA_CHAVE');
}
`;
writeFileSync(target, source);
console.log(`[config] ${target} gerado para ${url}`);
