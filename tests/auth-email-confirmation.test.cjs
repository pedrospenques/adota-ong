const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');

test('requires email confirmation before a new account can sign in', () => {
  const config = fs.readFileSync(path.join(root, 'supabase', 'config.toml'), 'utf8');
  const emailSection = config.match(/\[auth\.email\]([\s\S]*?)(?=\n\[|$)/);

  assert.ok(emailSection, 'missing [auth.email] configuration');
  assert.match(emailSection[1], /^enable_confirmations\s*=\s*true\s*$/m);
});

test('signup tells an unconfirmed user to verify the mailbox', () => {
  const main = fs.readFileSync(path.join(root, 'web', 'assets', 'js', 'main.js'), 'utf8');

  assert.match(main, /Conta criada! Enviamos um link de confirmação para o seu e-mail\./);
  assert.match(main, /erro\?\.code === 'email_not_confirmed'/);
  assert.match(main, /Confirme seu e-mail antes de entrar\./);
});
