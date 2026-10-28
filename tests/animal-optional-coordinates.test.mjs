import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { validateAnimalInput, validateMapPointInput } from '../web/assets/js/domain/validation.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const address = {
  cep: '86870-000',
  estado: 'PR',
  cidade: 'Sao Paulo',
  bairro: 'Centro',
  logradouro: 'Rua Exemplo',
  numero: '100',
  complemento: '',
  latitude: null,
  longitude: null,
};

test('animal registration accepts an address without coordinates', () => {
  const result = validateAnimalInput({
    nome: 'Pipoca',
    especie: 'CAO',
    genero: 'FEMEA',
    docil: true,
    raca: 'SRD',
    idadeAproximada: '2 anos',
    porte: 'PORTE_MEDIO',
    localResgate: 'Centro',
    historia: 'Animal resgatado e pronto para receber cuidados.',
    ...address,
  });

  assert.equal(result.latitude, null);
  assert.equal(result.longitude, null);
});

test('map points still require coordinates', () => {
  assert.throws(() => validateMapPointInput({
    tipo: 'ABRIGO',
    nome: 'Abrigo central',
    endereco: 'Rua Exemplo, 100',
    contato: 'Responsavel',
    telefone: '(11) 99999-9999',
    whatsapp: '(11) 99999-9999',
    horarios: '08:00 as 18:00',
    descricao: 'Ponto de apoio para a comunidade local.',
    ...address,
  }), /Selecione a localização no mapa/);
});

test('animal update RPC uses the optional-coordinate address validator', () => {
  const migration = fs.readFileSync(
    path.join(root, 'supabase', 'migrations', '20260922000100_optional_animal_coordinates.sql'),
    'utf8',
  );

  assert.match(migration, /perform public\._assert_animal_address\(/);
  assert.match(migration, /\(p_latitude is null\) <> \(p_longitude is null\)/);
});
