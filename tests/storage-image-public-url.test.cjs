const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');

test('stored images use the direct public URL without paid transformations', () => {
  const main = fs.readFileSync(path.join(root, 'web', 'assets', 'js', 'main.js'), 'utf8').replace(/\r\n/g, '\n');
  const publicImageFunction = main.match(/function imagemPublica\([\s\S]*?\n}\n/);

  assert.ok(publicImageFunction, 'imagemPublica function should exist');
  assert.match(publicImageFunction[0], /getPublicUrl\(path\)/);
  assert.doesNotMatch(publicImageFunction[0], /transform/);
  assert.doesNotMatch(main, /storage\/v1\/render\/image/);
});

test('Vercel publishes the fixed frontend and allows Supabase image URLs', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const securityHeaders = vercel.headers.flatMap((entry) => entry.headers || []);
  const csp = securityHeaders.find((header) => header.key === 'Content-Security-Policy')?.value || '';

  assert.equal(vercel.outputDirectory, 'web');
  assert.match(csp, /img-src[^;]*https:/);
  assert.match(csp, /connect-src[^;]*https:\/\/\*\.supabase\.co/);
});
