// Junta todas as migrations em supabase/setup/full_schema.sql, para quem prefere
// colar o banco inteiro no SQL Editor do Supabase em vez de usar o CLI.
// Uso: npm run schema
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'supabase', 'migrations');
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

const header = `-- ============================================================================
-- Banco completo (gerado por "npm run schema" a partir de supabase/migrations).
-- NAO EDITE ESTE ARQUIVO: altere as migrations e gere de novo.
--
-- Use em um projeto Supabase NOVO E VAZIO: cole tudo no SQL Editor e clique em Run.
-- Nao rode em um banco que ja recebeu estas migrations (pelo CLI ou por este arquivo).
-- ${files.length} migrations incluidas.
-- ============================================================================
`;

const body = files
  .map((f) => `\n-- ---------------------------------------------------------------------------\n-- Migration: ${f}\n-- ---------------------------------------------------------------------------\n${readFileSync(join(dir, f), 'utf8').trim()}\n`)
  .join('');

writeFileSync(join(root, 'supabase', 'setup', 'full_schema.sql'), header + body);
console.log(`[schema] ${files.length} migrations -> supabase/setup/full_schema.sql`);
