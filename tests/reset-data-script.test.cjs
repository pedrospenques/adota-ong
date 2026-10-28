const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const migrationsDir = path.join(root, 'supabase', 'migrations');
const resetPath = path.join(root, 'supabase', 'scripts', 'reset_data.sql');

test('the production reset deletes every application table in dependency order without exclusive truncation locks', () => {
  const migrationSql = fs.readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .map((name) => fs.readFileSync(path.join(migrationsDir, name), 'utf8'))
    .join('\n');
  const applicationTables = [...migrationSql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z_]+)/gi)]
    .map((match) => match[1])
    .sort();

  const resetSql = fs.readFileSync(resetPath, 'utf8');
  const executableSql = resetSql.replace(/--.*$/gm, '').trim();
  const deletedTables = [...resetSql.matchAll(/delete\s+from\s+public\.([a-z_]+)\s*;/gi)]
    .map((match) => match[1]);
  const expectedOrder = [
    'adocao_historico',
    'adocao_notas_internas',
    'evento_inscricoes',
    'anuncios_parceiros',
    'animal_fotos',
    'campanha_atualizacoes',
    'parceiro_produtos',
    'adocoes',
    'doacoes',
    'campanhas',
    'eventos',
    'pontos_mapa',
    'parceiros',
    'animais',
    'usuarios',
  ];

  assert.deepEqual(deletedTables, expectedOrder);
  assert.deepEqual([...deletedTables].sort(), applicationTables);
  assert.match(executableSql, /^begin\s*;/i);
  assert.match(executableSql, /commit\s*;\s*$/i);
  assert.doesNotMatch(executableSql, /\btruncate\b/i);
  assert.doesNotMatch(executableSql, /delete\s+from\s+(?:auth|storage)\./i);
});
